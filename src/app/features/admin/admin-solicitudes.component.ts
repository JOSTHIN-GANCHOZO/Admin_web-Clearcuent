import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  CategoriaSolicitudWeb,
  EstadoSolicitudWeb,
  SolicitudMejoraAdminWeb,
} from '../../core/models';
import { SolicitudesService } from '../../core/solicitudes.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';

@Component({
  selector: 'app-admin-solicitudes',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent],
  templateUrl: './admin-solicitudes.component.html',
  styleUrl: './admin-solicitudes.component.css',
})
export class AdminSolicitudesComponent implements OnInit {
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly toastService = inject(ToastService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly filtroEstado = signal<'todas' | EstadoSolicitudWeb>('todas');
  readonly solicitudes = signal<SolicitudMejoraAdminWeb[]>([]);
  readonly total = signal(0);

  readonly editando = signal<SolicitudMejoraAdminWeb | null>(null);
  readonly nuevoEstado = signal<EstadoSolicitudWeb>('en_revision');
  readonly nuevaNota = signal('');
  readonly guardando = signal(false);

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const resp = await this.solicitudesService.listarAdmin({
        estado: this.filtroEstado(),
        pagina: 1,
        limite: 50,
      });
      this.solicitudes.set(resp.solicitudes);
      this.total.set(resp.total);
    } catch {
      this.error.set('No se pudieron cargar las solicitudes de comerciantes.');
    } finally {
      this.cargando.set(false);
    }
  }

  async cambiarFiltro(estado: 'todas' | EstadoSolicitudWeb): Promise<void> {
    this.filtroEstado.set(estado);
    await this.cargar();
  }

  abrirGestion(s: SolicitudMejoraAdminWeb): void {
    this.editando.set(s);
    this.nuevoEstado.set(s.estado);
    this.nuevaNota.set(s.nota_admin ?? '');
  }

  cerrarGestion(): void {
    this.editando.set(null);
  }

  async guardarGestion(): Promise<void> {
    const actual = this.editando();
    if (!actual || this.guardando()) return;
    this.guardando.set(true);
    try {
      const actualizada = await this.solicitudesService.actualizarEstadoAdmin(actual.id, {
        estado: this.nuevoEstado(),
        nota_admin: this.nuevaNota().trim() || null,
      });
      this.solicitudes.update((lista) =>
        lista.map((item) =>
          item.id === actual.id
            ? {
                ...item,
                estado: actualizada.estado,
                nota_admin: actualizada.nota_admin,
                actualizado_en: actualizada.actualizado_en,
              }
            : item,
        ),
      );
      this.editando.set(null);
      this.toastService.exito('Estado de la solicitud actualizado.', 'Actualizado');
    } catch {
      this.toastService.error('No se pudo actualizar la solicitud.', 'Error');
    } finally {
      this.guardando.set(false);
    }
  }

  etiquetaCategoria(cat: CategoriaSolicitudWeb): string {
    if (cat === 'nueva_funcion') return 'Nueva función';
    if (cat === 'fallo') return 'Fallo';
    return 'Mejora';
  }

  etiquetaEstado(est: EstadoSolicitudWeb): string {
    if (est === 'en_revision') return 'En revisión';
    if (est === 'implementada') return 'Implementada';
    if (est === 'descartada') return 'Descartada';
    return 'Pendiente';
  }

  fechaCorta(iso: string): string {
    try {
      return new Intl.DateTimeFormat('es-EC', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  }
}
