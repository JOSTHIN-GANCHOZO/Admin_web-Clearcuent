import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ComercioService } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { EgresosWebComponent } from './egresos-web.component';

describe('EgresosWebComponent — validación en tiempo real y paginación', () => {
  const listarEgresosPaginado = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    listarEgresosPaginado.mockResolvedValue({
      egresos: [
        {
          id: 'e-1',
          tipo: 'gasto',
          concepto: 'Transporte',
          monto: 1250,
          fecha: '2026-12-30',
          anulado: false,
          creadoEn: '2026-12-30T10:00:00.000Z',
        },
      ],
      paginacion: { pagina: 1, limite: 50, totalRegistros: 55, totalPaginas: 2 },
    });

    TestBed.configureTestingModule({
      imports: [EgresosWebComponent],
      providers: [
        {
          provide: ComercioService,
          useValue: { listarEgresosPaginado },
        },
        {
          provide: ControlOperacionesService,
          useValue: {
            puedeEscribirWeb: () => true,
            mensajeContextual: () => '',
          },
        },
        {
          provide: RefrescoVivoService,
          useValue: { registrar: vi.fn() },
        },
        {
          provide: ToastService,
          useValue: { error: vi.fn(), exito: vi.fn() },
        },
      ],
    });
  });

  it('valida concepto, monto en tiempo real y motivo de anulación', () => {
    const fixture = TestBed.createComponent(EgresosWebComponent);
    const comp = fixture.componentInstance;

    comp.conceptoTocado.set(true);
    comp.montoTocado.set(true);
    expect(comp.errorConcepto()).toBe('El concepto es obligatorio.');
    expect(comp.errorMonto()).toBe('El monto es obligatorio.');
    expect(comp.formValido()).toBe(false);

    comp.formConcepto.set('Compra de fundas');
    comp.formMonto.set('0');
    expect(comp.errorConcepto()).toBeNull();
    expect(comp.errorMonto()).toBe('El monto debe ser mayor a $0.00.');
    expect(comp.formValido()).toBe(false);

    comp.formMonto.set('4.50');
    expect(comp.errorMonto()).toBeNull();
    expect(comp.formValido()).toBe(true);

    comp.motivoTocado.set(true);
    expect(comp.errorMotivo()).toBe('El motivo de anulación es obligatorio.');
    comp.motivoAnulacion.set('Error de registro');
    expect(comp.errorMotivo()).toBeNull();
  });

  it('irAPagina carga la página solicitada desde ComercioService', async () => {
    const fixture = TestBed.createComponent(EgresosWebComponent);
    const comp = fixture.componentInstance;

    await comp.ngOnInit();
    await comp.irAPagina(2);

    expect(comp.paginaActual()).toBe(2);
    expect(listarEgresosPaginado).toHaveBeenLastCalledWith({ pagina: 2, limite: 50 });
  });
});
