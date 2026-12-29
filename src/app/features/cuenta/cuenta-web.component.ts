import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';
import { SinAutocompletadoInicialDirective } from '../../shared/directives/sin-autocompletado-inicial.directive';

interface SesionActivaDetalle {
  id: string;
  tipo: 'web' | 'movil';
  actual: boolean;
  etiqueta: string;
  creadoEn: string;
  expiraEn: string;
  ultimaActividad: string;
}

interface DatosCuentaResp {
  usuario: {
    id: string;
    nombre: string;
    negocio: string;
    correo: string;
    zonaHoraria: string;
    rol: 'MERCHANT' | 'ADMIN';
  };
  sesionesActivas: number;
  sesiones?: SesionActivaDetalle[];
}

const ZONAS_COMUNES = [
  'America/Guayaquil',
  'America/Bogota',
  'America/Lima',
  'America/Mexico_City',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'UTC',
];

@Component({
  selector: 'app-cuenta-web',
  standalone: true,
  imports: [DatePipe, FormsModule, CargaPantallaComponent, ConfirmacionModalComponent, SinAutocompletadoInicialDirective],
  templateUrl: './cuenta-web.component.html',
  styleUrl: './cuenta-web.component.css',
})
export class CuentaWebComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly cargando = signal(true);
  readonly guardandoPerfil = signal(false);
  readonly cambiandoClave = signal(false);
  readonly cerrandoSesiones = signal(false);

  readonly correo = signal('');
  readonly rol = signal<'MERCHANT' | 'ADMIN'>('MERCHANT');
  readonly sesionesActivas = signal(1);
  readonly sesiones = signal<SesionActivaDetalle[]>([]);
  readonly sesionPorCerrar = signal<SesionActivaDetalle | null>(null);

  readonly nombre = signal('');
  readonly negocio = signal('');
  readonly zonaHoraria = signal('America/Guayaquil');
  readonly perfilTocado = signal(false);

  readonly contrasenaActual = signal('');
  readonly contrasenaNueva = signal('');
  readonly confirmacion = signal('');
  readonly mostrarActual = signal(false);
  readonly mostrarNueva = signal(false);
  readonly claveTocada = signal(false);
  readonly errorClaveActualServidor = signal<string | null>(null);

  readonly modalConfirmar = signal<'perfil' | 'sesiones' | 'sesion_individual' | null>(null);
  readonly modalCambioClaveAbierto = signal(false);
  readonly pasoClave = signal<'formulario' | 'codigo'>('formulario');
  readonly digitosCodigo = signal<string[]>(['', '', '', '', '', '']);
  readonly codigoTocado = signal(false);
  readonly errorCodigoServidor = signal<string | null>(null);
  readonly codigo = computed(() => this.digitosCodigo().join(''));
  readonly errorCodigo = computed(() => {
    if (this.errorCodigoServidor()) return this.errorCodigoServidor();
    if (!this.codigoTocado()) return null;
    return /^\d{6}$/.test(this.codigo()) ? null : 'Ingresa los 6 dígitos del código.';
  });

  readonly zonasDisponibles = computed(() => {
    const actual = this.zonaHoraria();
    return ZONAS_COMUNES.includes(actual) ? ZONAS_COMUNES : [actual, ...ZONAS_COMUNES];
  });

  readonly errorNombre = computed(() => {
    if (!this.perfilTocado()) return null;
    const limpio = this.nombre().trim();
    if (limpio.length < 2) return 'Ingresa al menos 2 caracteres.';
    if (/\d/.test(limpio)) return 'El nombre no puede contener números.';
    return null;
  });

  readonly errorNegocio = computed(() => {
    if (!this.perfilTocado() || this.rol() !== 'MERCHANT') return null;
    return this.negocio().trim().length < 2 ? 'Ingresa el nombre de tu negocio.' : null;
  });

  readonly perfilValido = computed(() => {
    const limpio = this.nombre().trim();
    return (
      limpio.length >= 2 &&
      !/\d/.test(limpio) &&
      (this.rol() !== 'MERCHANT' || this.negocio().trim().length >= 2)
    );
  });

  readonly errorClaveActual = computed(() => {
    if (this.errorClaveActualServidor()) return this.errorClaveActualServidor();
    if (!this.claveTocada()) return null;
    return this.contrasenaActual().length === 0 ? 'Ingresa tu contraseña actual.' : null;
  });

  readonly errorClaveNueva = computed(() => {
    if (!this.claveTocada()) return null;
    const v = this.contrasenaNueva();
    if (v.length < 8) return 'Debe tener al menos 8 caracteres.';
    if (!/[A-Z]/.test(v) || !/[a-z]/.test(v) || !/\d/.test(v)) {
      return 'Incluye mayúscula, minúscula y un número.';
    }
    if (v === this.contrasenaActual()) return 'Debe ser distinta a la contraseña actual.';
    return null;
  });

  readonly errorConfirmacion = computed(() => {
    if (!this.claveTocada()) return null;
    return this.confirmacion() !== this.contrasenaNueva() ? 'Las contraseñas no coinciden.' : null;
  });

  readonly claveValida = computed(() => {
    const nueva = this.contrasenaNueva();
    return (
      this.contrasenaActual().length > 0 &&
      nueva.length >= 8 &&
      /[A-Z]/.test(nueva) &&
      /[a-z]/.test(nueva) &&
      /\d/.test(nueva) &&
      nueva !== this.contrasenaActual() &&
      this.confirmacion() === nueva
    );
  });

  readonly requisitosClave = computed(() => {
    const nueva = this.contrasenaNueva();
    const actual = this.contrasenaActual();
    return [
      { etiqueta: 'Mínimo 8 caracteres', cumplido: nueva.length >= 8 },
      { etiqueta: 'Al menos una letra mayúscula (A-Z)', cumplido: /[A-Z]/.test(nueva) },
      { etiqueta: 'Al menos una letra minúscula (a-z)', cumplido: /[a-z]/.test(nueva) },
      { etiqueta: 'Al menos un número (0-9)', cumplido: /\d/.test(nueva) },
      {
        etiqueta: 'Distinta a la contraseña actual',
        cumplido: nueva.length > 0 && nueva !== actual,
      },
    ];
  });

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const resp = await this.http
        .get<DatosCuentaResp>('/api/v1/web/auth/cuenta', { withCredentials: true })
        .toPromise();
      if (resp) {
        this.correo.set(resp.usuario.correo);
        this.rol.set(resp.usuario.rol);
        this.nombre.set(resp.usuario.nombre);
        this.negocio.set(resp.usuario.negocio);
        this.zonaHoraria.set(resp.usuario.zonaHoraria);
        this.sesionesActivas.set(resp.sesionesActivas);
        this.sesiones.set(resp.sesiones ?? []);
      }
    } catch {
      this.toastService.error('No se pudieron cargar los datos de tu cuenta.');
    } finally {
      this.cargando.set(false);
    }
  }

  onInputNombre(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const sinNumeros = input.value.replace(/\d+/g, '');
    if (input.value !== sinNumeros) {
      input.value = sinNumeros;
    }
    this.nombre.set(sinNumeros);
  }

  solicitarGuardarPerfil(): void {
    this.perfilTocado.set(true);
    if (!this.perfilValido()) return;
    this.modalConfirmar.set('perfil');
  }

  onCambioClaveActual(valor: string): void {
    this.contrasenaActual.set(valor);
    this.errorClaveActualServidor.set(null);
  }

  solicitarCambiarClave(): void {
    this.claveTocada.set(true);
    this.errorClaveActualServidor.set(null);
    if (!this.claveValida()) return;
    void this.enviarCodigoCambioClave();
  }

  abrirModalCambioClave(): void {
    this.contrasenaActual.set('');
    this.contrasenaNueva.set('');
    this.confirmacion.set('');
    this.claveTocada.set(false);
    this.errorClaveActualServidor.set(null);
    this.digitosCodigo.set(['', '', '', '', '', '']);
    this.codigoTocado.set(false);
    this.errorCodigoServidor.set(null);
    this.pasoClave.set('formulario');
    this.modalCambioClaveAbierto.set(true);
  }

  cerrarModalCambioClave(): void {
    if (this.cambiandoClave()) return;
    this.modalCambioClaveAbierto.set(false);
  }

  onDigitoInput(indice: number, evento: Event, contenedor: HTMLElement): void {
    const input = evento.target as HTMLInputElement;
    const soloDigitos = input.value.replace(/\D/g, '');
    this.errorCodigoServidor.set(null);
    const siguiente = [...this.digitosCodigo()];
    if (soloDigitos.length > 1) {
      const chars = soloDigitos.slice(0, 6).split('');
      for (let i = 0; i < 6; i++) siguiente[i] = chars[i] ?? '';
      this.digitosCodigo.set(siguiente);
      const destino = contenedor.querySelectorAll<HTMLInputElement>('input')[Math.min(chars.length, 5)];
      destino?.focus();
      return;
    }
    siguiente[indice] = soloDigitos;
    this.digitosCodigo.set(siguiente);
    input.value = soloDigitos;
    if (soloDigitos && indice < 5) {
      contenedor.querySelectorAll<HTMLInputElement>('input')[indice + 1]?.focus();
    }
  }

  onDigitoKeydown(indice: number, evento: KeyboardEvent, contenedor: HTMLElement): void {
    if (evento.key === 'Backspace' && !this.digitosCodigo()[indice] && indice > 0) {
      contenedor.querySelectorAll<HTMLInputElement>('input')[indice - 1]?.focus();
    }
  }

  onDigitoPaste(evento: ClipboardEvent, contenedor: HTMLElement): void {
    const texto = evento.clipboardData?.getData('text') ?? '';
    const digitos = texto.replace(/\D/g, '').slice(0, 6);
    if (!digitos) return;
    evento.preventDefault();
    this.errorCodigoServidor.set(null);
    const siguiente = ['', '', '', '', '', ''];
    for (let i = 0; i < digitos.length; i++) siguiente[i] = digitos[i];
    this.digitosCodigo.set(siguiente);
    contenedor.querySelectorAll<HTMLInputElement>('input')[Math.min(digitos.length, 5)]?.focus();
  }

  async enviarCodigoCambioClave(): Promise<void> {
    this.cambiandoClave.set(true);
    try {
      await this.http
        .post('/api/v1/auth/recuperacion/solicitar', { correo: this.correo().trim().toLowerCase() })
        .toPromise();
      this.digitosCodigo.set(['', '', '', '', '', '']);
      this.codigoTocado.set(false);
      this.errorCodigoServidor.set(null);
      this.pasoClave.set('codigo');
      this.toastService.exito('Enviamos un código de 6 dígitos a tu correo.');
    } catch (err) {
      this.mostrarErrorHttp(err, 'No se pudo enviar el código de verificación.');
    } finally {
      this.cambiandoClave.set(false);
    }
  }

  async confirmarCodigoYCambiarClave(): Promise<void> {
    this.codigoTocado.set(true);
    this.errorCodigoServidor.set(null);
    if (!/^\d{6}$/.test(this.codigo())) return;
    this.cambiandoClave.set(true);
    try {
      const resp = await this.http
        .post<{ datos?: { comprobanteRecuperacion?: string } }>(
          '/api/v1/auth/recuperacion/confirmar',
          { correo: this.correo().trim().toLowerCase(), codigo: this.codigo() },
        )
        .toPromise();
      if (!resp?.datos?.comprobanteRecuperacion) {
        this.errorCodigoServidor.set('El código no es válido o ya expiró.');
        return;
      }
      await this.ejecutarCambiarClave();
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.errorCodigoServidor.set(typeof msg === 'string' ? msg : 'El código no es válido o ya expiró.');
      } else {
        this.errorCodigoServidor.set('No se pudo verificar el código.');
      }
    } finally {
      this.cambiandoClave.set(false);
    }
  }

  solicitarCerrarOtrasSesiones(): void {
    this.sesionPorCerrar.set(null);
    this.modalConfirmar.set('sesiones');
  }

  solicitarCerrarSesionIndividual(sesion: SesionActivaDetalle): void {
    this.sesionPorCerrar.set(sesion);
    this.modalConfirmar.set('sesion_individual');
  }

  cerrarModal(): void {
    if (this.guardandoPerfil() || this.cambiandoClave() || this.cerrandoSesiones()) return;
    this.modalConfirmar.set(null);
    this.sesionPorCerrar.set(null);
  }

  async confirmarAccion(): Promise<void> {
    const accion = this.modalConfirmar();
    if (accion === 'perfil') await this.ejecutarGuardarPerfil();
    else if (accion === 'sesiones') await this.ejecutarCerrarOtrasSesiones();
    else if (accion === 'sesion_individual') await this.ejecutarCerrarSesionIndividual();
  }

  private async ejecutarGuardarPerfil(): Promise<void> {
    this.guardandoPerfil.set(true);
    try {
      const cuerpo = {
        nombre: this.nombre().trim(),
        ...(this.rol() === 'MERCHANT' ? { negocio: this.negocio().trim() } : {}),
        zonaHoraria: this.zonaHoraria(),
      };
      const resp = await this.http
        .patch<{ usuario: DatosCuentaResp['usuario'] }>('/api/v1/web/auth/cuenta', cuerpo, {
          withCredentials: true,
        })
        .toPromise();
      if (resp?.usuario) {
        this.authService.actualizarDatosUsuarioLocal(resp.usuario.nombre, resp.usuario.negocio);
      }
      this.modalConfirmar.set(null);
      this.toastService.exito('Datos de la cuenta actualizados.');
    } catch (err) {
      this.mostrarErrorHttp(err, 'No se pudo actualizar la cuenta.');
    } finally {
      this.guardandoPerfil.set(false);
    }
  }

  private async ejecutarCambiarClave(): Promise<void> {
    this.cambiandoClave.set(true);
    try {
      await this.http
        .post(
          '/api/v1/web/auth/contrasena',
          {
            contrasenaActual: this.contrasenaActual(),
            contrasenaNueva: this.contrasenaNueva(),
          },
          { withCredentials: true },
        )
        .toPromise();
      this.contrasenaActual.set('');
      this.contrasenaNueva.set('');
      this.confirmacion.set('');
      this.claveTocada.set(false);
      this.sesionesActivas.set(1);
      this.sesiones.update((lista) => lista.filter((s) => s.actual));
      this.modalCambioClaveAbierto.set(false);
      this.toastService.exito('Contraseña actualizada. Las demás sesiones fueron cerradas.');
    } catch (err) {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        err.error?.error?.codigo === 'credenciales_invalidas'
      ) {
        const msg = 'La contraseña actual es incorrecta.';
        this.errorClaveActualServidor.set(msg);
        this.pasoClave.set('formulario');
        this.toastService.error(msg);
        return;
      }
      this.mostrarErrorHttp(err, 'No se pudo cambiar la contraseña.');
    } finally {
      this.cambiandoClave.set(false);
    }
  }

  private async ejecutarCerrarOtrasSesiones(): Promise<void> {
    this.cerrandoSesiones.set(true);
    try {
      await this.http
        .post('/api/v1/web/auth/cerrar-otras-sesiones', {}, { withCredentials: true })
        .toPromise();
      this.sesionesActivas.set(1);
      this.sesiones.update((lista) => lista.filter((s) => s.actual));
      this.modalConfirmar.set(null);
      this.toastService.exito('Se cerraron todas las demás sesiones activas.');
    } catch (err) {
      this.mostrarErrorHttp(err, 'No se pudieron cerrar las otras sesiones.');
    } finally {
      this.cerrandoSesiones.set(false);
    }
  }

  private async ejecutarCerrarSesionIndividual(): Promise<void> {
    const objetivo = this.sesionPorCerrar();
    if (!objetivo) return;
    this.cerrandoSesiones.set(true);
    try {
      await this.http
        .delete(`/api/v1/web/auth/sesiones/${objetivo.tipo}/${objetivo.id}`, {
          withCredentials: true,
        })
        .toPromise();
      this.sesiones.update((lista) => lista.filter((s) => s.id !== objetivo.id));
      this.sesionesActivas.set(this.sesiones().length);
      this.modalConfirmar.set(null);
      this.sesionPorCerrar.set(null);
      this.toastService.exito(`Sesión cerrada: ${objetivo.etiqueta}.`);
    } catch (err) {
      this.mostrarErrorHttp(err, 'No se pudo cerrar la sesión seleccionada.');
    } finally {
      this.cerrandoSesiones.set(false);
    }
  }

  private mostrarErrorHttp(err: unknown, respaldo: string): void {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      this.toastService.error(typeof msg === 'string' ? msg : respaldo);
      return;
    }
    this.toastService.error(respaldo);
  }
}
