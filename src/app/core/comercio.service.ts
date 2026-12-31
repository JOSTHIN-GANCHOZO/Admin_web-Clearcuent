import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ControlOperacionesService } from './control-operaciones.service';

import {
  ClienteComercioWeb,
  ConfigRecordatoriosWeb,
  CuentaCobroWeb,
  DetalleClienteComercioWeb,
  DetalleVentaComercioWeb,
  EgresoComercioWeb,
  ResumenComercioWeb,
  VentaComercioWeb,
} from './models';

export interface PaginacionListaWeb {
  pagina: number;
  limite: number;
  totalRegistros: number;
  totalPaginas: number;
}

@Injectable({ providedIn: 'root' })
export class ComercioService {
  private readonly http = inject(HttpClient);
  private readonly controlService = inject(ControlOperacionesService);
  private readonly baseWeb = '/api/v1/web/comercio';

  async obtenerResumen(): Promise<ResumenComercioWeb> {
    return firstValueFrom(this.http.get<ResumenComercioWeb>(`${this.baseWeb}/resumen`));
  }

  async listarClientes(busqueda?: string): Promise<ClienteComercioWeb[]> {
    let params = new HttpParams();
    if (busqueda?.trim()) params = params.set('busqueda', busqueda.trim());
    const resp = await firstValueFrom(
      this.http.get<{ clientes: ClienteComercioWeb[] }>(`${this.baseWeb}/clientes`, { params }),
    );
    return resp.clientes;
  }

  async listarClientesPaginado(filtros?: {
    busqueda?: string;
    pagina?: number;
    limite?: number;
  }): Promise<{ clientes: ClienteComercioWeb[]; paginacion: PaginacionListaWeb }> {
    let params = new HttpParams()
      .set('pagina', String(filtros?.pagina ?? 1))
      .set('limite', String(filtros?.limite ?? 50));
    if (filtros?.busqueda?.trim()) params = params.set('busqueda', filtros.busqueda.trim());
    return firstValueFrom(
      this.http.get<{ clientes: ClienteComercioWeb[]; paginacion: PaginacionListaWeb }>(
        `${this.baseWeb}/clientes`,
        { params },
      ),
    );
  }

  async obtenerDetalleCliente(id: string): Promise<DetalleClienteComercioWeb> {
    return firstValueFrom(
      this.http.get<DetalleClienteComercioWeb>(`${this.baseWeb}/clientes/${id}`),
    );
  }

  async crearCliente(payload: {
    nombre: string;
    telefono: string;
    direccion?: string | null;
    notas?: string | null;
    recordatoriosActivos?: boolean;
    limiteCredito?: number | null;
  }): Promise<ClienteComercioWeb> {
    const resp = await firstValueFrom(
      this.http.post<{ cliente: ClienteComercioWeb }>(`${this.baseWeb}/clientes`, payload),
    );
    return resp.cliente;
  }

  async editarCliente(
    id: string,
    payload: {
      nombre?: string;
      telefono?: string;
      direccion?: string | null;
      notas?: string | null;
      recordatorios_activos?: boolean;
      limite_credito?: number | null;
    },
  ): Promise<void> {
    await firstValueFrom(
      this.http.patch(`/api/v1/clientes/${id}`, payload, {
        headers: this.controlService.headersVersion(),
      }),
    );
  }

  async listarVentas(filtros?: { estado?: string; modalidad?: string }): Promise<VentaComercioWeb[]> {
    let params = new HttpParams();
    if (filtros?.estado && filtros.estado !== 'todas') params = params.set('estado', filtros.estado);
    if (filtros?.modalidad) params = params.set('modalidad', filtros.modalidad);
    const resp = await firstValueFrom(
      this.http.get<{ ventas: VentaComercioWeb[] }>(`${this.baseWeb}/ventas`, { params }),
    );
    return resp.ventas;
  }

  async listarVentasPaginado(filtros?: {
    estado?: string;
    modalidad?: string;
    pagina?: number;
    limite?: number;
  }): Promise<{ ventas: VentaComercioWeb[]; paginacion: PaginacionListaWeb }> {
    let params = new HttpParams()
      .set('pagina', String(filtros?.pagina ?? 1))
      .set('limite', String(filtros?.limite ?? 50));
    if (filtros?.estado && filtros.estado !== 'todas') params = params.set('estado', filtros.estado);
    if (filtros?.modalidad) params = params.set('modalidad', filtros.modalidad);
    return firstValueFrom(
      this.http.get<{ ventas: VentaComercioWeb[]; paginacion: PaginacionListaWeb }>(
        `${this.baseWeb}/ventas`,
        { params },
      ),
    );
  }

