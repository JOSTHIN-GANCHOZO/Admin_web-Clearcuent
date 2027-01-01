import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ComercioService } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { VentasWebComponent } from './ventas-web.component';

describe('VentasWebComponent — paginación, filtros y resumen', () => {
  const listarVentasPaginado = vi.fn();
  const obtenerDetalleVenta = vi.fn();
  const puedeEscribir = signal(true);

  beforeEach(() => {
    vi.clearAllMocks();
    listarVentasPaginado.mockResolvedValue({
      ventas: [
        {
          id: 'v-1',
          clienteId: 'c-1',
          clienteNombre: 'Isaac Ganchozo',
          modalidad: 'credito',
          total: 2000,
          saldo: 1000,
          estado: 'abonada',
          codigoComprobante: '000001',
          fecha: '2026-12-30',
          creadoEn: '2026-12-30T10:00:00.000Z',
        },
        {
          id: 'v-2',
          clienteId: 'c-2',
          clienteNombre: 'Cliente Anulado',
          modalidad: 'contado',
          total: 500,
          saldo: 0,
          estado: 'anulada',
          codigoComprobante: '000002',
          fecha: '2026-12-30',
          creadoEn: '2026-12-30T11:00:00.000Z',
        },
      ],
      paginacion: { pagina: 1, limite: 50, totalRegistros: 75, totalPaginas: 2 },
    });

    TestBed.configureTestingModule({
      imports: [VentasWebComponent],
      providers: [
        {
          provide: ComercioService,
          useValue: { listarVentasPaginado, obtenerDetalleVenta },
        },
        {
          provide: ControlOperacionesService,
          useValue: {
            puedeEscribirWeb: () => puedeEscribir(),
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

  it('carga ventas paginadas, excluye anuladas del resumen y filtra por texto/estado', async () => {
    const fixture = TestBed.createComponent(VentasWebComponent);
    const comp = fixture.componentInstance;

    await comp.ngOnInit();

    expect(comp.ventas()).toHaveLength(2);
    expect(comp.paginacion().totalPaginas).toBe(2);
    expect(comp.resumen()).toEqual({ totalVendido: 2000, porCobrar: 1000, cantidad: 1 });

    comp.busqueda.set('000001');
    expect(comp.ventasFiltradas().map((v) => v.id)).toEqual(['v-1']);

    comp.busqueda.set('');
    comp.filtroEstado.set('anulada');
    expect(comp.ventasFiltradas().map((v) => v.id)).toEqual(['v-2']);
  });

  it('irAPagina solicita la página indicada a ComercioService', async () => {
    const fixture = TestBed.createComponent(VentasWebComponent);
    const comp = fixture.componentInstance;

    await comp.ngOnInit();
    await comp.irAPagina(2);

    expect(comp.paginaActual()).toBe(2);
    expect(listarVentasPaginado).toHaveBeenLastCalledWith({ pagina: 2, limite: 50 });
  });
});
