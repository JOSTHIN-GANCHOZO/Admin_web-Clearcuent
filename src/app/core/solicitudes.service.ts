import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  CategoriaSolicitudWeb,
  EstadoSolicitudWeb,
  SolicitudMejoraAdminWeb,
  SolicitudMejoraWeb,
} from './models';

@Injectable({ providedIn: 'root' })
export class SolicitudesService {
  private readonly http = inject(HttpClient);
  private readonly baseMerchant = '/api/v1/solicitudes';
  private readonly baseAdmin = '/api/v1/admin/solicitudes';

  async listarMias(): Promise<SolicitudMejoraWeb[]> {
    const resp = await firstValueFrom(
      this.http.get<{ solicitudes: SolicitudMejoraWeb[] }>(this.baseMerchant),
    );
    return resp.solicitudes;
  }

  async crear(payload: {
    categoria: CategoriaSolicitudWeb;
    titulo: string;
    descripcion: string;
  }): Promise<SolicitudMejoraWeb> {
    const resp = await firstValueFrom(
      this.http.post<{ solicitud: SolicitudMejoraWeb }>(this.baseMerchant, payload),
    );
    return resp.solicitud;
  }

  async listarAdmin(opciones: {
    estado?: 'todas' | EstadoSolicitudWeb;
    pagina?: number;
    limite?: number;
  } = {}): Promise<{
    solicitudes: SolicitudMejoraAdminWeb[];
    total: number;
    pagina: number;
    limite: number;
  }> {
    let params = new HttpParams();
    if (opciones.estado) params = params.set('estado', opciones.estado);
    if (opciones.pagina) params = params.set('pagina', String(opciones.pagina));
    if (opciones.limite) params = params.set('limite', String(opciones.limite));
    return firstValueFrom(
      this.http.get<{
        solicitudes: SolicitudMejoraAdminWeb[];
        total: number;
        pagina: number;
        limite: number;
      }>(this.baseAdmin, { params }),
    );
  }

  async actualizarEstadoAdmin(
    id: string,
    payload: { estado: EstadoSolicitudWeb; nota_admin?: string | null },
  ): Promise<SolicitudMejoraWeb> {
    const resp = await firstValueFrom(
      this.http.patch<{ solicitud: SolicitudMejoraWeb }>(`${this.baseAdmin}/${id}`, payload),
    );
    return resp.solicitud;
  }
}
