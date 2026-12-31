import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ControlOperacionesService } from '../../core/control-operaciones.service';
import type { PaginacionListaWeb } from '../../core/comercio.service';

import {
  ProductoCatalogo,
  ProductoCrearPayload,
  ProductoEditarPayload,
  ResultadoImportacionProductos,
} from '../../core/models';

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly controlService = inject(ControlOperacionesService);
  private readonly baseUrl = '/api/v1/productos';

  async listar(filtros?: {
    busqueda?: string;
    estado?: 'activos' | 'inactivos' | 'todos';
    categoria?: string;
  }): Promise<ProductoCatalogo[]> {
    let params = new HttpParams();
    if (filtros?.busqueda) params = params.set('busqueda', filtros.busqueda);
    if (filtros?.estado) params = params.set('estado', filtros.estado);
    if (filtros?.categoria) params = params.set('categoria', filtros.categoria);

    const resp = await firstValueFrom(
      this.http.get<{ productos: ProductoCatalogo[] }>(this.baseUrl, { params }),
    );
    return resp.productos;
  }

  async listarPaginado(filtros?: {
    busqueda?: string;
    estado?: 'activos' | 'inactivos' | 'todos';
    categoria?: string;
    pagina?: number;
    limite?: number;
  }): Promise<{ productos: ProductoCatalogo[]; paginacion: PaginacionListaWeb }> {
    let params = new HttpParams()
      .set('pagina', String(filtros?.pagina ?? 1))
      .set('limite', String(filtros?.limite ?? 50));
    if (filtros?.busqueda) params = params.set('busqueda', filtros.busqueda);
    if (filtros?.estado) params = params.set('estado', filtros.estado);
    if (filtros?.categoria) params = params.set('categoria', filtros.categoria);

    return firstValueFrom(
      this.http.get<{ productos: ProductoCatalogo[]; paginacion: PaginacionListaWeb }>(
        this.baseUrl,
        { params },
      ),
    );
  }

  async crear(payload: ProductoCrearPayload): Promise<ProductoCatalogo> {
    const resp = await firstValueFrom(
      this.http.post<{ producto: ProductoCatalogo }>(this.baseUrl, payload, {
        headers: this.controlService.headersVersion(),
      }),
    );
    return resp.producto;
  }

  async editar(id: string, payload: ProductoEditarPayload): Promise<ProductoCatalogo> {
    const resp = await firstValueFrom(
      this.http.patch<{ producto: ProductoCatalogo }>(`${this.baseUrl}/${id}`, payload, {
        headers: this.controlService.headersVersion(),
      }),
    );
    return resp.producto;
  }

  async eliminar(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.baseUrl}/${id}`));
  }

  async importar(productos: ProductoCrearPayload[]): Promise<ResultadoImportacionProductos> {
    return firstValueFrom(
      this.http.post<ResultadoImportacionProductos>(
        `${this.baseUrl}/importar`,
        { productos },
        { headers: this.controlService.headersVersion() },
      ),
    );
  }

  async subirImagen(
    id: string,
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp',
    contenidoBase64: string,
  ): Promise<ProductoCatalogo> {
    const resp = await firstValueFrom(
      this.http.put<{ producto: ProductoCatalogo }>(`${this.baseUrl}/${id}/imagen`, {
        mime_type: mimeType,
        contenido_base64: contenidoBase64,
      }),
    );
    return resp.producto;
  }

  async quitarImagen(id: string): Promise<ProductoCatalogo> {
    const resp = await firstValueFrom(
      this.http.delete<{ producto: ProductoCatalogo }>(`${this.baseUrl}/${id}/imagen`),
    );
    return resp.producto;
  }
}
