import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ToastService } from './toast.service';

export type EstadoControlWeb =
  | 'movil_activo'
  | 'solicitud_web_pendiente'
  | 'cesion_en_curso'
  | 'web_activo'
  | 'devolucion_en_curso'
  | 'recuperacion_pendiente';

export interface EstadoControlDetalle {
  estado: EstadoControlWeb;
  titular: 'movil' | 'web' | 'ninguno';
  version: number;
  dispositivo_id: string | null;
  sesion_web_id: string | null;
  es_esta_sesion_web: boolean;
  solicitud_id: string | null;
  punto_corte_cursor: string | null;
  motivo_bloqueo: string | null;
  requiere_conciliacion: boolean;
  movil_compatible: boolean;
  ultima_sync_completa_en: string | null;
  actualizado_en: string;
}

export interface ConciliacionMovimientoWeb {
  id: string;
  conciliacion_id: string;
  origen: 'telefono_recuperado' | 'evidencia_manual';
  clasificacion: 'confirmado' | 'ausente' | 'ambiguo' | 'contradictorio';
  decision: 'pendiente' | 'enlazado_existente' | 'registrado_nuevo' | 'descartado';
  tipo_registro: string;
  referencia_origen: string | null;
  entidad_vinculada_id: string | null;
  cliente_id: string | null;
  venta_id: string | null;
  monto_centavos: number;
  fecha_operacion: string;
  metodo_pago: 'efectivo' | 'transferencia';
  observacion: string | null;
  resuelto_en: string | null;
  creado_en: string;
}

export interface ConciliacionActualWeb {
  control: EstadoControlDetalle;
  conciliacion: {
    id: string;
    estado: 'abierta' | 'cerrada';
    motivo: string;
    tipo_cierre: 'telefono_recuperado' | 'telefono_irrecuperable' | null;
    fundamento_cierre: string | null;
    ultimo_saldo_confirmado_en: string | null;
    iniciado_en: string;
    cerrado_en: string | null;
    reabierto_en: string | null;
    resumen: {
      total: number;
      pendientes: number;
      confirmados: number;
      ausentes: number;
      ambiguos: number;
      contradictorios: number;
    };
    movimientos: ConciliacionMovimientoWeb[];
  } | null;
  abonos_confirmados: {
    id: string;
    venta_id: string;
    cliente_id: string | null;
    cliente_nombre: string;
    monto_centavos: number;
    fecha: string;
    metodo_pago: string;
    codigo_comprobante: string | null;
    revisar: boolean;
  }[];
}

@Injectable({ providedIn: 'root' })
export class ControlOperacionesService {
  private readonly http = inject(HttpClient);
  private readonly toastService = inject(ToastService);
  private readonly baseUrl = '/api/v1/control';

  readonly estado = signal<EstadoControlDetalle | null>(null);
  readonly conciliacion = signal<ConciliacionActualWeb | null>(null);
  readonly cargando = signal(false);
  readonly procesando = signal(false);
  readonly errorMensaje = signal<string | null>(null);

  private timerSeguimiento: ReturnType<typeof setInterval> | null = null;
  private listenerVisibilidad: (() => void) | null = null;

  readonly enTransito = computed(() => {
    const e = this.estado();
    return (
      this.cargando() ||
      this.procesando() ||
      e?.estado === 'solicitud_web_pendiente' ||
      e?.estado === 'cesion_en_curso' ||
      e?.estado === 'devolucion_en_curso'
    );
  });

  readonly puedeEscribirWeb = computed(() => {
    const e = this.estado();
    if (!e) return false;
    return e.estado === 'web_activo' && e.titular === 'web' && (e.es_esta_sesion_web || !e.sesion_web_id);
  });

  readonly saldoPorVerificar = computed(() => Boolean(this.estado()?.requiere_conciliacion));

  readonly puedeEnviarSaldoDefinitivo = computed(
    () => this.puedeEscribirWeb() && !this.saldoPorVerificar(),
  );

