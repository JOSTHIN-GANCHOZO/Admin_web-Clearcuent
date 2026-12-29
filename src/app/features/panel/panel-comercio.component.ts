import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { ComercioService } from '../../core/comercio.service';
import { ResumenComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';

@Component({
  selector: 'app-panel-comercio',
  standalone: true,
  imports: [RouterLink, CargaPantallaComponent],
  templateUrl: './panel-comercio.component.html',
  styleUrl: './panel-comercio.component.css',
})
export class PanelComercioComponent implements OnInit {
  private readonly comercioService = inject(ComercioService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  protected readonly authService = inject(AuthService);

  readonly resumen = signal<ResumenComercioWeb | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly mostrarBienvenida = signal(false);

  async ngOnInit(): Promise<void> {
    const esBienvenida = this.route.snapshot.queryParamMap.get('bienvenida') === '1';
    const oculta =
      typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem('cc_bienvenida_cerrada') === '1';
    this.mostrarBienvenida.set(esBienvenida && !oculta);

    this.refrescoVivo.registrar(this.destroyRef, async () => {
      this.resumen.set(await this.comercioService.obtenerResumen());
    });
    await this.cargar();
  }

  cerrarBienvenida(): void {
    this.mostrarBienvenida.set(false);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('cc_bienvenida_cerrada', '1');
    }
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      this.resumen.set(await this.comercioService.obtenerResumen());
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'No se pudo cargar el resumen del negocio.');
      } else {
        this.error.set('No se pudo conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  dinero(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }
}
