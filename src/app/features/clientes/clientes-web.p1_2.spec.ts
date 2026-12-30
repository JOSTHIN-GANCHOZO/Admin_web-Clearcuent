import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { AuthService } from '../../core/auth.service';
import { ComercioService } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { ToastService } from '../../core/toast.service';
import { ClientesWebComponent } from './clientes-web.component';

describe('C01-10 AdminWeb — Bloqueo WhatsApp en ficha antigua y actualización de saldo tras conciliar', () => {
  const estadoControl = signal({
    estado: 'web_activo' as const,
    titular: 'web' as const,
    version: 2,
    dispositivo_id: null,
    sesion_web_id: 'sid-1',
    es_esta_sesion_web: true,
    solicitud_id: null,
    punto_corte_cursor: null,
    motivo_bloqueo: null,
    requiere_conciliacion: false,
    movil_compatible: true,
    ultima_sync_completa_en: '2026-12-28T15:30:00.000Z',
    actualizado_en: '2026-12-29T10:00:00.000Z',
  });

  const cargarEstado = vi.fn();
  const obtenerDetalleCliente = vi.fn();
  const listarCuentasCobro = vi.fn().mockResolvedValue([]);
  const toastError = vi.fn();
  const openSpy = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'open', { value: openSpy, writable: true });

    TestBed.configureTestingModule({
      imports: [ClientesWebComponent],
      providers: [
        {
          provide: ControlOperacionesService,
          useValue: {
            estado: estadoControl,
            puedeEscribirWeb: () =>
              estadoControl().estado === 'web_activo' && estadoControl().titular === 'web',
            saldoPorVerificar: () => Boolean(estadoControl().requiere_conciliacion),
            puedeEnviarSaldoDefinitivo: () =>
              estadoControl().estado === 'web_activo' &&
              estadoControl().titular === 'web' &&
              !estadoControl().requiere_conciliacion,
            mensajeContextual: () => '',
            cargarEstado,
          },
        },
        {
          provide: ComercioService,
          useValue: {
            listarClientes: vi.fn().mockResolvedValue([]),
            obtenerDetalleCliente,
            listarCuentasCobro,
          },
        },
        {
          provide: AuthService,
          useValue: {
            sesion: () => ({ usuario: { nombre: 'Ana', negocio: 'Tienda Ana' } }),
          },
        },
        {
          provide: ToastService,
          useValue: {
            error: toastError,
            exito: vi.fn(),
          },
        },
      ],
    });
  });

  it('bloquea wa.me cuando requiere_conciliacion=true o falla estado, y actualiza saldo a $80 tras conciliar', async () => {
    const fixture = TestBed.createComponent(ClientesWebComponent);
    const comp = fixture.componentInstance;

    const clienteViejo = {
      id: 'cli-1',
      nombre: 'Luis Pérez',
      telefono: '+593991234567',
      creditosActivos: 1,
      saldoPendiente: 10000,
    };

    // 1. Otra sesión inició revisión -> cargarEstado(true) devuelve requiere_conciliacion=true.
    cargarEstado.mockImplementationOnce(async () => {
      const nuevo = { ...estadoControl(), requiere_conciliacion: true };
      estadoControl.set(nuevo);
      return nuevo;
    });
    await comp.enviarEstadoCuentaWhatsApp(clienteViejo as never);
    expect(openSpy).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();

    // 2. Falla la consulta del estado en el servidor -> bloquea envío.
    cargarEstado.mockResolvedValueOnce(null);
    await comp.enviarEstadoCuentaWhatsApp(clienteViejo as never);
    expect(openSpy).not.toHaveBeenCalled();

    // 3. Conciliación cerrada y saldo actualizado en servidor a $80.00 (8000) -> envía $80.00.
    cargarEstado.mockImplementationOnce(async () => {
      const ok = { ...estadoControl(), requiere_conciliacion: false };
      estadoControl.set(ok);
      return ok;
    });
    obtenerDetalleCliente.mockResolvedValueOnce({
      cliente: { id: 'cli-1', nombre: 'Luis Pérez', telefono: '+593991234567' },
      resumen: { creditosActivos: 1, saldoPendiente: 8000 },
    });

    await comp.enviarEstadoCuentaWhatsApp(clienteViejo as never);
    expect(openSpy).toHaveBeenCalledTimes(1);
    const url = String(openSpy.mock.calls[0][0]);
    expect(url).toContain('wa.me/593991234567');
    expect(decodeURIComponent(url)).toContain('$80.00');
    expect(decodeURIComponent(url)).not.toContain('$100.00');
  });
});
