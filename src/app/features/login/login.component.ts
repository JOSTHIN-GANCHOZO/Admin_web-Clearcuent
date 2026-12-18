import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { TemaBotonComponent } from '../../shared/tema-boton/tema-boton.component';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type ModoLogin = 'login' | 'solicitar' | 'codigo' | 'nueva';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, TemaBotonComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);

  readonly modo = signal<ModoLogin>('login');
  readonly correo = signal('');
  readonly contrasena = signal('');
  readonly correoTocado = signal(false);
  readonly contrasenaTocada = signal(false);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly codigo = signal('');
  readonly nuevaContrasena = signal('');
  readonly confirmarContrasena = signal('');
  readonly recuperacionTocada = signal(false);
  private comprobanteRecuperacion = '';

  readonly errorCorreo = computed(() => {
    if (!this.correoTocado()) return null;
    const valor = this.correo().trim();
    if (!valor) return 'Ingresa tu correo electrónico.';
    if (!EMAIL_REGEX.test(valor)) return 'Ingresa un correo electrónico válido.';
    return null;
  });

  readonly errorContrasena = computed(() => {
    if (!this.contrasenaTocada()) return null;
    if (!this.contrasena()) return 'Ingresa tu contraseña.';
    return null;
  });

  readonly formularioValido = computed(() => {
    const c = this.correo().trim();
    return EMAIL_REGEX.test(c) && this.contrasena().length > 0;
  });

  readonly errorCodigo = computed(() => {
    if (!this.recuperacionTocada()) return null;
    return /^\d{6}$/.test(this.codigo().trim()) ? null : 'Ingresa el código de 6 dígitos.';
  });

  readonly errorNuevaClave = computed(() => {
    if (!this.recuperacionTocada()) return null;
    const v = this.nuevaContrasena();
    if (v.length < 10) return 'Debe tener al menos 10 caracteres.';
    if (!/[A-Z]/.test(v) || !/[a-z]/.test(v) || !/\d/.test(v) || !/[^A-Za-z0-9\s]/.test(v)) {
      return 'Incluye mayúscula, minúscula, número y un símbolo.';
    }
    return null;
  });

  readonly errorConfirmarClave = computed(() => {
    if (!this.recuperacionTocada()) return null;
    return this.confirmarContrasena() === this.nuevaContrasena()
      ? null
      : 'Las contraseñas no coinciden.';
  });

  abrirRecuperacion(): void {
    this.error.set(null);
    this.aviso.set(null);
    this.recuperacionTocada.set(false);
    this.codigo.set('');
    this.nuevaContrasena.set('');
    this.confirmarContrasena.set('');
    this.comprobanteRecuperacion = '';
    this.modo.set('solicitar');
  }

  volverALogin(): void {
    this.error.set(null);
    this.aviso.set(null);
    this.modo.set('login');
  }

  async solicitarCodigo(): Promise<void> {
    this.correoTocado.set(true);
    this.error.set(null);
    this.aviso.set(null);
    const correoLimpio = this.correo().trim().toLowerCase();
    if (!EMAIL_REGEX.test(correoLimpio)) return;

    this.cargando.set(true);
    try {
      await firstValueFrom(
        this.http.post('/api/v1/auth/recuperacion/solicitar', { correo: correoLimpio }),
      );
      this.aviso.set(
        'Si el correo está registrado, enviamos un código de 6 dígitos a tu bandeja.',
      );
      this.recuperacionTocada.set(false);
      this.modo.set('codigo');
    } catch (err) {
      this.asignarErrorHttp(err, 'No se pudo solicitar el código de recuperación.');
    } finally {
      this.cargando.set(false);
    }
  }

  async confirmarCodigo(): Promise<void> {
    this.recuperacionTocada.set(true);
    this.error.set(null);
    const codigoLimpio = this.codigo().trim();
    if (!/^\d{6}$/.test(codigoLimpio)) return;

    this.cargando.set(true);
    try {
      const resp = await firstValueFrom(
        this.http.post<{ datos?: { comprobanteRecuperacion?: string } }>(
          '/api/v1/auth/recuperacion/confirmar',
          { correo: this.correo().trim().toLowerCase(), codigo: codigoLimpio },
        ),
      );
      this.comprobanteRecuperacion = resp?.datos?.comprobanteRecuperacion ?? '';
      if (!this.comprobanteRecuperacion) {
        this.error.set('El código no es válido o ya expiró.');
        return;
      }
      this.recuperacionTocada.set(false);
      this.aviso.set(null);
      this.modo.set('nueva');
    } catch (err) {
      this.asignarErrorHttp(err, 'El código no es válido o ya expiró.');
    } finally {
      this.cargando.set(false);
    }
  }

  async restablecerContrasena(): Promise<void> {
    this.recuperacionTocada.set(true);
    this.error.set(null);
    if (this.errorNuevaClave() !== null || this.errorConfirmarClave() !== null) return;

    this.cargando.set(true);
    try {
      await firstValueFrom(
        this.http.post('/api/v1/auth/recuperacion/restablecer', {
          comprobanteRecuperacion: this.comprobanteRecuperacion,
          nuevaContrasena: this.nuevaContrasena(),
          confirmarContrasena: this.confirmarContrasena(),
        }),
      );
      this.toastService.exito('Contraseña restablecida. Ya puedes iniciar sesión.');
      this.contrasena.set('');
      this.contrasenaTocada.set(false);
      this.volverALogin();
    } catch (err) {
      this.asignarErrorHttp(err, 'No se pudo restablecer la contraseña.');
    } finally {
      this.cargando.set(false);
    }
  }

  private asignarErrorHttp(err: unknown, respaldo: string): void {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      this.error.set(typeof msg === 'string' ? msg : respaldo);
    } else {
      this.error.set('No fue posible conectar con el servidor.');
    }
  }

  async iniciarSesion(): Promise<void> {
    this.correoTocado.set(true);
    this.contrasenaTocada.set(true);
    this.error.set(null);

    if (!this.formularioValido()) {
      return;
    }

    this.cargando.set(true);
    try {
      const sesion = await this.authService.login(this.correo().trim(), this.contrasena());
      await this.router.navigateByUrl(this.authService.rutaInicioPorRol(sesion.usuario.rol));
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'No fue posible iniciar sesión.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }
}
