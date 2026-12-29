import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  EstadisticasRegistrosAdmin,
  ListaCuentasAdmin,
  MetricasPilotoAdmin,
  PeriodoEstadisticasAdmin,
  ResumenAdmin,
} from '../../core/models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/admin';

  async obtenerResumen(): Promise<ResumenAdmin> {
    return firstValueFrom(this.http.get<ResumenAdmin>(`${this.baseUrl}/resumen`));
  }

  async obtenerMetricasPiloto(): Promise<MetricasPilotoAdmin> {
    return firstValueFrom(this.http.get<MetricasPilotoAdmin>(`${this.baseUrl}/piloto`));
  }

  async obtenerEstadisticasRegistros(
    periodo: PeriodoEstadisticasAdmin,
  ): Promise<EstadisticasRegistrosAdmin> {
    const params = new HttpParams().set('periodo', periodo);
    return firstValueFrom(
      this.http.get<EstadisticasRegistrosAdmin>(`${this.baseUrl}/estadisticas/registros`, {
        params,
      }),
    );
  }

  async listarCuentas(pagina = 1, limite = 20): Promise<ListaCuentasAdmin> {
    const params = new HttpParams().set('pagina', String(pagina)).set('limite', String(limite));
    return firstValueFrom(this.http.get<ListaCuentasAdmin>(`${this.baseUrl}/cuentas`, { params }));
  }
}
