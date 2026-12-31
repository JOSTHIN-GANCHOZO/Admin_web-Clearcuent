import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ComercioService, type PaginacionListaWeb } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { ToastService } from '../../core/toast.service';
import { DetalleVentaComercioWeb, VentaComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';

@Component({
  selector: 'app-ventas-web',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent],
  templateUrl: './ventas-web.component.html',
  styleUrl: './ventas-web.component.css',
})
export class VentasWebComponent implements OnInit {
  private readonly comercioService = inject(ComercioService);
  protected readonly controlService = inject(ControlOperacionesService);
  private readonly toastService = inject(ToastService);

  readonly abonoAAnularId = signal<string | null>(null);
  readonly motivoAnulacionAbono = signal('');
  readonly anulandoAbono = signal(false);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly ventas = signal<VentaComercioWeb[]>([]);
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
  readonly filtroEstado = signal<string>('todas');

  readonly detalle = signal<DetalleVentaComercioWeb | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly comprobanteAmpliado = signal<{ titulo: string; url: string } | null>(null);

  readonly ventasFiltradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.ventas().filter((v) => {
      if (estado !== 'todas' && v.estado !== estado) return false;
      if (!q) return true;
      return (
        v.clienteNombre.toLowerCase().includes(q) ||
        (v.codigoComprobante ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly resumen = computed(() => {
    const vigentes = this.ventas().filter((v) => v.estado !== 'anulada');
    return {
      totalVendido: vigentes.reduce((acc, v) => acc + Number(v.total), 0),
      porCobrar: vigentes.reduce((acc, v) => acc + Number(v.saldo), 0),
      cantidad: vigentes.length,
    };
  });

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      const resp = await this.comercioService.listarVentasPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.ventas.set(resp.ventas);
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
      const resp = await this.comercioService.listarVentasPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.ventas.set(resp.ventas);
      this.paginacion.set(resp.paginacion);
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'No se pudieron cargar las ventas.');
      } else {
        this.error.set('No se pudo conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async verDetalle(venta: VentaComercioWeb): Promise<void> {
    this.cargandoDetalle.set(true);
    this.error.set(null);
    try {
      this.detalle.set(await this.comercioService.obtenerDetalleVenta(venta.id));
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'No se pudo cargar el detalle de la venta.');
      }
    } finally {
      this.cargandoDetalle.set(false);
    }
  }

  cerrarDetalle(): void {
    this.detalle.set(null);
    this.comprobanteAmpliado.set(null);
  }

  verComprobante(abono: DetalleVentaComercioWeb['abonos'][number]): void {
    if (!abono.comprobanteImagenUrl) return;
    this.comprobanteAmpliado.set({
      titulo: `Comprobante · ${abono.fecha} (${this.dinero(abono.monto)})`,
      url: abono.comprobanteImagenUrl,
    });
  }

  cerrarComprobante(): void {
    this.comprobanteAmpliado.set(null);
  }

  solicitarAnularAbono(abonoId: string): void {
    this.abonoAAnularId.set(abonoId);
    this.motivoAnulacionAbono.set('');
  }

  cancelarAnularAbono(): void {
    if (this.anulandoAbono()) return;
    this.abonoAAnularId.set(null);
    this.motivoAnulacionAbono.set('');
  }

  async confirmarAnularAbono(): Promise<void> {
    const abonoId = this.abonoAAnularId();
    const motivo = this.motivoAnulacionAbono().trim();
    if (!abonoId || motivo.length < 3) {
      this.toastService.error('Ingresa un motivo válido de al menos 3 caracteres.');
      return;
    }
    this.anulandoAbono.set(true);
    try {
      const ventaActualizada = await this.comercioService.anularAbono(abonoId, motivo);
      this.detalle.set(ventaActualizada);
      this.abonoAAnularId.set(null);
      this.motivoAnulacionAbono.set('');
      this.toastService.exito('Abono anulado y saldo recalculado.');
      void this.cargar();
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.toastService.error(err.error?.error?.mensaje ?? 'No se pudo anular el abono.');
      }
    } finally {
      this.anulandoAbono.set(false);
    }
  }

  dinero(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }
}
