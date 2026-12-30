import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    DatePipe,
    ConfirmacionModalComponent,
    TemaBotonComponent,
  ],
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
  readonly modalRecuperacionVisible = signal(false);
  readonly modalConciliacionVisible = signal(false);

  reauthContrasena = '';
  motivoRecuperacion = 'Pérdida o robo del celular';
  nuevoMontoDolares = '';
  nuevoFecha = new Date().toISOString().slice(0, 10);
  nuevoMetodoPago: 'efectivo' | 'transferencia' = 'efectivo';
  nuevoVentaId = '';
  nuevoObservacion = '';
  tipoCierre: 'telefono_recuperado' | 'telefono_irrecuperable' = 'telefono_irrecuperable';
  fundamentoCierre = '';
  motivoReapertura = '';
  readonly abonoSeleccionadoPorMov = signal<Record<string, string>>({});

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

  abrirModalRecuperacion(): void {
    this.reauthContrasena = '';
    this.motivoRecuperacion = 'Pérdida o robo del celular';
    this.modalRecuperacionVisible.set(true);
  }

  cerrarModalRecuperacion(): void {
    if (this.controlService.procesando()) return;
    this.modalRecuperacionVisible.set(false);
  }

  async confirmarRecuperacionEmergencia(): Promise<void> {
    if (!this.reauthContrasena.trim()) {
      this.toastService.error('Ingresa tu contraseña para confirmar tu identidad.');
      return;
    }
    const ok = await this.controlService.recuperarControlEmergencia({
      contrasena: this.reauthContrasena,
      motivo: this.motivoRecuperacion,
    });
    if (ok) {
      this.reauthContrasena = '';
      this.modalRecuperacionVisible.set(false);
      this.modalConciliacionVisible.set(true);
    }
  }

  async abrirModalConciliacion(): Promise<void> {
    await this.controlService.cargarConciliacion();
    this.modalConciliacionVisible.set(true);
  }

  cerrarModalConciliacion(): void {
    if (this.controlService.procesando()) return;
    this.modalConciliacionVisible.set(false);
  }

  seleccionarAbonoParaMov(movId: string, abonoId: string): void {
    this.abonoSeleccionadoPorMov.update((prev) => ({ ...prev, [movId]: abonoId }));
  }

  async agregarMovimientoConciliacion(): Promise<void> {
    const montoNum = Number.parseFloat(this.nuevoMontoDolares.replace(',', '.'));
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      this.toastService.error('Ingresa un monto válido mayor a cero.');
      return;
    }
    const montoCentavos = Math.round(montoNum * 100);
    const ok = await this.controlService.importarMovimientosConciliacion([
      {
        tipo_registro: 'abono',
        venta_id: this.nuevoVentaId.trim() || null,
        monto_centavos: montoCentavos,
        fecha_operacion: this.nuevoFecha,
        metodo_pago: this.nuevoMetodoPago,
        observacion: this.nuevoObservacion.trim() || null,
      },
    ]);
    if (ok) {
      this.nuevoMontoDolares = '';
      this.nuevoObservacion = '';
    }
  }

  async resolverMovimiento(
    movId: string,
    accion: 'vincular_existente' | 'registrar_nuevo' | 'mantener_separado' | 'descartar',
    ventaIdFallback?: string | null,
  ): Promise<void> {
    const abonoId = this.abonoSeleccionadoPorMov()[movId];
    await this.controlService.resolverMovimientoConciliacion(movId, {
      accion,
      ...(abonoId ? { entidad_vinculada_id: abonoId } : {}),
      ...(ventaIdFallback ? { venta_id: ventaIdFallback } : {}),
    });
  }

  async cerrarConciliacionDefinitiva(): Promise<void> {
    if (this.fundamentoCierre.trim().length < 5) {
      this.toastService.error('Describe brevemente el fundamento del cierre (mínimo 5 caracteres).');
      return;
    }
    const ok = await this.controlService.cerrarConciliacion(
      this.tipoCierre,
      this.fundamentoCierre.trim(),
    );
    if (ok) {
      this.fundamentoCierre = '';
      this.modalConciliacionVisible.set(false);
    }
  }

  async reabrirConciliacionActual(): Promise<void> {
    if (this.motivoReapertura.trim().length < 5) {
      this.toastService.error('Indica el motivo para reabrir la conciliación.');
      return;
    }
    await this.controlService.reabrirConciliacion(this.motivoReapertura.trim());
    this.motivoReapertura = '';
  }

  formatearDinero(centavos: number): string {
    return `$${(centavos / 100).toFixed(2)}`;
  }
}
