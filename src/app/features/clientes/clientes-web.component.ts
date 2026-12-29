import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { ComercioService } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { ClienteComercioWeb, DetalleClienteComercioWeb } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

@Component({
  selector: 'app-clientes-web',
  standalone: true,
  imports: [FormsModule, RouterLink, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './clientes-web.component.html',
  styleUrl: './clientes-web.component.css',
})
export class ClientesWebComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly comercioService = inject(ComercioService);
  readonly controlOperaciones = inject(ControlOperacionesService);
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
  readonly formLimiteCredito = signal('');
  readonly formRecordatorios = signal(true);
  readonly nombreTocado = signal(false);
  readonly telefonoTocado = signal(false);
  readonly limiteTocado = signal(false);
  readonly confirmacionVisible = signal(false);
  readonly procesandoConfirmacion = signal(false);

  readonly fichaClienteId = signal<string | null>(null);
  readonly fichaDetalle = signal<DetalleClienteComercioWeb | null>(null);
  readonly cargandoFicha = signal(false);
  readonly errorFicha = signal<string | null>(null);
  readonly tabFicha = signal<'resumen' | 'contacto' | 'recordatorios' | 'creditos' | 'historial'>(
    'resumen',
  );
  readonly limiteHistorialFicha = signal(20);
  private fichaSeq = 0;

  readonly errorLimiteCredito = computed(() => {
    if (!this.limiteTocado()) return null;
    const txt = this.formLimiteCredito().trim();
    if (!txt) return null;
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(txt)) return 'Usa un monto válido (ej. 150.00).';
    return null;
  });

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
    const lim = this.formLimiteCredito().trim();
    const limValido = !lim || /^\d+(?:[.,]\d{1,2})?$/.test(lim);
    return (
      n.length > 0 &&
      !/\d/.test(n) &&
      n.length <= 120 &&
      /^\+?[0-9\s()-]{7,32}$/.test(t) &&
      limValido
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

  async abrirFicha(cliente: ClienteComercioWeb): Promise<void> {
    this.fichaClienteId.set(cliente.id);
    this.fichaDetalle.set(null);
    this.errorFicha.set(null);
    this.tabFicha.set('resumen');
    this.limiteHistorialFicha.set(20);
    await this.cargarFicha(cliente.id);
  }

  async actualizarFicha(): Promise<void> {
    const id = this.fichaClienteId();
    if (!id) return;
    await this.cargarFicha(id);
  }

  cerrarFicha(): void {
    this.fichaSeq += 1;
    this.fichaClienteId.set(null);
    this.fichaDetalle.set(null);
    this.errorFicha.set(null);
  }

  private async cargarFicha(id: string): Promise<void> {
    const seq = ++this.fichaSeq;
    this.cargandoFicha.set(true);
    this.errorFicha.set(null);
    try {
      const detalle = await this.comercioService.obtenerDetalleCliente(id);
      if (seq === this.fichaSeq) {
        this.fichaDetalle.set(detalle);
      }
    } catch (err) {
      if (seq === this.fichaSeq) {
        this.errorFicha.set(this.extraerMensaje(err, 'No se pudo cargar la ficha del cliente.'));
      }
    } finally {
      if (seq === this.fichaSeq) {
        this.cargandoFicha.set(false);
      }
    }
  }

  formatearHoraConsulta(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return iso;
    return new Intl.DateTimeFormat('es-EC', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(fecha);
  }

  abrirNuevo(): void {
    this.editando.set(null);
    this.formNombre.set('');
    this.formTelefono.set('');
    this.formDireccion.set('');
    this.formNotas.set('');
    this.formLimiteCredito.set('');
    this.formRecordatorios.set(true);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.limiteTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  abrirEditar(cliente: ClienteComercioWeb): void {
    this.editando.set(cliente);
    this.formNombre.set(cliente.nombre);
    this.formTelefono.set(cliente.telefono);
    this.formDireccion.set(cliente.direccion ?? '');
    this.formNotas.set(cliente.notas ?? '');
    this.formLimiteCredito.set(
      cliente.limiteCredito !== null && cliente.limiteCredito !== undefined
        ? (Number(cliente.limiteCredito) / 100).toFixed(2)
        : '',
    );
    this.formRecordatorios.set(cliente.recordatoriosActivos);
    this.nombreTocado.set(false);
    this.telefonoTocado.set(false);
    this.limiteTocado.set(false);
    this.formError.set(null);
    this.modalAbierto.set(true);
  }

  readonly puedeEnviarEstadoCuenta = computed(() => this.controlOperaciones.puedeEscribirWeb());

  readonly motivoEstadoCuentaBloqueado = computed(() => {
    const msg = this.controlOperaciones.mensajeContextual();
    return msg
      ? `${msg} No se envía el estado de cuenta hasta sincronizar para evitar saldos desactualizados.`
      : 'Toma el control en esta computadora y sincroniza tu celular antes de enviar el estado de cuenta.';
  });

  etiquetaComportamiento(c: { comportamientoPago?: string | null }): string {
    switch (c.comportamientoPago) {
      case 'puntual':
        return 'Puntual';
      case 'con_atrasos':
        return 'Con atrasos';
      case 'moroso':
        return 'Moroso';
      default:
        return 'Sin créditos';
    }
  }

  inicialesCliente(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'CL';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[1][0]).toUpperCase();
  }

  porcentajeLimiteUsado(resumen: DetalleClienteComercioWeb['resumen']): number {
    if (!resumen.limiteCredito || resumen.limiteCredito <= 0) return 0;
    return Math.min(100, Math.round((resumen.saldoPendiente / resumen.limiteCredito) * 100));
  }

  async enviarEstadoCuentaDesdeFicha(det: DetalleClienteComercioWeb): Promise<void> {
    await this.enviarEstadoCuenta({
      nombre: det.cliente.nombre,
      telefono: det.cliente.telefono,
      creditosActivos: det.resumen.creditosActivos,
      saldoPendiente: det.resumen.saldoPendiente,
    });
  }

  async enviarEstadoCuentaWhatsApp(cliente: ClienteComercioWeb): Promise<void> {
    await this.enviarEstadoCuenta({
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      creditosActivos: cliente.creditosActivos,
      saldoPendiente: cliente.saldoPendiente,
    });
  }

  private async enviarEstadoCuenta(datos: {
    nombre: string;
    telefono: string;
    creditosActivos: number;
    saldoPendiente: number;
  }): Promise<void> {
    if (!this.puedeEnviarEstadoCuenta()) {
      this.toastService.error(this.motivoEstadoCuentaBloqueado());
      return;
    }
    const telefonoLimpio = datos.telefono.replace(/\D/g, '');
    if (!telefonoLimpio) {
      this.toastService.error('El cliente no tiene un teléfono válido para WhatsApp.');
      return;
    }
    let textoCuentas = '';
    try {
      const cuentas = await this.comercioService.listarCuentasCobro();
      if (cuentas.length > 0) {
        textoCuentas =
          '\n\n*Cuentas habilitadas para transferir:*\n' +
          cuentas
            .map(
              (cta, idx) =>
                `${idx + 1}. ${cta.banco} (${cta.tipo_cuenta}) - ${cta.numero_cuenta} · ${cta.titular}`,
            )
            .join('\n');
      }
    } catch {
      // Si falla cargar cuentas, se envía el resumen igual.
    }
    const sesion = this.authService.sesion();
    const nombreComercio =
      sesion?.usuario.negocio?.trim() || sesion?.usuario.nombre?.trim() || 'ClearCuent';
    const mensaje = `*${nombreComercio}*\n*Estado de cuenta*\n\nHola *${datos.nombre}*, te compartimos el resumen de tu cuenta:\n\n• *Créditos activos:* ${datos.creditosActivos}\n• *Total adeudado:* ${this.dinero(datos.saldoPendiente)}${textoCuentas}\n\n¡Muchas gracias por tu preferencia!`;
    const url = `https://wa.me/${telefonoLimpio}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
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
    const limiteTxt = this.formLimiteCredito().trim();
    const limiteCredito = limiteTxt ? Math.round(Number(limiteTxt.replace(',', '.')) * 100) : null;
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
          limite_credito: limiteCredito,
        });
        this.toastService.exito(`Cliente "${nombre}" actualizado.`, 'Cliente actualizado');
      } else {
        await this.comercioService.crearCliente({
          nombre,
          telefono,
          direccion,
          notas,
          recordatoriosActivos: recordatorios,
          limiteCredito,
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
