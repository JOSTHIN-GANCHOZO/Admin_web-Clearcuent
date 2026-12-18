import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

type DatosCuentaResp = {
  usuario: {
    id: string;
    nombre: string;
    negocio: string;
    correo: string;
    zonaHoraria: string;
    rol: 'MERCHANT' | 'ADMIN';
  };
  sesionesActivas: number;
};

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
  imports: [FormsModule, CargaPantallaComponent, ConfirmacionModalComponent],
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

  readonly modalConfirmar = signal<'perfil' | 'clave' | 'sesiones' | null>(null);

  readonly zonasDisponibles = computed(() => {
    const actual = this.zonaHoraria();
    return ZONAS_COMUNES.includes(actual) ? ZONAS_COMUNES : [actual, ...ZONAS_COMUNES];
  });

  readonly errorNombre = computed(() => {
    if (!this.perfilTocado()) return null;
    return this.nombre().trim().length < 2 ? 'Ingresa al menos 2 caracteres.' : null;
  });

  readonly errorNegocio = computed(() => {
    if (!this.perfilTocado() || this.rol() !== 'MERCHANT') return null;
    return this.negocio().trim().length < 2 ? 'Ingresa el nombre de tu negocio.' : null;
  });

  readonly perfilValido = computed(
    () =>
      this.nombre().trim().length >= 2 &&
      (this.rol() !== 'MERCHANT' || this.negocio().trim().length >= 2),
  );

  readonly errorClaveActual = computed(() => {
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
      }
    } catch {
      this.toastService.error('No se pudieron cargar los datos de tu cuenta.');
    } finally {
      this.cargando.set(false);
    }
  }

  solicitarGuardarPerfil(): void {
    this.perfilTocado.set(true);
    if (!this.perfilValido()) return;
    this.modalConfirmar.set('perfil');
  }

  solicitarCambiarClave(): void {
    this.claveTocada.set(true);
    if (!this.claveValida()) return;
    this.modalConfirmar.set('clave');
  }

  solicitarCerrarOtrasSesiones(): void {
    this.modalConfirmar.set('sesiones');
  }

  cerrarModal(): void {
    if (this.guardandoPerfil() || this.cambiandoClave() || this.cerrandoSesiones()) return;
    this.modalConfirmar.set(null);
  }

  async confirmarAccion(): Promise<void> {
    const accion = this.modalConfirmar();
    if (accion === 'perfil') await this.ejecutarGuardarPerfil();
    else if (accion === 'clave') await this.ejecutarCambiarClave();
    else if (accion === 'sesiones') await this.ejecutarCerrarOtrasSesiones();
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
      this.modalConfirmar.set(null);
      this.toastService.exito('Contraseña actualizada. Las demás sesiones fueron cerradas.');
    } catch (err) {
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
      this.modalConfirmar.set(null);
      this.toastService.exito('Se cerraron todas las demás sesiones activas.');
    } catch (err) {
      this.mostrarErrorHttp(err, 'No se pudieron cerrar las otras sesiones.');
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
