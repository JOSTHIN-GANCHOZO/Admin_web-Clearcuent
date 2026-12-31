import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ComercioService, type PaginacionListaWeb } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { EgresoComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

const PRECIO_REGEX = /^\d+([.,]\d{1,2})?$/;

@Component({
  selector: 'app-egresos-web',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './egresos-web.component.html',
  styleUrl: './egresos-web.component.css',
})
export class EgresosWebComponent implements OnInit {
  private readonly comercioService = inject(ComercioService);
  protected readonly controlService = inject(ControlOperacionesService);
  private readonly toastService = inject(ToastService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly egresos = signal<EgresoComercioWeb[]>([]);
  readonly paginacion = signal<PaginacionListaWeb>({
    pagina: 1,
    limite: 50,
    totalRegistros: 0,
    totalPaginas: 0,
  });
  readonly paginaActual = signal(1);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly filtroTipo = signal<'todos' | 'gasto' | 'inversion'>('todos');

  readonly modalNuevoAbierto = signal(false);
  readonly guardando = signal(false);
  readonly formError = signal<string | null>(null);
  readonly formTipo = signal<'gasto' | 'inversion'>('gasto');
  readonly formConcepto = signal('');
  readonly formMonto = signal('');
  readonly formFecha = signal(new Date().toISOString().slice(0, 10));
  readonly conceptoTocado = signal(false);
  readonly montoTocado = signal(false);

  readonly egresoAAnular = signal<EgresoComercioWeb | null>(null);
  readonly motivoAnulacion = signal('');
  readonly motivoTocado = signal(false);
  readonly anulando = signal(false);
  readonly confirmacionVisible = signal(false);
  readonly procesandoConfirmacion = signal(false);

  readonly errorMotivo = computed(() => {
    if (!this.motivoTocado()) return null;
    const v = this.motivoAnulacion().trim();
    if (!v) return 'El motivo de anulación es obligatorio.';
    if (v.length > 500) return 'Máximo 500 caracteres.';
    return null;
  });

  readonly errorConcepto = computed(() => {
    if (!this.conceptoTocado()) return null;
    const v = this.formConcepto().trim();
    if (!v) return 'El concepto es obligatorio.';
    if (v.length > 160) return 'Máximo 160 caracteres.';
    return null;
  });

  readonly errorMonto = computed(() => {
    if (!this.montoTocado()) return null;
    const txt = this.formMonto().trim();
    if (!txt) return 'El monto es obligatorio.';
    if (!PRECIO_REGEX.test(txt)) return 'Usa un monto válido con hasta 2 decimales.';
    const centavos = Math.round(Number(txt.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) return 'El monto debe ser mayor a $0.00.';
    return null;
  });

  readonly formValido = computed(() => {
    const c = this.formConcepto().trim();
    const m = this.formMonto().trim();
    if (!c || c.length > 160) return false;
    if (!PRECIO_REGEX.test(m)) return false;
    const centavos = Math.round(Number(m.replace(',', '.')) * 100);
    return Number.isSafeInteger(centavos) && centavos > 0 && /^\d{4}-\d{2}-\d{2}$/.test(this.formFecha());
  });

  readonly egresosFiltrados = computed(() => {
    const t = this.filtroTipo();
    return this.egresos().filter((e) => t === 'todos' || e.tipo === t);
  });

  readonly resumen = computed(() => {
    const vigentes = this.egresos().filter((e) => e.estado === 'vigente');
    return {
      gastos: vigentes.filter((e) => e.tipo === 'gasto').reduce((a, e) => a + Number(e.monto), 0),
      inversiones: vigentes
        .filter((e) => e.tipo === 'inversion')
        .reduce((a, e) => a + Number(e.monto), 0),
    };
  });

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      if (this.modalNuevoAbierto() || this.egresoAAnular() !== null) return;
      const resp = await this.comercioService.listarEgresosPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.egresos.set(resp.egresos);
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
      const resp = await this.comercioService.listarEgresosPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.egresos.set(resp.egresos);
      this.paginacion.set(resp.paginacion);
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudieron cargar los egresos.'));
    } finally {
      this.cargando.set(false);
    }
  }

  abrirNuevo(): void {
    this.formTipo.set('gasto');
    this.formConcepto.set('');
    this.formMonto.set('');
    this.formFecha.set(new Date().toISOString().slice(0, 10));
    this.conceptoTocado.set(false);
    this.montoTocado.set(false);
    this.formError.set(null);
    this.modalNuevoAbierto.set(true);
  }

  cerrarNuevo(): void {
    if (this.guardando()) return;
    this.modalNuevoAbierto.set(false);
  }

  async guardar(): Promise<void> {
    this.conceptoTocado.set(true);
    this.montoTocado.set(true);
    this.formError.set(null);

    if (!this.formValido()) return;
    this.confirmacionVisible.set(true);
  }

  async confirmarGuardar(): Promise<void> {
    const monto = Math.round(Number(this.formMonto().trim().replace(',', '.')) * 100);
    this.procesandoConfirmacion.set(true);
    this.guardando.set(true);
    try {
      const creado = await this.comercioService.crearEgreso({
        tipo: this.formTipo(),
        concepto: this.formConcepto().trim(),
        monto,
        fecha: this.formFecha(),
      });
      this.egresos.update((lista) => [creado, ...lista]);
      this.toastService.exito(`Egreso "${creado.concepto}" registrado.`, 'Egreso guardado');
      this.confirmacionVisible.set(false);
      this.modalNuevoAbierto.set(false);
    } catch (err) {
      this.confirmacionVisible.set(false);
      this.formError.set(this.extraerMensaje(err, 'No se pudo registrar el egreso.'));
      if (err instanceof HttpErrorResponse && err.status === 409) {
        void this.controlService.cargarEstado();
      }
    } finally {
      this.procesandoConfirmacion.set(false);
      this.guardando.set(false);
    }
  }

  solicitarAnular(e: EgresoComercioWeb): void {
    this.motivoAnulacion.set('');
    this.motivoTocado.set(false);
    this.egresoAAnular.set(e);
  }

  async confirmarAnular(): Promise<void> {
    const e = this.egresoAAnular();
    const motivo = this.motivoAnulacion().trim();
    if (!e || !motivo) return;
    this.anulando.set(true);
    this.error.set(null);
    try {
      await this.comercioService.anularEgreso(e.id, motivo);
      this.egresoAAnular.set(null);
      this.toastService.exito(`Egreso "${e.concepto}" anulado.`, 'Egreso anulado');
      await this.cargar();
    } catch (err) {
      this.egresoAAnular.set(null);
      this.error.set(this.extraerMensaje(err, 'No se pudo anular el egreso.'));
      if (err instanceof HttpErrorResponse && err.status === 409) {
        void this.controlService.cargarEstado();
      }
    } finally {
      this.anulando.set(false);
    }
  }

  dinero(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }

  private extraerMensaje(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    return respaldo;
  }
}
