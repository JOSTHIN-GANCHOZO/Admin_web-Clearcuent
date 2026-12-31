import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { ComercioService, type PaginacionListaWeb } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { ClienteComercioWeb, DetalleClienteComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

interface PaisPrefijo {
  codigo: string;
  nombre: string;
  prefijo: string;
  ejemplo: string;
  quitaCeroInicial: boolean;
}

const PAISES_PREFIJO: readonly PaisPrefijo[] = [
  { codigo: 'EC', nombre: 'Ecuador', prefijo: '593', ejemplo: '991234567', quitaCeroInicial: true },
  { codigo: 'CO', nombre: 'Colombia', prefijo: '57', ejemplo: '3001234567', quitaCeroInicial: false },
  { codigo: 'PE', nombre: 'Perú', prefijo: '51', ejemplo: '987654321', quitaCeroInicial: true },
  { codigo: 'MX', nombre: 'México', prefijo: '52', ejemplo: '5512345678', quitaCeroInicial: false },
  { codigo: 'CL', nombre: 'Chile', prefijo: '56', ejemplo: '912345678', quitaCeroInicial: false },
  { codigo: 'AR', nombre: 'Argentina', prefijo: '54', ejemplo: '91123456789', quitaCeroInicial: true },
  { codigo: 'BO', nombre: 'Bolivia', prefijo: '591', ejemplo: '71234567', quitaCeroInicial: true },
  { codigo: 'PY', nombre: 'Paraguay', prefijo: '595', ejemplo: '981234567', quitaCeroInicial: true },
  { codigo: 'UY', nombre: 'Uruguay', prefijo: '598', ejemplo: '94123456', quitaCeroInicial: true },
  { codigo: 'VE', nombre: 'Venezuela', prefijo: '58', ejemplo: '4121234567', quitaCeroInicial: true },
  { codigo: 'PA', nombre: 'Panamá', prefijo: '507', ejemplo: '61234567', quitaCeroInicial: false },
  { codigo: 'CR', nombre: 'Costa Rica', prefijo: '506', ejemplo: '83123456', quitaCeroInicial: false },
  { codigo: 'GT', nombre: 'Guatemala', prefijo: '502', ejemplo: '51234567', quitaCeroInicial: false },
  { codigo: 'SV', nombre: 'El Salvador', prefijo: '503', ejemplo: '71234567', quitaCeroInicial: false },
  { codigo: 'HN', nombre: 'Honduras', prefijo: '504', ejemplo: '91234567', quitaCeroInicial: false },
  { codigo: 'NI', nombre: 'Nicaragua', prefijo: '505', ejemplo: '81234567', quitaCeroInicial: false },
  { codigo: 'DO', nombre: 'Rep. Dominicana', prefijo: '1', ejemplo: '8091234567', quitaCeroInicial: false },
  { codigo: 'US', nombre: 'Estados Unidos', prefijo: '1', ejemplo: '3051234567', quitaCeroInicial: false },
  { codigo: 'ES', nombre: 'España', prefijo: '34', ejemplo: '612345678', quitaCeroInicial: false },
];

const ZONA_A_PAIS: Record<string, string> = {
  'America/Guayaquil': 'EC',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Mexico_City': 'MX',
  'America/Santiago': 'CL',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/La_Paz': 'BO',
  'America/Asuncion': 'PY',
  'America/Montevideo': 'UY',
  'America/Caracas': 'VE',
  'America/Panama': 'PA',
  'America/Costa_Rica': 'CR',
  'America/Guatemala': 'GT',
  'America/El_Salvador': 'SV',
  'America/Tegucigalpa': 'HN',
  'America/Managua': 'NI',
  'America/Santo_Domingo': 'DO',
  'America/New_York': 'US',
  'Europe/Madrid': 'ES',
};

@Component({
  selector: 'app-clientes-web',
  standalone: true,
  imports: [FormsModule, RouterLink, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './clientes-web.component.html',
  styleUrl: './clientes-web.component.css',
})
export class ClientesWebComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly comercioService = inject(ComercioService);
  readonly controlOperaciones = inject(ControlOperacionesService);
  private readonly toastService = inject(ToastService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly clientes = signal<ClienteComercioWeb[]>([]);
  readonly paginacion = signal<PaginacionListaWeb>({
    pagina: 1,
    limite: 50,
    totalRegistros: 0,
    totalPaginas: 0,
  });
  readonly paginaActual = signal(1);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly busqueda = signal('');

  readonly modalAbierto = signal(false);
  readonly editando = signal<ClienteComercioWeb | null>(null);
  readonly guardando = signal(false);
  readonly formError = signal<string | null>(null);

  readonly paisesPrefijo = PAISES_PREFIJO;
  readonly formPaisCodigo = signal<string>(this.detectarPaisPredeterminado());
  readonly formNombre = signal('');
  readonly formTelefono = signal('');
  readonly formDireccion = signal('');
  readonly formNotas = signal('');
  readonly formLimiteCredito = signal('');
  readonly formRecordatorios = signal(true);
  readonly nombreTocado = signal(false);
  readonly telefonoTocado = signal(false);
  readonly limiteTocado = signal(false);
  readonly confirmacionVisible = signal(false);
  readonly procesandoConfirmacion = signal(false);

  readonly fichaClienteId = signal<string | null>(null);
  readonly fichaDetalle = signal<DetalleClienteComercioWeb | null>(null);
  readonly cargandoFicha = signal(false);
  readonly errorFicha = signal<string | null>(null);
  readonly tabFicha = signal<'resumen' | 'contacto' | 'recordatorios' | 'creditos' | 'historial'>(
    'resumen',
  );
  readonly limiteHistorialFicha = signal(20);
  private fichaSeq = 0;

  readonly errorLimiteCredito = computed(() => {
    if (!this.limiteTocado()) return null;
    const txt = this.formLimiteCredito().trim();
    if (!txt) return null;
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(txt)) return 'Usa un monto válido (ej. 150.00).';
    return null;
  });

  readonly errorNombre = computed(() => {
    if (!this.nombreTocado()) return null;
    const v = this.formNombre().trim();
    if (!v) return 'El nombre es obligatorio.';
    if (/\d/.test(v)) return 'El nombre no debe contener números.';
    if (v.length > 120) return 'Máximo 120 caracteres.';
    return null;
  });

  readonly paisSeleccionado = computed(
    () => this.paisesPrefijo.find((p) => p.codigo === this.formPaisCodigo()) ?? this.paisesPrefijo[0],
  );

  readonly telefonoNormalizado = computed(() => {
    const pais = this.paisSeleccionado();
    const raw = this.formTelefono().trim();
    if (!raw) return null;
    let digitos = raw.replace(/\D/g, '');
    if (raw.startsWith('+') && digitos.startsWith(pais.prefijo)) {
      digitos = digitos.slice(pais.prefijo.length);
    }
    if (pais.quitaCeroInicial && digitos.startsWith('0')) {
      digitos = digitos.replace(/^0+/, '');
    }
    if (digitos.length < 7 || digitos.length > 12) return null;
    const e164 = `+${pais.prefijo}${digitos}`;
    return e164.length <= 32 ? e164 : null;
  });

  readonly errorTelefono = computed(() => {
    if (!this.telefonoTocado()) return null;
    const v = this.formTelefono().trim();
    if (!v) return 'El teléfono es obligatorio.';
    if (!/^[0-9\s()+.-]+$/.test(v)) {
      return 'Usa solo números para el teléfono.';
    }
    if (!this.telefonoNormalizado()) {
      return `Ingresa un número válido para ${this.paisSeleccionado().nombre} (ej. ${this.paisSeleccionado().ejemplo}).`;
    }
    return null;
  });

  readonly formValido = computed(() => {
    const n = this.formNombre().trim();
    const lim = this.formLimiteCredito().trim();
    const limValido = !lim || /^\d+(?:[.,]\d{1,2})?$/.test(lim);
    return (
      n.length > 0 &&
      !/\d/.test(n) &&
      n.length <= 120 &&
      this.telefonoNormalizado() !== null &&
      limValido
    );
  });

  readonly clientesFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    if (!q) return this.clientes();
    return this.clientes().filter(
      (c) => c.nombre.toLowerCase().includes(q) || c.telefono.toLowerCase().includes(q),
    );
  });

  readonly totalPorCobrar = computed(() =>
    this.clientes().reduce((acc, c) => acc + Number(c.saldoPendiente), 0),
  );

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      if (this.modalAbierto()) return;
      const resp = await this.comercioService.listarClientesPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.clientes.set(resp.clientes);
      this.paginacion.set(resp.paginacion);
    });
    await this.cargar();
  }

  async irAPagina(pagina: number): Promise<void> {
    this.paginaActual.set(Math.max(1, pagina));
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const resp = await this.comercioService.listarClientesPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.clientes.set(resp.clientes);
      this.paginacion.set(resp.paginacion);
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudo cargar la lista de clientes.'));
    } finally {
      this.cargando.set(false);
    }
  }

  dinero(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }

  async abrirFicha(cliente: ClienteComercioWeb): Promise<void> {
    this.fichaClienteId.set(cliente.id);
    this.fichaDetalle.set(null);
    this.errorFicha.set(null);
    this.tabFicha.set('resumen');
    this.limiteHistorialFicha.set(20);
    await this.cargarFicha(cliente.id);
  }

  async actualizarFicha(): Promise<void> {
    const id = this.fichaClienteId();
    if (!id) return;
    await this.cargarFicha(id);
  }

  cerrarFicha(): void {
    this.fichaSeq += 1;
    this.fichaClienteId.set(null);
    this.fichaDetalle.set(null);
    this.errorFicha.set(null);
  }

  private async cargarFicha(id: string): Promise<void> {
    const seq = ++this.fichaSeq;
    this.cargandoFicha.set(true);
    this.errorFicha.set(null);
    try {
      const detalle = await this.comercioService.obtenerDetalleCliente(id);
      if (seq === this.fichaSeq) {
        this.fichaDetalle.set(detalle);
      }
    } catch (err) {
      if (seq === this.fichaSeq) {
        this.errorFicha.set(this.extraerMensaje(err, 'No se pudo cargar la ficha del cliente.'));
      }
    } finally {
      if (seq === this.fichaSeq) {
        this.cargandoFicha.set(false);
      }
    }
  }

  formatearHoraConsulta(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return iso;
    return new Intl.DateTimeFormat('es-EC', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(fecha);
  }

  private detectarPaisPredeterminado(): string {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return ZONA_A_PAIS[tz] ?? 'EC';
    } catch {
      return 'EC';
    }
  }

  private separarPaisYNumero(telefonoE164: string): { codigoPais: string; numeroNacional: string } {
    const limpio = telefonoE164.trim();
    const ordenadoPorPrefijo = [...PAISES_PREFIJO].sort(
      (a, b) => b.prefijo.length - a.prefijo.length,
    );
    if (limpio.startsWith('+')) {
      const digitos = limpio.slice(1).replace(/\D/g, '');
      const encontrado = ordenadoPorPrefijo.find((p) => digitos.startsWith(p.prefijo));
      if (encontrado) {
        return {
          codigoPais: encontrado.codigo,
          numeroNacional: digitos.slice(encontrado.prefijo.length),
        };
      }
    }
    return { codigoPais: this.detectarPaisPredeterminado(), numeroNacional: limpio };
  }

  abrirNuevo(): void {
    this.editando.set(null);
    this.formPaisCodigo.set(this.detectarPaisPredeterminado());
    this.formNombre.set('');
    this.formTelefono.set('');
    this.formDireccion.set('');
    this.formNotas.set('');
    this.formLimiteCredito.set('');
    this.formRecordatorios.set(true);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.limiteTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  abrirEditar(cliente: ClienteComercioWeb): void {
    this.editando.set(cliente);
    const { codigoPais, numeroNacional } = this.separarPaisYNumero(cliente.telefono);
    this.formPaisCodigo.set(codigoPais);
    this.formNombre.set(cliente.nombre);
    this.formTelefono.set(numeroNacional);
    this.formDireccion.set(cliente.direccion ?? '');
    this.formNotas.set(cliente.notas ?? '');
    this.formLimiteCredito.set(
      cliente.limiteCredito !== null && cliente.limiteCredito !== undefined
        ? (Number(cliente.limiteCredito) / 100).toFixed(2)
        : '',
    );
    this.formRecordatorios.set(cliente.recordatoriosActivos);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.limiteTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  readonly puedeEnviarEstadoCuenta = computed(() =>
    this.controlOperaciones.puedeEnviarSaldoDefinitivo(),
  );

  readonly motivoEstadoCuentaBloqueado = computed(() => {
    if (this.controlOperaciones.saldoPorVerificar()) {
      return 'Saldo por verificar tras recuperación de emergencia. Concilia los movimientos antes de compartir estados de cuenta.';
    }
    const msg = this.controlOperaciones.mensajeContextual();
    return msg
      ? `${msg} No se envía el estado de cuenta hasta sincronizar para evitar saldos desactualizados.`
      : 'Toma el control en esta computadora y sincroniza tu celular antes de enviar el estado de cuenta.';
  });

  etiquetaComportamiento(c: { comportamientoPago?: string | null }): string {
    switch (c.comportamientoPago) {
      case 'puntual':
        return 'Puntual';
      case 'con_atrasos':
        return 'Con atrasos';
      case 'moroso':
        return 'Moroso';
      default:
        return 'Sin créditos';
    }
  }

  inicialesCliente(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'CL';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }

  porcentajeLimiteUsado(resumen: DetalleClienteComercioWeb['resumen']): number {
    if (!resumen.limiteCredito || resumen.limiteCredito <= 0) return 0;
    return Math.min(100, Math.round((resumen.saldoPendiente / resumen.limiteCredito) * 100));
  }

  async enviarEstadoCuentaDesdeFicha(det: DetalleClienteComercioWeb): Promise<void> {
    await this.enviarEstadoCuenta({
      id: det.cliente.id,
      nombre: det.cliente.nombre,
      telefono: det.cliente.telefono,
      creditosActivos: det.resumen.creditosActivos,
      saldoPendiente: det.resumen.saldoPendiente,
    });
  }

  async enviarEstadoCuentaWhatsApp(cliente: ClienteComercioWeb): Promise<void> {
    await this.enviarEstadoCuenta({
      id: cliente.id,
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      creditosActivos: cliente.creditosActivos,
      saldoPendiente: cliente.saldoPendiente,
    });
  }

  private async enviarEstadoCuenta(datos: {
    id: string;
    nombre: string;
    telefono: string;
    creditosActivos: number;
    saldoPendiente: number;
  }): Promise<void> {
    const estadoActual = await this.controlOperaciones.cargarEstado(true);
    if (!estadoActual) {
      this.toastService.error(
        'No pudimos comprobar el estado del control en el servidor. Intenta nuevamente antes de enviar.',
      );
      return;
    }
    if (!this.puedeEnviarEstadoCuenta()) {
      this.toastService.error(this.motivoEstadoCuentaBloqueado());
      return;
    }
    let creditosActivos = datos.creditosActivos;
    let saldoPendiente = datos.saldoPendiente;
    try {
      const detalleFresco = await this.comercioService.obtenerDetalleCliente(datos.id);
      creditosActivos = detalleFresco.resumen.creditosActivos;
      saldoPendiente = detalleFresco.resumen.saldoPendiente;
      if (this.fichaDetalle()?.cliente.id === datos.id) {
        this.fichaDetalle.set(detalleFresco);
      }
    } catch {
      this.toastService.error(
        'No pudimos actualizar el saldo actual del cliente desde el servidor.',
      );
      return;
    }
    const telefonoLimpio = datos.telefono.replace(/\D/g, '');
    if (!telefonoLimpio) {
      this.toastService.error('El cliente no tiene un teléfono válido para WhatsApp.');
      return;
    }
    let textoCuentas = '';
    try {
      const cuentas = await this.comercioService.listarCuentasCobro();
      if (cuentas.length > 0) {
        textoCuentas =
          '\n\n*Cuentas habilitadas para transferir:*\n' +
          cuentas
            .map(
              (cta, idx) =>
                `${idx + 1}. ${cta.banco} (${cta.tipo_cuenta}) - ${cta.numero_cuenta} · ${cta.titular}`,
            )
            .join('\n');
      }
    } catch {
      // Si falla cargar cuentas, se envía el resumen igual.
    }
    const sesion = this.authService.sesion();
    const nombreComercio =
      sesion?.usuario.negocio?.trim() || sesion?.usuario.nombre?.trim() || 'ClearCuent';
    const mensaje = `*${nombreComercio}*\n*Estado de cuenta*\n\nHola *${datos.nombre}*, te compartimos el resumen de tu cuenta:\n\n• *Créditos activos:* ${creditosActivos}\n• *Total adeudado:* ${this.dinero(saldoPendiente)}${textoCuentas}\n\n¡Muchas gracias por tu preferencia!`;
    const url = `https://wa.me/${telefonoLimpio}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  cerrarModal(): void {
    if (this.guardando()) return;
    this.modalAbierto.set(false);
  }

  async guardar(): Promise<void> {
    this.nombreTocado.set(true);
    this.telefonoTocado.set(true);
    this.formError.set(null);

    if (!this.formValido()) return;
    this.confirmacionVisible.set(true);
  }

  async confirmarGuardar(): Promise<void> {
    const nombre = this.formNombre().trim();
    const telefono = this.telefonoNormalizado() ?? this.formTelefono().trim();
    const direccion = this.formDireccion().trim() || null;
    const notas = this.formNotas().trim() || null;
    const limiteTxt = this.formLimiteCredito().trim();
    const limiteCredito = limiteTxt ? Math.round(Number(limiteTxt.replace(',', '.')) * 100) : null;
    const recordatorios = this.formRecordatorios();

    this.procesandoConfirmacion.set(true);
    this.guardando.set(true);
    try {
      const actual = this.editando();
      if (actual) {
        await this.comercioService.editarCliente(actual.id, {
          nombre,
          telefono,
          direccion,
          notas,
          recordatorios_activos: recordatorios,
          limite_credito: limiteCredito,
        });
        this.toastService.exito(`Cliente "${nombre}" actualizado.`, 'Cliente actualizado');
      } else {
        await this.comercioService.crearCliente({
          nombre,
          telefono,
          direccion,
          notas,
          recordatoriosActivos: recordatorios,
          limiteCredito,
        });
        this.toastService.exito(`Cliente "${nombre}" agregado.`, 'Cliente registrado');
      }
      this.confirmacionVisible.set(false);
      this.modalAbierto.set(false);
      await this.cargar();
    } catch (err) {
      this.confirmacionVisible.set(false);
      this.formError.set(this.extraerMensaje(err, 'No se pudo guardar el cliente.'));
    } finally {
      this.procesandoConfirmacion.set(false);
      this.guardando.set(false);
    }
  }

  private extraerMensaje(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    return respaldo;
  }
}
