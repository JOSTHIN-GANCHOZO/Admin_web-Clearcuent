import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../core/auth.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CatalogoComponent } from './catalogo.component';
import { CatalogoService } from './catalogo.service';

describe('CatalogoComponent — paginación y validación de producto', () => {
  const listarPaginado = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    listarPaginado.mockResolvedValue({
      productos: [
        {
          id: 'p-1',
          codigo: 'ARR-01',
          nombre: 'Arroz 1kg',
          precio: 150,
          precioCosto: 110,
          categoria: 'Abarrotes',
          activo: true,
          controlarStock: true,
          stock: 10,
          stockMinimo: 2,
          imagenUrl: null,
        },
      ],
      paginacion: { pagina: 1, limite: 50, totalRegistros: 120, totalPaginas: 3 },
    });

    TestBed.configureTestingModule({
      imports: [CatalogoComponent],
      providers: [
        {
          provide: CatalogoService,
          useValue: { listarPaginado },
        },
        {
          provide: ControlOperacionesService,
          useValue: {
            puedeEscribirWeb: () => true,
            mensajeContextual: () => '',
          },
        },
        {
          provide: AuthService,
          useValue: { sesion: () => ({ usuario: { rol: 'MERCHANT' } }) },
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

  it('carga catálogo paginado y navega a la página solicitada', async () => {
    const fixture = TestBed.createComponent(CatalogoComponent);
    const comp = fixture.componentInstance;

    await comp.ngOnInit();
    expect(comp.productos()).toHaveLength(1);
    expect(comp.paginacion().totalPaginas).toBe(3);

    await comp.irAPagina(3);
    expect(comp.paginaActual()).toBe(3);
    expect(listarPaginado).toHaveBeenLastCalledWith({ pagina: 3, limite: 50 });
  });
});
