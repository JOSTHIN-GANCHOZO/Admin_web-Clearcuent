import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly correo = signal('');
  readonly contrasena = signal('');
  readonly correoTocado = signal(false);
  readonly contrasenaTocada = signal(false);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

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