  readonly etiquetaEstado = computed(() => {
    const e = this.estado();
    if (!e) return 'Comprobando control...';
    switch (e.estado) {
      case 'movil_activo':
        return 'Operando desde el celular';
      case 'solicitud_web_pendiente':
      case 'cesion_en_curso':
      case 'devolucion_en_curso':
        return 'Transferencia pendiente';
      case 'web_activo':
        if (e.requiere_conciliacion) {
          return 'Saldo por verificar tras recuperación';
        }
        return e.es_esta_sesion_web || !e.sesion_web_id
          ? 'Operando desde esta computadora'
          : 'Operando en otra sesión web';
      case 'recuperacion_pendiente':
        return 'Requiere revisión';
    }
  });

  readonly mensajeContextual = computed(() => {
    const e = this.estado();
    if (!e) return '';
    if (e.estado === 'movil_activo') {
      return 'Tu celular tiene el control. Conéctalo y sincroniza para operar desde esta computadora.';
    }
    if (e.estado === 'solicitud_web_pendiente') {
      return 'Abre ClearCuent en tu celular para aceptar la solicitud.';
    }
    if (e.estado === 'cesion_en_curso' || e.estado === 'devolucion_en_curso') {
      return 'Estamos sincronizando los movimientos de tu celular. Podrás continuar cuando terminen.';
    }
    if (e.estado === 'web_activo' && !e.es_esta_sesion_web && e.sesion_web_id) {
      return 'Otra sesión web tiene el control operativo en este momento.';
    }
    if (e.estado === 'recuperacion_pendiente') {
      return 'No pudimos comprobar qué dispositivo tiene el control. Revisa el estado antes de continuar.';
    }
    return '';
  });

  headersVersion(): HttpHeaders {
    const v = this.estado()?.version;
    return v ? new HttpHeaders({ 'X-Control-Version': String(v) }) : new HttpHeaders();
  }

