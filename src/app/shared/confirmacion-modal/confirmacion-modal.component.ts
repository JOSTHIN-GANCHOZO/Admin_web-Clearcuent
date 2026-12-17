import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirmacion-modal',
  standalone: true,
  templateUrl: './confirmacion-modal.component.html',
  styleUrl: './confirmacion-modal.component.css',
})
export class ConfirmacionModalComponent {
  @Input() visible = false;
  @Input() titulo = 'Confirmar acción';
  @Input() mensaje = '¿Deseas continuar con esta operación?';
  @Input() textoConfirmar = 'Confirmar';
  @Input() textoCancelar = 'Cancelar';
  @Input() peligroso = false;
  @Input() procesando = false;

  @Output() readonly confirmar = new EventEmitter<void>();
  @Output() readonly cancelar = new EventEmitter<void>();
}
