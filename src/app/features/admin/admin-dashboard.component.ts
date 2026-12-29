import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';

import {
  EstadisticasRegistrosAdmin,
  ListaCuentasAdmin,
  MetricasPilotoAdmin,
  PeriodoEstadisticasAdmin,
  ResumenAdmin,
} from '../../core/models';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { AdminService } from './admin.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CargaPantallaComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css',
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly resumen = signal<ResumenAdmin | null>(null);
  readonly piloto = signal<MetricasPilotoAdmin | null>(null);
  readonly estadisticas = signal<EstadisticasRegistrosAdmin | null>(null);
  readonly cuentas = signal<ListaCuentasAdmin | null>(null);
  readonly periodo = signal<PeriodoEstadisticasAdmin>('diario');
  readonly paginaActual = signal(1);
  private serieSolicitudSeq = 0;

  readonly cargando = signal(true);
  readonly cargandoSerie = signal(false);
  readonly cargandoCuentas = signal(false);
  readonly error = signal<string | null>(null);

  readonly maxPunto = computed(() => {
    const puntos = this.estadisticas()?.puntos ?? [];
    return Math.max(1, ...puntos.map((p) => p.total));
  });

  readonly totalPeriodo = computed(() => {
    const puntos = this.estadisticas()?.puntos ?? [];
    return puntos.reduce((acc, p) => acc + p.total, 0);
  });

  async ngOnInit(): Promise<void> {
    await this.cargarTodo();
  }

  async cargarTodo(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const [resumen, piloto, estadisticas, cuentas] = await Promise.all([
        this.adminService.obtenerResumen(),
        this.adminService.obtenerMetricasPiloto(),
        this.adminService.obtenerEstadisticasRegistros(this.periodo()),
        this.adminService.listarCuentas(this.paginaActual(), 20),
      ]);
      this.resumen.set(resumen);
      this.piloto.set(piloto);
      this.estadisticas.set(estadisticas);
      this.cuentas.set(cuentas);
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo cargar el panel de plataforma.'));
    } finally {
      this.cargando.set(false);
    }
  }

  async cambiarPeriodo(nuevoPeriodo: PeriodoEstadisticasAdmin): Promise<void> {
    if (this.periodo() === nuevoPeriodo) return;
    this.periodo.set(nuevoPeriodo);
    const seq = ++this.serieSolicitudSeq;
    this.cargandoSerie.set(true);
    this.error.set(null);
    try {
      const estadisticas = await this.adminService.obtenerEstadisticasRegistros(nuevoPeriodo);
      if (seq === this.serieSolicitudSeq) {
        this.estadisticas.set(estadisticas);
      }
    } catch (err) {
      if (seq === this.serieSolicitudSeq) {
        this.error.set(this.extraerMensajeError(err, 'No se pudieron cargar las estadísticas.'));
      }
    } finally {
      if (seq === this.serieSolicitudSeq) {
        this.cargandoSerie.set(false);
      }
    }
  }

  async irAPagina(pagina: number): Promise<void> {
    const totalPaginas = this.cuentas()?.paginacion.totalPaginas ?? 1;
    if (pagina < 1 || pagina > totalPaginas || pagina === this.paginaActual()) return;
    this.paginaActual.set(pagina);
    this.cargandoCuentas.set(true);
    this.error.set(null);
    try {
      const cuentas = await this.adminService.listarCuentas(pagina, 20);
      this.cuentas.set(cuentas);
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo cargar la página de cuentas.'));
    } finally {
      this.cargandoCuentas.set(false);
    }
  }

  alturaBarraPct(total: number): number {
    if (total <= 0) return 4;
    return Math.max(8, Math.round((total / this.maxPunto()) * 100));
  }

  etiquetaPunto(inicio: string): string {
    const partes = inicio.split('-');
    if (this.periodo() === 'mensual') {
      return `${partes[1]}/${partes[0]?.slice(2)}`;
    }
    return `${partes[2]}/${partes[1]}`;
  }

  formatearFechaEcuador(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return iso;
    return new Intl.DateTimeFormat('es-EC', {
      timeZone: 'America/Guayaquil',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(fecha);
  }

  private extraerMensajeError(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim().length > 0) return msg;
    }
    return respaldo;
  }
}
