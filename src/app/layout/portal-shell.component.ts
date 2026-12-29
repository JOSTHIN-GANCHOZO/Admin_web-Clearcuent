import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { ControlOperacionesService } from '../core/control-operaciones.service';
import { ToastService } from '../core/toast.service';
import { ConfirmacionModalComponent } from '../shared/confirmacion-modal/confirmacion-modal.component';
import { TemaBotonComponent } from '../shared/tema-boton/tema-boton.component';

const INACTIVIDAD_ADMIN_MS = 5 * 60 * 1000;
const INACTIVIDAD_MERCHANT_MS = 15 * 60 * 1000;

@Component({
  selector: 'app-portal-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmacionModalComponent, TemaBotonComponent],
  templateUrl: './portal-shell.component.html',
  styleUrl: './portal-shell.component.css',
})
export class PortalShellComponent implements OnInit, OnDestroy {
  protected readonly authService = inject(AuthService);
  protected readonly controlService = inject(ControlOperacionesService);
  private readonly toastService = inject(ToastService);

  readonly colapsado = signal(false);
  readonly menuMovilAbierto = signal(false);
  readonly confirmarLogoutVisible = signal(false);
  readonly cerrandoSesion = signal(false);

  private temporizadorInactividad: ReturnType<typeof setTimeout> | null = null;
  private readonly manejarActividad = (): void => {
    this.reiniciarTemporizador();
    if (this.authService.rol() === 'MERCHANT') {
      void this.controlService.cargarEstado();
    }
  };

  ngOnInit(): void {
    window.addEventListener('pointerdown', this.manejarActividad, { passive: true });
    window.addEventListener('keydown', this.manejarActividad, { passive: true });
    window.addEventListener('scroll', this.manejarActividad, { passive: true });
    this.reiniciarTemporizador();
    if (this.authService.rol() === 'MERCHANT') {
      this.controlService.iniciarSeguimiento();
    }
  }

  ngOnDestroy(): void {
    window.removeEventListener('pointerdown', this.manejarActividad);
    window.removeEventListener('keydown', this.manejarActividad);
    window.removeEventListener('scroll', this.manejarActividad);
    this.controlService.detenerSeguimiento();
    if (this.temporizadorInactividad) {
      clearTimeout(this.temporizadorInactividad);
      this.temporizadorInactividad = null;
    }
  }

  private reiniciarTemporizador(): void {
    if (this.temporizadorInactividad) {
      clearTimeout(this.temporizadorInactividad);
    }
    const rol = this.authService.rol();
    if (!rol) return;
    const limiteMs = rol === 'ADMIN' ? INACTIVIDAD_ADMIN_MS : INACTIVIDAD_MERCHANT_MS;
    this.temporizadorInactividad = setTimeout(() => {
      this.toastService.error(
        'Tu sesión se cerró automáticamente por inactividad.',
        'Seguridad de sesión',
      );
      void this.authService.logout();
    }, limiteMs);
  }

  alternarColapso(): void {
    this.colapsado.update((v) => !v);
  }

  alternarMenuMovil(): void {
    this.menuMovilAbierto.update((v) => !v);
  }

  cerrarMenuMovil(): void {
    this.menuMovilAbierto.set(false);
  }

  solicitarCerrarSesion(): void {
    this.confirmarLogoutVisible.set(true);
  }

  inicialesUsuario(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'CC';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  }

  cancelarCerrarSesion(): void {
    if (this.cerrandoSesion()) return;
    this.confirmarLogoutVisible.set(false);
  }

  async confirmarCerrarSesion(): Promise<void> {
    this.cerrandoSesion.set(true);
    try {
      await this.authService.logout();
    } finally {
      this.cerrandoSesion.set(false);
      this.confirmarLogoutVisible.set(false);
    }
  }
}
