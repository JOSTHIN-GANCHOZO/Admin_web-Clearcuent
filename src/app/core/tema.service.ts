import { Injectable, effect, signal } from '@angular/core';

const CLAVE_STORAGE = 'clearcuent_web_tema';

@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly oscuro = signal<boolean>(this.leerPreferenciaInicial());

  constructor() {
    effect(() => {
      const esOscuro = this.oscuro();
      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        root.setAttribute('data-theme', esOscuro ? 'dark' : 'light');
        root.style.colorScheme = esOscuro ? 'dark' : 'light';
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CLAVE_STORAGE, esOscuro ? 'dark' : 'light');
      }
    });
  }

  alternar(): void {
    this.oscuro.update((actual) => !actual);
  }

  private leerPreferenciaInicial(): boolean {
    if (typeof localStorage !== 'undefined') {
      const guardado = localStorage.getItem(CLAVE_STORAGE);
      if (guardado === 'dark') return true;
      if (guardado === 'light') return false;
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  }
}
