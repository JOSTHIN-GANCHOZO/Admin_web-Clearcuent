import { DestroyRef, Injectable } from '@angular/core';

const INTERVALO_REFRESCO_MS = 12_000;

@Injectable({ providedIn: 'root' })
export class RefrescoVivoService {
  /**
   * Registra una recarga silenciosa cada 12s (solo si la pestaña está visible)
   * y al volver el foco/visibilidad de la ventana, limpiándose al destruir el componente.
   */
  registrar(destroyRef: DestroyRef, tarea: () => Promise<void>): void {
    let enCurso = false;
    const ejecutar = () => {
      if (enCurso || (typeof document !== 'undefined' && document.hidden)) return;
      enCurso = true;
      void tarea()
        .catch(() => undefined)
        .finally(() => {
          enCurso = false;
        });
    };

    const intervalo = setInterval(ejecutar, INTERVALO_REFRESCO_MS);
    const alVolverVisibilidad = () => {
      if (typeof document !== 'undefined' && !document.hidden) ejecutar();
    };
    const alEnfocar = () => ejecutar();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', alVolverVisibilidad);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', alEnfocar);
    }

    destroyRef.onDestroy(() => {
      clearInterval(intervalo);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', alVolverVisibilidad);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', alEnfocar);
      }
    });
  }
}
