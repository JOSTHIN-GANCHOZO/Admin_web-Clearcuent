import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ComercioService } from './comercio.service';
import { ControlOperacionesService } from './control-operaciones.service';

describe('ComercioService — paginación y cabeceras C-01', () => {
  let service: ComercioService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ControlOperacionesService,
          useValue: {
            headersVersion: () => ({ 'X-Control-Version': '7' }),
          },
        },
      ],
    });
    service = TestBed.inject(ComercioService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('listarClientesPaginado envía pagina, limite y busqueda en query params', async () => {
    const promesa = service.listarClientesPaginado({
      busqueda: 'Rosa',
      pagina: 2,
      limite: 25,
    });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/web/comercio/clientes' &&
        r.params.get('pagina') === '2' &&
        r.params.get('limite') === '25' &&
        r.params.get('busqueda') === 'Rosa',
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      clientes: [],
      paginacion: { pagina: 2, limite: 25, totalRegistros: 30, totalPaginas: 2 },
    });

    const res = await promesa;
    expect(res.paginacion).toEqual({
      pagina: 2,
      limite: 25,
      totalRegistros: 30,
      totalPaginas: 2,
    });
  });

  it('listarVentasPaginado y listarEgresosPaginado aplican filtros y paginación', async () => {
    const pVentas = service.listarVentasPaginado({
      estado: 'vencida',
      modalidad: 'credito',
      pagina: 3,
      limite: 50,
    });
    const reqV = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/web/comercio/ventas' &&
        r.params.get('pagina') === '3' &&
        r.params.get('limite') === '50' &&
        r.params.get('estado') === 'vencida' &&
        r.params.get('modalidad') === 'credito',
    );
    reqV.flush({
      ventas: [],
      paginacion: { pagina: 3, limite: 50, totalRegistros: 120, totalPaginas: 3 },
    });
    const resV = await pVentas;
    expect(resV.paginacion.totalPaginas).toBe(3);

    const pEgresos = service.listarEgresosPaginado({ tipo: 'gasto', pagina: 2, limite: 50 });
    const reqE = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/web/comercio/egresos' &&
        r.params.get('pagina') === '2' &&
        r.params.get('limite') === '50' &&
        r.params.get('tipo') === 'gasto',
    );
    reqE.flush({
      egresos: [],
      paginacion: { pagina: 2, limite: 50, totalRegistros: 60, totalPaginas: 2 },
    });
    const resE = await pEgresos;
    expect(resE.paginacion.pagina).toBe(2);
  });

  it('anularAbono y editarCliente envían la cabecera X-Control-Version', async () => {
    const pEditar = service.editarCliente('cli-1', { nombre: 'Rosa Pérez' });
    const reqEdit = httpMock.expectOne('/api/v1/clientes/cli-1');
    expect(reqEdit.request.method).toBe('PATCH');
    expect(reqEdit.request.headers.get('X-Control-Version')).toBe('7');
    reqEdit.flush({});
    await pEditar;

    const pAnular = service.anularAbono('abo-1', 'Pago duplicado');
    const reqAnul = httpMock.expectOne('/api/v1/web/comercio/abonos/abo-1/anular');
    expect(reqAnul.request.method).toBe('POST');
    expect(reqAnul.request.headers.get('X-Control-Version')).toBe('7');
    expect(reqAnul.request.body).toEqual({ motivo: 'Pago duplicado' });
    reqAnul.flush({ venta: { id: 'v-1' } });
    const venta = await pAnular;
    expect(venta.id).toBe('v-1');
  });
});
