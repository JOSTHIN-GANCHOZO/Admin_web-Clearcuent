import { Injectable, signal } from '@angular/core';

export interface ToastMensaje {
  id: number;
  tipo: 'exito' | 'error';
  titulo: string;
  mensaje: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 1;
  private readonly listaSignal = signal<ToastMensaje[]>([]);
  readonly toasts = this.listaSignal.asReadonly();

  exito(mensaje: string, titulo = 'Operación completada'): void {
    this.agregar('exito', titulo, mensaje, 4000);
  }

  error(mensaje: string, titulo = 'Ocurrió un problema'): void {
    this.agregar('error', titulo, mensaje, 5500);
  }

  cerrar(id: number): void {
    this.listaSignal.update((lista) => lista.filter((t) => t.id !== id));
  }

  private agregar(
    tipo: 'exito' | 'error',
    titulo: string,
    mensaje: string,
    duracionMs: number,
  ): void {
    const id = this.siguienteId;
    this.siguienteId += 1;
    this.listaSignal.update((lista) => [...lista, { id, tipo, titulo, mensaje }]);
    setTimeout(() => {
      this.cerrar(id);
    }, duracionMs);
  }
}