  iniciarSeguimiento(): void {
    this.detenerSeguimiento();
    void this.cargarEstado();
    this.timerSeguimiento = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.cargarEstado(true);
      }
    }, 5000);
    this.listenerVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        void this.cargarEstado(true);
      }
    };
    document.addEventListener('visibilitychange', this.listenerVisibilidad);
  }

  detenerSeguimiento(): void {
    if (this.timerSeguimiento) {
      clearInterval(this.timerSeguimiento);
      this.timerSeguimiento = null;
    }
    if (this.listenerVisibilidad) {
      document.removeEventListener('visibilitychange', this.listenerVisibilidad);
      this.listenerVisibilidad = null;
    }
  }

  async cargarEstado(silencioso = false): Promise<EstadoControlDetalle | null> {
    if (!silencioso) {
      this.cargando.set(true);
    }
    try {
      const anterior = this.estado()?.estado;
      const resp = await firstValueFrom(this.http.get<EstadoControlDetalle>(`${this.baseUrl}/estado`));
      this.estado.set(resp);
      this.errorMensaje.set(null);
      if (anterior && anterior !== resp.estado) {
        if (resp.estado === 'web_activo') {
          this.toastService.exito('Ya puedes operar desde esta computadora.', 'Control transferido');
        } else if (resp.estado === 'movil_activo' && (anterior === 'devolucion_en_curso' || anterior === 'web_activo')) {
          this.toastService.exito('El control regresó a tu celular.', 'Control devuelto');
        } else if (resp.estado === 'movil_activo' && anterior === 'solicitud_web_pendiente') {
          this.toastService.error('La solicitud fue rechazada o cancelada desde el celular.', 'Control en celular');
        }
      }
      return resp;
    } catch {
      if (!silencioso) {
        this.toastService.error(
          'No pudimos comprobar qué dispositivo tiene el control.',
          'Control operativo',
        );
      }
      return null;
    } finally {
      if (!silencioso) {
        this.cargando.set(false);
      }
    }
  }

  async solicitarControlWeb(): Promise<EstadoControlDetalle | null> {
    this.procesando.set(true);
    this.errorMensaje.set(null);
    try {
      const resp = await firstValueFrom(
        this.http.post<EstadoControlDetalle>(`${this.baseUrl}/solicitar-web`, {
          solicitud_id: crypto.randomUUID(),
          version_esperada: this.estado()?.version,
        }),
      );
      this.estado.set(resp);
      this.toastService.exito('Abre ClearCuent en tu celular para aceptar la solicitud.', 'Solicitud enviada');
      return resp;
    } catch (err: unknown) {
      this.asignarError(err);
      await this.cargarEstado();
      return null;
    } finally {
      this.procesando.set(false);
    }
  }

  async cancelarSolicitud(): Promise<void> {
    const solicitudId = this.estado()?.solicitud_id;
    if (!solicitudId) return;
    this.procesando.set(true);
    try {
      const resp = await firstValueFrom(
        this.http.post<EstadoControlDetalle>(`${this.baseUrl}/cancelar`, {
          solicitud_id: solicitudId,
        }),
      );
      this.estado.set(resp);
      this.errorMensaje.set(null);
      this.toastService.exito('Solicitud cancelada. El celular mantiene el control.', 'Transferencia cancelada');
    } catch (err: unknown) {
      this.asignarError(err);
    } finally {
      this.procesando.set(false);
    }
  }

  async devolverControl(): Promise<void> {
    this.procesando.set(true);
    this.errorMensaje.set(null);
    try {
      const resp = await firstValueFrom(
        this.http.post<EstadoControlDetalle>(`${this.baseUrl}/devolver-movil`, {
          solicitud_id: crypto.randomUUID(),
        }),
      );
      this.estado.set(resp);
      this.toastService.exito(
        resp.estado === 'movil_activo'
          ? 'El control regresó a tu celular.'
          : 'Devolución iniciada. El celular sincronizará y retomará el control.',
        'Control en devolución',
      );
    } catch (err: unknown) {
      this.asignarError(err);
    } finally {
      this.procesando.set(false);
    }
  }

  async recuperarControl(accion: 'recuperar' | 'conciliar' = 'recuperar'): Promise<void> {
    this.procesando.set(true);
    this.errorMensaje.set(null);
    try {
      const version = this.estado()?.version;
      const resp = await firstValueFrom(
        this.http.post<EstadoControlDetalle>(`${this.baseUrl}/recuperar-web`, {
          solicitud_id: crypto.randomUUID(),
          confirmacion_riesgo: true,
          accion,
          ...(typeof version === 'number' ? { version_esperada: version } : {}),
        }),
      );
      this.estado.set(resp);
    } catch (err: unknown) {
      this.asignarError(err);
    } finally {
      this.procesando.set(false);
    }
  }

  async recuperarControlEmergencia(entrada: {
    contrasena?: string;
    id_token_google?: string;
    motivo?: string;
  }): Promise<boolean> {
    if (this.procesando()) return false;
    this.procesando.set(true);
    this.errorMensaje.set(null);
    try {
      const reauth = await firstValueFrom(
        this.http.post<{ reautenticacion_token: string }>('/api/v1/web/auth/reautenticar', {
          ...(entrada.contrasena ? { contrasena: entrada.contrasena } : {}),
          ...(entrada.id_token_google ? { id_token_google: entrada.id_token_google } : {}),
        }),
      );
      const version = this.estado()?.version;
      const resp = await firstValueFrom(
        this.http.post<EstadoControlDetalle>(`${this.baseUrl}/recuperar-web`, {
          solicitud_id: crypto.randomUUID(),
          confirmacion_riesgo: true,
          accion: 'recuperar',
          reautenticacion_token: reauth.reautenticacion_token,
          ...(typeof version === 'number' ? { version_esperada: version } : {}),
          ...(entrada.motivo?.trim() ? { motivo: entrada.motivo.trim() } : {}),
        }),
      );
      this.estado.set(resp);
      await this.cargarConciliacion();
      this.toastService.exito(
        'Control recuperado. El celular anterior quedó desautorizado y el saldo está pendiente de verificación.',
        'Control operativo',
      );
      return true;
    } catch (err: unknown) {
      this.asignarError(err);
      await this.cargarEstado(true);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  async cargarConciliacion(): Promise<void> {
    try {
      const data = await firstValueFrom(
        this.http.get<ConciliacionActualWeb>(`${this.baseUrl}/conciliacion`),
      );
      this.conciliacion.set(data);
      this.estado.set(data.control);
    } catch {
      // No interrumpe si no hay conciliación.
    }
  }

  async importarMovimientosConciliacion(
    movimientos: {
      tipo_registro: 'abono' | 'venta' | 'egreso';
      venta_id?: string | null;
      monto_centavos: number;
      fecha_operacion: string;
      metodo_pago: 'efectivo' | 'transferencia';
      observacion?: string | null;
    }[],
  ): Promise<boolean> {
    if (this.procesando()) return false;
    this.procesando.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<ConciliacionActualWeb>(`${this.baseUrl}/conciliacion/importar`, {
          movimientos,
        }),
      );
      this.conciliacion.set(data);
      this.estado.set(data.control);
      this.toastService.exito('Movimiento agregado a la conciliación.');
      return true;
    } catch (err: unknown) {
      this.asignarError(err);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  async resolverMovimientoConciliacion(
    movimientoId: string,
    payload: {
      accion: 'vincular_existente' | 'registrar_nuevo' | 'mantener_separado' | 'descartar';
      entidad_vinculada_id?: string;
      venta_id?: string;
      metodo_pago?: 'efectivo' | 'transferencia';
      observacion?: string;
    },
  ): Promise<boolean> {
    if (this.procesando()) return false;
    this.procesando.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<ConciliacionActualWeb>(
          `${this.baseUrl}/conciliacion/movimientos/${movimientoId}/resolver`,
          payload,
        ),
      );
      this.conciliacion.set(data);
      this.estado.set(data.control);
      this.toastService.exito('Movimiento conciliado.');
      return true;
    } catch (err: unknown) {
      this.asignarError(err);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  async cerrarConciliacion(
    tipo_cierre: 'telefono_recuperado' | 'telefono_irrecuperable',
    fundamento: string,
  ): Promise<boolean> {
    if (this.procesando()) return false;
    this.procesando.set(true);
    try {
      const version = this.estado()?.version;
      const data = await firstValueFrom(
        this.http.post<ConciliacionActualWeb>(`${this.baseUrl}/conciliacion/cerrar`, {
          tipo_cierre,
          fundamento,
          ...(typeof version === 'number' ? { version_esperada: version } : {}),
        }),
      );
      this.conciliacion.set(data);
      this.estado.set(data.control);
      this.toastService.exito('Conciliación cerrada. Los saldos quedaron verificados.');
      return true;
    } catch (err: unknown) {
      this.asignarError(err);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  async reabrirConciliacion(motivo: string): Promise<boolean> {
    if (this.procesando()) return false;
    this.procesando.set(true);
    try {
      const data = await firstValueFrom(
        this.http.post<ConciliacionActualWeb>(`${this.baseUrl}/conciliacion/reabrir`, {
          motivo,
        }),
      );
      this.conciliacion.set(data);
      this.estado.set(data.control);
      this.toastService.exito('Conciliación reabierta.');
      return true;
    } catch (err: unknown) {
      this.asignarError(err);
      return false;
    } finally {
      this.procesando.set(false);
    }
  }

  private asignarError(err: unknown): void {
    const mensaje =
      (err as { error?: { error?: { mensaje?: string } } })?.error?.error?.mensaje ??
      'No fue posible actualizar el control operativo.';
    this.toastService.error(mensaje, 'Control operativo');
  }
}
