import { Directive, ElementRef, HostListener, OnInit } from '@angular/core';

/**
 * Evita que el navegador autorrellene el campo al cargar o recargar la página,
 * manteniendo las sugerencias guardadas disponibles al enfocar o tocar el input.
 */
@Directive({
  selector: 'input[ccSinAutocompletado]',
  standalone: true,
})
export class SinAutocompletadoInicialDirective implements OnInit {
  private desbloqueado = false;

  constructor(private readonly el: ElementRef<HTMLInputElement>) {}

  ngOnInit(): void {
    const input = this.el.nativeElement;
    if (!input.readOnly && !input.disabled) {
      input.setAttribute('readonly', 'true');
    }
  }

  @HostListener('pointerdown')
  @HostListener('focus')
  @HostListener('keydown')
  desbloquear(): void {
    if (this.desbloqueado) return;
    this.desbloqueado = true;
    this.el.nativeElement.removeAttribute('readonly');
  }
}
