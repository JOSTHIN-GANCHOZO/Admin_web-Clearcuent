import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  CategoriaSolicitudWeb,
  EstadoSolicitudWeb,
  SolicitudMejoraWeb,
} from '../../core/models';
import { SolicitudesService } from '../../core/solicitudes.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';

@Component({
  selector: 'app-solicitudes-web',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent],
  templateUrl: './solicitudes-web.component.html',
  styleUrl: './solicitudes-web.component.css',
})
export class SolicitudesWebComponent implements OnInit {
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly toastService = inject(ToastService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly solicitudes = signal<SolicitudMejoraWeb[]>([]);

  readonly categoria = signal<CategoriaSolicitudWeb>('mejora');
  readonly titulo = signal('');
  readonly descripcion = signal('');
  readonly enviando = signal(false);

  readonly valido = computed(() => {
    const t = this.titulo().trim();
    const d = this.descripcion().trim();
    return t.length >= 3 && t.length <= 120 && d.length >= 10 && d.length <= 1000;
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      this.solicitudes.set(await this.solicitudesService.listarMias());
    } catch {
      this.error.set('No se pudieron cargar tus solicitudes.');
    } finally {
      this.cargando.set(false);
    }
  }

  async enviar(): Promise<void> {
    if (!this.valido() || this.enviando()) return;
    this.enviando.set(true);
    try {
      const creada = await this.solicitudesService.crear({
        categoria: this.categoria(),
        titulo: this.titulo().trim(),
        descripcion: this.descripcion().trim(),
      });
      this.solicitudes.update((lista) => [creada, ...lista]);
      this.titulo.set('');
      this.descripcion.set('');
      this.toastService.exito(
        'Tu solicitud fue enviada al administrador.',
        'Solicitud registrada',
      );
    } catch (err) {
      const codigo =
        err instanceof HttpErrorResponse ? err.error?.error?.codigo : undefined;
      if (codigo === 'limite_solicitudes_diario') {
        this.toastService.error(
          'Alcanzaste el límite de 3 solicitudes cada 24 horas.',
          'Límite diario',
        );
      } else {
        this.toastService.error('No se pudo enviar tu solicitud.', 'Error');
      }
    } finally {
      this.enviando.set(false);
    }
  }

  etiquetaCategoria(cat: CategoriaSolicitudWeb): string {
    if (cat === 'nueva_funcion') return 'Nueva función';
    if (cat === 'fallo') return 'Reportar fallo';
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
