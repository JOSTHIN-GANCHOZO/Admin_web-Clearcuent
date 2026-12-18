import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ComercioService } from '../../core/comercio.service';
import { ClienteComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

@Component({
  selector: 'app-clientes-web',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './clientes-web.component.html',
  styleUrl: './clientes-web.component.css',
})
export class ClientesWebComponent implements OnInit {
  private readonly comercioService = inject(ComercioService);
  private readonly toastService = inject(ToastService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly clientes = signal<ClienteComercioWeb[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly busqueda = signal('');

  readonly modalAbierto = signal(false);
  readonly editando = signal<ClienteComercioWeb | null>(null);
  readonly guardando = signal(false);
  readonly formError = signal<string | null>(null);

  readonly formNombre = signal('');
  readonly formTelefono = signal('');
  readonly formDireccion = signal('');
  readonly formNotas = signal('');
  readonly formRecordatorios = signal(true);
  readonly nombreTocado = signal(false);
  readonly telefonoTocado = signal(false);
  readonly confirmacionVisible = signal(false);
  readonly procesandoConfirmacion = signal(false);

  readonly errorNombre = computed(() => {
    if (!this.nombreTocado()) return null;
    const v = this.formNombre().trim();
    if (!v) return 'El nombre es obligatorio.';
    if (/\d/.test(v)) return 'El nombre no debe contener números.';
    if (v.length > 120) return 'Máximo 120 caracteres.';
    return null;
  });

  readonly errorTelefono = computed(() => {
    if (!this.telefonoTocado()) return null;
    const v = this.formTelefono().trim();
    if (!v) return 'El teléfono es obligatorio.';
    if (!/^\+?[0-9\s()-]{7,32}$/.test(v)) {
      return 'Ingresa un teléfono válido (solo números, mínimo 7 dígitos).';
    }
    return null;
  });

  readonly formValido = computed(() => {
    const n = this.formNombre().trim();
    const t = this.formTelefono().trim();
    return (
      n.length > 0 &&
      !/\d/.test(n) &&
      n.length <= 120 &&
      /^\+?[0-9\s()-]{7,32}$/.test(t)
    );
  });

  readonly clientesFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    if (!q) return this.clientes();
    return this.clientes().filter(
      (c) => c.nombre.toLowerCase().includes(q) || c.telefono.toLowerCase().includes(q),
    );
  });

  readonly totalPorCobrar = computed(() =>
    this.clientes().reduce((acc, c) => acc + Number(c.saldoPendiente), 0),
  );

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      if (this.modalAbierto()) return;
      this.clientes.set(await this.comercioService.listarClientes());
    });
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      this.clientes.set(await this.comercioService.listarClientes());
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudo cargar la lista de clientes.'));
    } finally {
      this.cargando.set(false);
    }
  }

  dinero(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }

  abrirNuevo(): void {
    this.editando.set(null);
    this.formNombre.set('');
    this.formTelefono.set('');
    this.formDireccion.set('');
    this.formNotas.set('');
    this.formRecordatorios.set(true);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  abrirEditar(cliente: ClienteComercioWeb): void {
    this.editando.set(cliente);
    this.formNombre.set(cliente.nombre);
    this.formTelefono.set(cliente.telefono);
    this.formDireccion.set(cliente.direccion ?? '');
    this.formNotas.set(cliente.notas ?? '');
    this.formRecordatorios.set(cliente.recordatoriosActivos);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    if (this.guardando()) return;
    this.modalAbierto.set(false);
  }

  async guardar(): Promise<void> {
    this.nombreTocado.set(true);
    this.telefonoTocado.set(true);
    this.formError.set(null);

    if (!this.formValido()) return;
    this.confirmacionVisible.set(true);
  }

  async confirmarGuardar(): Promise<void> {
    const nombre = this.formNombre().trim();
    const telefono = this.formTelefono().trim();
    const direccion = this.formDireccion().trim() || null;
    const notas = this.formNotas().trim() || null;
    const recordatorios = this.formRecordatorios();

    this.procesandoConfirmacion.set(true);
    this.guardando.set(true);
    try {
      const actual = this.editando();
      if (actual) {
        await this.comercioService.editarCliente(actual.id, {
          nombre,
          telefono,
          direccion,
          notas,
          recordatorios_activos: recordatorios,
        });
        this.toastService.exito(`Cliente "${nombre}" actualizado.`, 'Cliente actualizado');
      } else {
        await this.comercioService.crearCliente({
          nombre,
          telefono,
          direccion,
          notas,
          recordatoriosActivos: recordatorios,
        });
        this.toastService.exito(`Cliente "${nombre}" agregado.`, 'Cliente registrado');
      }
      this.confirmacionVisible.set(false);
      this.modalAbierto.set(false);
      await this.cargar();
    } catch (err) {
      this.confirmacionVisible.set(false);
      this.formError.set(this.extraerMensaje(err, 'No se pudo guardar el cliente.'));
    } finally {
      this.procesandoConfirmacion.set(false);
      this.guardando.set(false);
    }
  }

  private extraerMensaje(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    return respaldo;
  }
}
