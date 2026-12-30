import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, JsonPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';

interface EventoAuditoriaWeb {
  id: string;
  actorId: string | null;
  actorRol: 'ADMIN' | 'MERCHANT' | 'SISTEMA';
  accion: string;
  entidad: string;
  entidadId: string | null;
  resultado: 'exito' | 'fallo' | 'bloqueado';
  motivo: string | null;
  correlacionId: string | null;
  metadatos: Record<string, unknown>;
  creadoEn: string;
}

@Component({
  selector: 'app-admin-auditoria',
  standalone: true,
  imports: [FormsModule, DatePipe, JsonPipe],
  template: `
    <div class="page-stack">
      <header class="page-header">
        <div>
          <h1 class="page-title">Auditoría Administrativa</h1>
          <p class="page-subtitle">
            Registro persistente de inicios de sesión ADMIN, 2FA, revocaciones, recuperaciones y conciliaciones.
          </p>
        </div>
      </header>

      <section class="cc-card" style="padding: 1rem;">
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;">
          <input
            type="text"
            class="cc-input"
            style="flex:1 1 220px;"
            [(ngModel)]="filtroQ"
            placeholder="Buscar por acción, entidad, correlación o motivo..."
          />
          <select class="cc-input" style="width:150px;" [(ngModel)]="filtroRol">
            <option value="">Todos los roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="MERCHANT">MERCHANT</option>
            <option value="SISTEMA">SISTEMA</option>
          </select>
          <select class="cc-input" style="width:160px;" [(ngModel)]="filtroResultado">
            <option value="">Todos los resultados</option>
            <option value="exito">Éxito</option>
            <option value="fallo">Fallo</option>
            <option value="bloqueado">Bloqueado</option>
          </select>
          <button type="button" class="cc-btn cc-btn-primary cc-btn-sm" (click)="cargar(1)">
            Filtrar
          </button>
        </div>
      </section>

      @if (error()) {
        <div class="cc-card" style="padding: 1rem; color: var(--cc-danger);">{{ error() }}</div>
      }

      <section class="cc-card" style="padding: 1rem; overflow-x:auto;">
        <table class="cc-table" style="width:100%; border-collapse:collapse;">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Rol</th>
              <th>Acción</th>
              <th>Entidad</th>
              <th>Resultado</th>
              <th>Motivo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (ev of eventos(); track ev.id) {
              <tr>
                <td>{{ ev.creadoEn | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
                <td>{{ ev.actorRol }}</td>
                <td><code>{{ ev.accion }}</code></td>
                <td>{{ ev.entidad }}</td>
                <td>{{ ev.resultado }}</td>
                <td>{{ ev.motivo ?? '—' }}</td>
                <td>
                  <button type="button" class="cc-btn cc-btn-ghost cc-btn-sm" (click)="verDetalle(ev.id)">
                    Detalle
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" style="text-align:center;padding:1.5rem;opacity:0.75;">
                  {{ cargando() ? 'Cargando eventos...' : 'No hay eventos de auditoría para los filtros actuales.' }}
                </td>
              </tr>
            }
          </tbody>
        </table>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:1rem;">
          <span>Página {{ pagina() }} de {{ totalPaginas() }} ({{ total() }} eventos)</span>
          <div style="display:flex;gap:0.5rem;">
            <button
              type="button"
              class="cc-btn cc-btn-ghost cc-btn-sm"
              [disabled]="pagina() <= 1 || cargando()"
              (click)="cargar(pagina() - 1)"
            >
              Anterior
            </button>
            <button
              type="button"
              class="cc-btn cc-btn-ghost cc-btn-sm"
              [disabled]="pagina() >= totalPaginas() || cargando()"
              (click)="cargar(pagina() + 1)"
            >
              Siguiente
            </button>
          </div>
        </div>
      </section>
    </div>

    @if (eventoDetalle(); as det) {
      <div class="cc-modal-backdrop" (click)="eventoDetalle.set(null)">
        <div class="cc-modal" style="max-width:560px;width:94vw;" (click)="$event.stopPropagation()">
          <div class="cc-modal-header">
            <h3>Detalle del evento</h3>
            <button type="button" class="cc-btn cc-btn-ghost cc-btn-sm" (click)="eventoDetalle.set(null)">✕</button>
          </div>
          <div class="cc-modal-body" style="font-size:0.9rem;display:grid;gap:0.45rem;">
            <div><strong>ID:</strong> {{ det.id }}</div>
            <div><strong>Actor:</strong> {{ det.actorRol }} · {{ det.actorId ?? 'sistema' }}</div>
            <div><strong>Acción:</strong> {{ det.accion }} ({{ det.resultado }})</div>
            <div><strong>Entidad:</strong> {{ det.entidad }} · {{ det.entidadId ?? '—' }}</div>
            <div><strong>Correlación:</strong> {{ det.correlacionId ?? '—' }}</div>
            <div><strong>Motivo:</strong> {{ det.motivo ?? '—' }}</div>
            <div><strong>Metadatos sanitizados:</strong></div>
            <pre style="margin:0;padding:0.65rem;border-radius:10px;background:rgba(148,163,184,0.12);overflow-x:auto;">{{ det.metadatos | json }}</pre>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminAuditoriaComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly eventos = signal<EventoAuditoriaWeb[]>([]);
  readonly eventoDetalle = signal<EventoAuditoriaWeb | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly pagina = signal(1);
  readonly totalPaginas = signal(1);
  readonly total = signal(0);

  filtroQ = '';
  filtroRol = '';
  filtroResultado = '';

  ngOnInit(): void {
    void this.cargar(1);
  }

  async cargar(paginaObjetivo: number): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      let params = new HttpParams().set('pagina', String(paginaObjetivo)).set('limite', '20');
      if (this.filtroQ.trim()) params = params.set('q', this.filtroQ.trim());
      if (this.filtroRol) params = params.set('actorRol', this.filtroRol);
      if (this.filtroResultado) params = params.set('resultado', this.filtroResultado);

      const resp = await firstValueFrom(
        this.http.get<{
          pagina: number;
          totalPaginas: number;
          total: number;
          eventos: EventoAuditoriaWeb[];
        }>('/api/v1/admin/auditoria', { params }),
      );
      this.eventos.set(resp.eventos);
      this.pagina.set(resp.pagina);
      this.totalPaginas.set(resp.totalPaginas);
      this.total.set(resp.total);
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'No se pudo consultar la bitácora.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async verDetalle(id: string): Promise<void> {
    try {
      const resp = await firstValueFrom(
        this.http.get<{ evento: EventoAuditoriaWeb }>(`/api/v1/admin/auditoria/${id}`),
      );
      this.eventoDetalle.set(resp.evento);
    } catch {
      this.error.set('No se pudo cargar el detalle del evento.');
    }
  }
}
