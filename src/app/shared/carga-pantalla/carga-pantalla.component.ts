import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-carga-pantalla',
  standalone: true,
  templateUrl: './carga-pantalla.component.html',
  styleUrl: './carga-pantalla.component.css',
})
export class CargaPantallaComponent {
  @Input({ required: true }) titulo = 'Cargando...';
  @Input() detalle = 'Esto tomará solo un momento.';
}
