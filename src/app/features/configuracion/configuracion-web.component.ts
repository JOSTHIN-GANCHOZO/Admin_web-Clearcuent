import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { ComercioService } from '../../core/comercio.service';
import { ConfigRecordatoriosWeb, CuentaCobroWeb } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';

@Component({
  selector: 'app-configuracion-web',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './configuracion-web.component.html',
  styleUrl: './configuracion-web.component.css',
})
export class ConfiguracionWebComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly comercioService = inject(ComercioService);
  private readonly toastService = inject(ToastService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly cuentas = signal<CuentaCobroWeb[]>([]);
  readonly modalCuentaAbierto = signal(false);
  readonly guardandoCuenta = signal(false);
  readonly formCuentaError = signal<string | null>(null);
  readonly banco = signal('');
  readonly tipoCuenta = signal('Ahorros');
  readonly numeroCuenta = signal('');
  readonly titular = signal('');
  readonly bancoTocado = signal(false);
  readonly tipoCuentaTocado = signal(false);
  readonly numeroCuentaTocado = signal(false);
  readonly titularTocado = signal(false);

  readonly diasAntes = signal(3);
  readonly avisoDiaVencimiento = signal(true);
  readonly frecuenciaMora = signal(3);
  readonly maxRecordatorios = signal(5);
  readonly horaEnvio = signal('09:00');
  readonly plantillaMensaje = signal('');
  readonly guardandoConfig = signal(false);
  readonly confirmacion = signal<{
    titulo: string;
    mensaje: string;
    textoConfirmar: string;
    peligroso: boolean;
    accion: () => Promise<void>;
  } | null>(null);
  readonly procesandoConfirmacion = signal(false);

  readonly tonosDisponibles = [
    {
      clave: 'amable',
      titulo: 'Amable',
      descripcion: 'Cercano y cordial para clientes frecuentes',
      plantilla:
        '*{negocio}*\n*Recordatorio de pago*\n\nHola *{cliente}*, te saludamos cordialmente. Te recordamos tu cuota #{cuota}:\n\n• *Monto:* {saldo}\n• *Vencimiento:* {fecha}\n\n*Puedes transferir a:*\n{cuentas}\n\n¡Muchas gracias!',
    },
    {
      clave: 'directo',
      titulo: 'Directo',
      descripcion: 'Claro, breve y al punto',
      plantilla:
        '*{negocio}*\n*Recordatorio de pago*\n\nHola *{cliente}*, tienes pendiente la cuota #{cuota}:\n\n• *Monto:* {saldo}\n• *Vencimiento:* {fecha}\n\n*Datos para pago:*\n{cuentas}',
    },
    {
      clave: 'formal',
      titulo: 'Formal',
      descripcion: 'Tono profesional y respetuoso',
      plantilla:
        '*{negocio}*\n*Recordatorio de pago*\n\nEstimado(a) *{cliente}*, le recordamos amablemente su cuota #{cuota}:\n\n• *Monto:* {saldo}\n• *Vencimiento:* {fecha}\n\n*Cuentas habilitadas:*\n{cuentas}\n\nAgradecemos su puntualidad.',
    },
  ] as const;

  readonly tonoSeleccionado = computed(() => {
    const actual = this.plantillaMensaje().trim();
    return this.tonosDisponibles.find((t) => t.plantilla.trim() === actual)?.clave ?? 'personalizado';
  });

  readonly vistaPreviaMensaje = computed(() => {
    const sesion = this.authService.sesion();
    const nombreNegocio =
      sesion?.usuario.negocio?.trim() || sesion?.usuario.nombre?.trim() || 'Mi Negocio';
    const plantilla = this.plantillaMensaje();
    const base = plantilla.includes('{negocio}')
      ? plantilla
      : `*{negocio}*\n*Recordatorio de pago*\n\n${plantilla}`;
    return base
      .replace(/\{negocio\}/g, nombreNegocio)
      .replace(/\{cliente\}/g, 'María López')
      .replace(/\{saldo\}/g, '$25,00')
      .replace(/\{cuota\}/g, '2')
      .replace(/\{fecha\}/g, '28/12/2026')
      .replace(/\{cuentas\}/g, '1. Banco Pichincha (Ahorros) - 2201234567');
  });

  seleccionarTono(plantilla: string): void {
    this.plantillaMensaje.set(plantilla);
  }

  readonly horaValida = computed(() => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(this.horaEnvio().trim());
    if (!m) return false;
    const mins = Number(m[1]) * 60 + Number(m[2]);
    return mins >= 8 * 60 && mins <= 20 * 60;
  });

  readonly configValida = computed(() => {
    return (
      this.diasAntes() >= 1 &&
      this.diasAntes() <= 7 &&
      this.frecuenciaMora() >= 1 &&
      this.frecuenciaMora() <= 7 &&
      this.maxRecordatorios() >= 1 &&
      this.maxRecordatorios() <= 10 &&
      this.horaValida() &&
      this.plantillaMensaje().trim().length >= 1 &&
      this.plantillaMensaje().trim().length <= 2000
    );
  });

  readonly errorBanco = computed(() => {
    if (!this.bancoTocado()) return null;
    const v = this.banco().trim();
    if (!v) return 'El nombre del banco es obligatorio.';
    if (/\d/.test(v)) return 'El nombre del banco no debe contener números.';
    if (v.length > 120) return 'Máximo 120 caracteres.';
    return null;
  });

  readonly errorTipoCuenta = computed(() => {
    if (!this.tipoCuentaTocado()) return null;
    const v = this.tipoCuenta().trim();
    if (!v) return 'El tipo de cuenta es obligatorio.';
    if (/\d/.test(v)) return 'El tipo de cuenta no debe contener números.';
    if (v.length > 50) return 'Máximo 50 caracteres.';
    return null;
  });

  readonly errorNumeroCuenta = computed(() => {
    if (!this.numeroCuentaTocado()) return null;
    const v = this.numeroCuenta().trim();
    if (!v) return 'El número de cuenta es obligatorio.';
    if (!/^[0-9-]+$/.test(v) || v.replaceAll('-', '').length < 4) {
      return 'Solo se permiten dígitos y guiones (mínimo 4 dígitos).';
    }
    return null;
  });

  readonly errorTitular = computed(() => {
    if (!this.titularTocado()) return null;
    const v = this.titular().trim();
    if (!v) return 'El nombre del titular es obligatorio.';
    if (/\d/.test(v)) return 'El nombre del titular no debe contener números.';
    if (v.length > 160) return 'Máximo 160 caracteres.';
    return null;
  });

  readonly cuentaValida = computed(() => {
    const b = this.banco().trim();
    const tc = this.tipoCuenta().trim();
    const n = this.numeroCuenta().trim();
    const t = this.titular().trim();
    return (
      b.length > 0 &&
      !/\d/.test(b) &&
      b.length <= 120 &&
      tc.length > 0 &&
      !/\d/.test(tc) &&
      tc.length <= 50 &&
      /^[0-9-]+$/.test(n) &&
      n.replaceAll('-', '').length >= 4 &&
      t.length > 0 &&
      !/\d/.test(t) &&
      t.length <= 160
    );
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const [cuentas, config] = await Promise.all([
        this.comercioService.listarCuentasCobro(),
        this.comercioService.obtenerConfigRecordatorios(),
      ]);
      this.cuentas.set(cuentas);
      this.aplicarConfig(config);
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudo cargar la configuración.'));
    } finally {
      this.cargando.set(false);
    }
  }

  private aplicarConfig(config: ConfigRecordatoriosWeb): void {
    this.diasAntes.set(config.dias_antes);
    this.avisoDiaVencimiento.set(config.aviso_dia_vencimiento);
    this.frecuenciaMora.set(config.frecuencia_mora);
    this.maxRecordatorios.set(config.max_recordatorios);
    this.horaEnvio.set(config.hora_envio.slice(0, 5));
    this.plantillaMensaje.set(config.plantilla_mensaje);
  }

  abrirNuevaCuenta(): void {
    this.banco.set('');
    this.tipoCuenta.set('Ahorros');
    this.numeroCuenta.set('');
    this.titular.set('');
    this.bancoTocado.set(false);
    this.tipoCuentaTocado.set(false);
    this.numeroCuentaTocado.set(false);
    this.titularTocado.set(false);
    this.formCuentaError.set(null);
    this.modalCuentaAbierto.set(true);
  }

  guardarCuenta(): void {
    this.bancoTocado.set(true);
    this.tipoCuentaTocado.set(true);
    this.numeroCuentaTocado.set(true);
    this.titularTocado.set(true);
    this.formCuentaError.set(null);
    if (!this.cuentaValida()) return;
    this.confirmacion.set({
      titulo: 'Confirmar nueva cuenta de cobro',
      mensaje: `¿Confirmas agregar la cuenta de ${this.banco().trim()} (${this.numeroCuenta().trim()})?`,
      textoConfirmar: 'Sí, agregar',
      peligroso: false,
      accion: () => this.ejecutarGuardarCuenta(),
    });
  }

  private async ejecutarGuardarCuenta(): Promise<void> {
    this.guardandoCuenta.set(true);
    try {
      const creada = await this.comercioService.crearCuentaCobro({
        banco: this.banco().trim(),
        tipo_cuenta: this.tipoCuenta().trim(),
        numero_cuenta: this.numeroCuenta().trim(),
        titular: this.titular().trim(),
      });
      this.cuentas.update((l) => [...l, creada]);
      this.modalCuentaAbierto.set(false);
      this.toastService.exito(`Cuenta de ${creada.banco} agregada.`, 'Cuenta registrada');
    } catch (err) {
      this.formCuentaError.set(this.extraerMensaje(err, 'No se pudo agregar la cuenta.'));
    } finally {
      this.guardandoCuenta.set(false);
    }
  }

  eliminarCuenta(c: CuentaCobroWeb): void {
    this.confirmacion.set({
      titulo: 'Eliminar cuenta de cobro',
      mensaje: `¿Confirmas eliminar la cuenta de ${c.banco} (${c.numero_cuenta})?`,
      textoConfirmar: 'Sí, eliminar',
      peligroso: true,
      accion: () => this.ejecutarEliminarCuenta(c),
    });
  }

  private async ejecutarEliminarCuenta(c: CuentaCobroWeb): Promise<void> {
    this.error.set(null);
    try {
      await this.comercioService.eliminarCuentaCobro(c.id);
      this.cuentas.update((l) => l.filter((x) => x.id !== c.id));
      this.toastService.exito(`Cuenta de ${c.banco} eliminada.`, 'Cuenta eliminada');
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudo eliminar la cuenta.'));
    }
  }

  guardarRecordatorios(): void {
    if (!this.configValida()) return;
    this.confirmacion.set({
      titulo: 'Confirmar configuración de recordatorios',
      mensaje: `¿Confirmas guardar la programación (${this.horaEnvio().trim()}, ${this.diasAntes()} día(s) antes)?`,
      textoConfirmar: 'Sí, guardar',
      peligroso: false,
      accion: () => this.ejecutarGuardarRecordatorios(),
    });
  }

  private async ejecutarGuardarRecordatorios(): Promise<void> {
    this.guardandoConfig.set(true);
    this.error.set(null);
    try {
      const guardada = await this.comercioService.guardarConfigRecordatorios({
        dias_antes: Number(this.diasAntes()),
        aviso_dia_vencimiento: this.avisoDiaVencimiento(),
        frecuencia_mora: Number(this.frecuenciaMora()),
        max_recordatorios: Number(this.maxRecordatorios()),
        hora_envio: this.horaEnvio().trim(),
        plantilla_mensaje: this.plantillaMensaje().trim(),
      });
      this.aplicarConfig(guardada);
      this.toastService.exito('Configuración de recordatorios guardada.', 'Configuración actualizada');
    } catch (err) {
      this.error.set(this.extraerMensaje(err, 'No se pudo guardar la configuración.'));
    } finally {
      this.guardandoConfig.set(false);
    }
  }

  async ejecutarConfirmacion(): Promise<void> {
    const actual = this.confirmacion();
    if (!actual) return;
    this.procesandoConfirmacion.set(true);
    try {
      await actual.accion();
    } finally {
      this.procesandoConfirmacion.set(false);
      this.confirmacion.set(null);
    }
  }

  cancelarConfirmacion(): void {
    if (this.procesandoConfirmacion()) return;
    this.confirmacion.set(null);
  }

  private extraerMensaje(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    return respaldo;
  }
}