  async obtenerDetalleVenta(id: string): Promise<DetalleVentaComercioWeb> {
    const resp = await firstValueFrom(
      this.http.get<{ venta: DetalleVentaComercioWeb }>(`${this.baseWeb}/ventas/${id}`),
    );
    return resp.venta;
  }

  async anularAbono(id: string, motivo: string): Promise<DetalleVentaComercioWeb> {
    const resp = await firstValueFrom(
      this.http.post<{ venta: DetalleVentaComercioWeb }>(
        `${this.baseWeb}/abonos/${id}/anular`,
        { motivo },
        { headers: this.controlService.headersVersion() },
      ),
    );
    return resp.venta;
  }

  async listarEgresos(tipo?: 'gasto' | 'inversion'): Promise<EgresoComercioWeb[]> {
    let params = new HttpParams();
    if (tipo) params = params.set('tipo', tipo);
    const resp = await firstValueFrom(
      this.http.get<{ egresos: EgresoComercioWeb[] }>(`${this.baseWeb}/egresos`, { params }),
    );
    return resp.egresos;
  }

  async listarEgresosPaginado(filtros?: {
    tipo?: 'gasto' | 'inversion';
    pagina?: number;
    limite?: number;
  }): Promise<{ egresos: EgresoComercioWeb[]; paginacion: PaginacionListaWeb }> {
    let params = new HttpParams()
      .set('pagina', String(filtros?.pagina ?? 1))
      .set('limite', String(filtros?.limite ?? 50));
    if (filtros?.tipo) params = params.set('tipo', filtros.tipo);
    return firstValueFrom(
      this.http.get<{ egresos: EgresoComercioWeb[]; paginacion: PaginacionListaWeb }>(
        `${this.baseWeb}/egresos`,
        { params },
      ),
    );
  }

  async crearEgreso(payload: {
    tipo: 'gasto' | 'inversion';
    concepto: string;
    monto: number;
    fecha: string;
  }): Promise<EgresoComercioWeb> {
    const resp = await firstValueFrom(
      this.http.post<{ egreso: EgresoComercioWeb }>(`${this.baseWeb}/egresos`, payload, {
        headers: this.controlService.headersVersion(),
      }),
    );
    return resp.egreso;
  }

  async anularEgreso(id: string, motivoAnulacion: string): Promise<void> {
    await firstValueFrom(
      this.http.patch(
        `/api/v1/egresos/${id}`,
        {
          estado: 'anulado',
          motivo_anulacion: motivoAnulacion,
        },
        { headers: this.controlService.headersVersion() },
      ),
    );
  }

  async listarCuentasCobro(): Promise<CuentaCobroWeb[]> {
    const resp = await firstValueFrom(
      this.http.get<{ cuentas: CuentaCobroWeb[] }>('/api/v1/cuentas-cobro'),
    );
    return resp.cuentas;
  }

  async crearCuentaCobro(payload: {
    banco: string;
    tipo_cuenta: string;
    numero_cuenta: string;
    titular: string;
  }): Promise<CuentaCobroWeb> {
    const resp = await firstValueFrom(
      this.http.post<{ cuenta: CuentaCobroWeb }>('/api/v1/cuentas-cobro', payload),
    );
    return resp.cuenta;
  }

  async eliminarCuentaCobro(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/v1/cuentas-cobro/${id}`));
  }

  async obtenerConfigRecordatorios(): Promise<ConfigRecordatoriosWeb> {
    const resp = await firstValueFrom(
      this.http.get<{ configuracion: ConfigRecordatoriosWeb }>('/api/v1/config-recordatorios'),
    );
    return resp.configuracion;
  }

  async guardarConfigRecordatorios(
    payload: ConfigRecordatoriosWeb,
  ): Promise<ConfigRecordatoriosWeb> {
    const resp = await firstValueFrom(
      this.http.put<{ configuracion: ConfigRecordatoriosWeb }>(
        '/api/v1/config-recordatorios',
        payload,
      ),
    );
    return resp.configuracion;
  }
}
