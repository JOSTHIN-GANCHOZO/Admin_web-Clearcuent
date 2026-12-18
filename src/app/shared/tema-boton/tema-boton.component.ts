import { Component, inject, input } from '@angular/core';

import { TemaService } from '../../core/tema.service';

@Component({
  selector: 'app-tema-boton',
  standalone: true,
  template: `
    <button
      type="button"
      class="tema-btn"
      [class.tema-btn-compacto]="compacto()"
      [class.tema-btn-full]="anchoCompleto()"
      [attr.aria-label]="temaService.oscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
      [title]="temaService.oscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
      (click)="temaService.alternar()"
    >
      @if (temaService.oscuro()) {
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="4" />
          <path
            d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
            stroke-linecap="round"
          />
        </svg>
        @if (!compacto()) {
          <span>Modo claro</span>
        }
      } @else {
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
          <path
            d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        @if (!compacto()) {
          <span>Modo oscuro</span>
        }
      }
    </button>
  `,
  styles: [
    `
      .tema-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        padding: 0.52rem 0.95rem;
        border-radius: 12px;
        border: 1px solid var(--cc-border);
        background: var(--cc-surface);
        color: var(--cc-text);
        font-size: 0.84rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: var(--cc-shadow);
        transition:
          background-color 0.16s ease,
          border-color 0.16s ease,
          color 0.16s ease;
      }

      .tema-btn:hover {
        background: var(--cc-surface-mint);
        border-color: var(--cc-primary);
        color: var(--cc-primary-hover);
      }

      .tema-btn-full {
        width: 100%;
      }

      .tema-btn-compacto {
        width: 38px;
        height: 38px;
        padding: 0;
      }
    `,
  ],
})
export class TemaBotonComponent {
  protected readonly temaService = inject(TemaService);

  readonly compacto = input(false);
  readonly anchoCompleto = input(false);
}
