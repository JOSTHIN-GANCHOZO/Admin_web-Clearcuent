import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, Component, ElementRef, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth.service';
import { TemaService } from '../../core/tema.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { SinAutocompletadoInicialDirective } from '../../shared/directives/sin-autocompletado-inicial.directive';
import { TemaBotonComponent } from '../../shared/tema-boton/tema-boton.component';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type ModoLogin =
  | 'login'
  | 'solicitar'
  | 'codigo'
  | 'nueva'
  | 'google_negocio'
  | 'reg_correo'
  | 'reg_codigo'
  | 'reg_datos'
  | 'admin_2fa_configurar'
  | 'admin_2fa_verificar'
  | 'admin_2fa_codigos';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, TemaBotonComponent, SinAutocompletadoInicialDirective],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent implements AfterViewInit {
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly temaService = inject(TemaService);
  private readonly toastService = inject(ToastService);
  @ViewChild('googleBtnHost') googleBtnHost?: ElementRef<HTMLDivElement>;
  private readonly gsiListo = signal(false);

  constructor() {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('registro') === '1' || params.get('modo') === 'registro') {
        this.abrirRegistro();
      }
    }
    effect(() => {
      const esOscuro = this.temaService.oscuro();
      const modoActual = this.modo();
      if (this.gsiListo() && (modoActual === 'login' || modoActual === 'reg_correo')) {
        setTimeout(() => this.renderizarBotonGoogle(esOscuro), 0);
      }
    });
  }

  readonly modo = signal<ModoLogin>('login');
  readonly esRegistro = computed(
    () => this.modo().startsWith('reg_') || this.modo() === 'google_negocio',
  );
  readonly googleDisponible = signal(false);
  readonly googleTokenPendiente = signal<string | null>(null);
  readonly googleNombrePendiente = signal('');
  readonly desafio2faToken = signal('');
  readonly qr2faDataUrl = signal('');
  readonly secreto2faManual = signal('');
  readonly codigo2fa = signal('');
  readonly codigoRecuperacion2fa = signal('');
  readonly usarCodigoRecuperacion2fa = signal(false);
  readonly codigosRecuperacionGenerados = signal<string[]>([]);
  readonly negocioGoogle = signal('');
  readonly regNombre = signal('');
  readonly regNegocio = signal('');
  readonly regAceptaLegal = signal(false);
  readonly regTocado = signal(false);
  readonly mostrarRegClave = signal(false);
  readonly mostrarRegConf = signal(false);
  private comprobanteRegistro = '';

  readonly errorNombreReg = computed(() => {
    if (!this.regTocado()) return null;
    const v = this.regNombre().trim();
    if (!v) return 'Ingresa tu nombre y apellido.';
    if (v.split(/\s+/).length < 2) return 'Ingresa al menos un nombre y un apellido.';
    return null;
  });

  readonly errorNegocioReg = computed(() => {
    if (!this.regTocado()) return null;
    const v = this.regNegocio().trim();
    if (v.length < 2) return 'Ingresa el nombre de tu negocio (mínimo 2 caracteres).';
    return null;
  });
  readonly correo = signal('');
  readonly contrasena = signal('');
  readonly mostrarContrasena = signal(false);
  readonly correoTocado = signal(false);
  readonly contrasenaTocada = signal(false);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly codigo = signal('');
  readonly digitosCodigo = computed(() =>
    Array.from({ length: 6 }, (_, i) => this.codigo()[i] ?? ''),
  );
  readonly nuevaContrasena = signal('');
  readonly confirmarContrasena = signal('');
  readonly recuperacionTocada = signal(false);
  private comprobanteRecuperacion = '';

  readonly errorCorreo = computed(() => {
    if (!this.correoTocado()) return null;
    const valor = this.correo().trim();
    if (!valor) return 'Ingresa tu correo electrónico.';
    if (!EMAIL_REGEX.test(valor)) return 'Ingresa un correo electrónico válido.';
    return null;
  });

  readonly errorContrasena = computed(() => {
    if (!this.contrasenaTocada()) return null;
    if (!this.contrasena()) return 'Ingresa tu contraseña.';
    return null;
  });

  readonly formularioValido = computed(() => {
    const c = this.correo().trim();
    return EMAIL_REGEX.test(c) && this.contrasena().length > 0;
  });

  readonly errorCodigo = computed(() => {
    if (!this.recuperacionTocada()) return null;
    return /^\d{6}$/.test(this.codigo().trim()) ? null : 'Ingresa el código de 6 dígitos.';
  });

  readonly errorNuevaClave = computed(() => {
    if (!this.recuperacionTocada()) return null;
    const v = this.nuevaContrasena();
    if (v.length < 10) return 'Debe tener al menos 10 caracteres.';
    if (!/[A-Z]/.test(v) || !/[a-z]/.test(v) || !/\d/.test(v) || !/[^A-Za-z0-9\s]/.test(v)) {
      return 'Incluye mayúscula, minúscula, número y un símbolo.';
    }
    return null;
  });

  readonly requisitosNuevaClave = computed(() => {
    const v = this.nuevaContrasena();
    return [
      { etiqueta: 'Mínimo 10 caracteres', cumplido: v.length >= 10 },
      { etiqueta: 'Al menos una letra mayúscula (A-Z)', cumplido: /[A-Z]/.test(v) },
      { etiqueta: 'Al menos una letra minúscula (a-z)', cumplido: /[a-z]/.test(v) },
      { etiqueta: 'Al menos un número (0-9)', cumplido: /\d/.test(v) },
      { etiqueta: 'Al menos un símbolo (!@#$...)', cumplido: /[^A-Za-z0-9\s]/.test(v) },
    ];
  });

  readonly errorConfirmarClave = computed(() => {
    if (!this.recuperacionTocada()) return null;
    return this.confirmarContrasena() === this.nuevaContrasena()
      ? null
      : 'Las contraseñas no coinciden.';
  });

  abrirRecuperacion(): void {
    this.error.set(null);
    this.aviso.set(null);
    this.recuperacionTocada.set(false);
    this.codigo.set('');
    this.nuevaContrasena.set('');
    this.confirmarContrasena.set('');
    this.comprobanteRecuperacion = '';
    this.modo.set('solicitar');
  }

  volverALogin(): void {
    this.error.set(null);
    this.aviso.set(null);
    this.modo.set('login');
  }

  abrirRegistro(): void {
    this.error.set(null);
    this.aviso.set(null);
    this.correoTocado.set(false);
    this.regTocado.set(false);
    this.recuperacionTocada.set(false);
    this.regNombre.set('');
    this.regNegocio.set('');
    this.nuevaContrasena.set('');
    this.confirmarContrasena.set('');
    this.codigo.set('');
    this.comprobanteRegistro = '';
    this.regAceptaLegal.set(false);
    this.modo.set('reg_correo');
  }

  async solicitarVerificacionRegistro(): Promise<void> {
    this.correoTocado.set(true);
    this.error.set(null);
    this.aviso.set(null);

    const correo = this.correo().trim();
    if (this.errorCorreo() !== null || !correo) {
      return;
    }

    this.cargando.set(true);
    try {
      await firstValueFrom(
        this.http.post('/api/v1/auth/registro/verificacion/solicitar', { correo }),
      );
      this.codigo.set('');
      this.recuperacionTocada.set(false);
      this.aviso.set('Te enviamos un código de 6 dígitos para verificar tu correo.');
      this.modo.set('reg_codigo');
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'No fue posible enviar el código.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }



  async verificarCodigoRegistro(): Promise<void> {
    this.recuperacionTocada.set(true);
    this.error.set(null);
    this.aviso.set(null);
    if (this.errorCodigo() !== null) return;

    this.cargando.set(true);
    try {
      const correo = this.correo().trim();
      const verif = await firstValueFrom(
        this.http.post<{ datos: { comprobanteVerificacion: string } }>(
          '/api/v1/auth/registro/verificacion/confirmar',
          { correo, codigo: this.codigo().trim() },
        ),
      );
      this.comprobanteRegistro = verif.datos.comprobanteVerificacion;
      this.recuperacionTocada.set(false);
      this.regTocado.set(false);
      this.aviso.set('Correo verificado. Completa tus datos para finalizar.');
      this.modo.set('reg_datos');
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'El código no es válido o ha vencido.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }



  async completarRegistroWeb(): Promise<void> {
    this.regTocado.set(true);
    this.recuperacionTocada.set(true);
    this.error.set(null);
    this.aviso.set(null);

    if (
      this.errorNombreReg() !== null ||
      this.errorNegocioReg() !== null ||
      this.errorNuevaClave() !== null ||
      this.errorConfirmarClave() !== null ||
      !this.regAceptaLegal() ||
      !this.comprobanteRegistro
    ) {
      this.error.set('Completa todos los campos, los requisitos de contraseña y acepta los términos.');
      return;
    }

    this.cargando.set(true);
    try {
      const sesion = await this.authService.registrarWeb({
        nombre: this.regNombre().trim(),
        negocio: this.regNegocio().trim(),
        correo: this.correo().trim(),
        comprobanteVerificacion: this.comprobanteRegistro,
        contrasena: this.nuevaContrasena(),
        confirmarContrasena: this.confirmarContrasena(),
        aceptaPolitica: true,
        aceptaTerminos: true,
        declaraMayoriaEdad: true,
      });
      this.toastService.exito('Cuenta de comercio creada con éxito.', '¡Bienvenido!');
      await this.router.navigateByUrl(
        sesion.usuario.rol === 'MERCHANT'
          ? '/panel?bienvenida=1'
          : this.authService.rutaInicioPorRol(sesion.usuario.rol),
      );
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'No fue posible completar el registro.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }



  onDigitoInput(indice: number, evento: Event, contenedor: HTMLElement): void {
    const input = evento.target as HTMLInputElement;
    const soloDigitos = input.value.replace(/\D+/g, '');
    const actual = Array.from({ length: 6 }, (_, i) => this.codigo()[i] ?? '');

    if (soloDigitos.length > 1) {
      for (let offset = 0; offset < soloDigitos.length && indice + offset < 6; offset += 1) {
        actual[indice + offset] = soloDigitos[offset];
      }
      this.codigo.set(actual.join('').slice(0, 6));
      const siguiente = Math.min(5, indice + soloDigitos.length - 1);
      this.enfocarCasilla(contenedor, siguiente);
      return;
    }

    const digito = soloDigitos.slice(-1);
    input.value = digito;
    actual[indice] = digito;
    this.codigo.set(actual.join('').slice(0, 6));
    if (digito && indice < 5) {
      this.enfocarCasilla(contenedor, indice + 1);
    }
  }

  onDigitoKeydown(indice: number, evento: KeyboardEvent, contenedor: HTMLElement): void {
    if (evento.key === 'ArrowLeft' && indice > 0) {
      evento.preventDefault();
      this.enfocarCasilla(contenedor, indice - 1);
      return;
    }
    if (evento.key === 'ArrowRight' && indice < 5) {
      evento.preventDefault();
      this.enfocarCasilla(contenedor, indice + 1);
      return;
    }
    if (evento.key === 'Backspace') {
      const input = evento.target as HTMLInputElement;
      if (!input.value && indice > 0) {
        evento.preventDefault();
        const actual = Array.from({ length: 6 }, (_, i) => this.codigo()[i] ?? '');
        actual[indice - 1] = '';
        this.codigo.set(actual.join('').slice(0, 6));
        this.enfocarCasilla(contenedor, indice - 1);
      }
    }
  }

  onDigitoPaste(evento: ClipboardEvent, contenedor: HTMLElement): void {
    const texto = evento.clipboardData?.getData('text') ?? '';
    const digitos = texto.replace(/\D+/g, '').slice(0, 6);
    if (!digitos) return;
    evento.preventDefault();
    this.codigo.set(digitos);
    this.enfocarCasilla(contenedor, Math.min(5, Math.max(0, digitos.length - 1)));
  }

  private enfocarCasilla(contenedor: HTMLElement, indice: number): void {
    const inputs = contenedor.querySelectorAll<HTMLInputElement>('input');
    const objetivo = inputs.item(indice);
    if (objetivo) {
      objetivo.focus();
      objetivo.select();
    }
  }

  async solicitarCodigo(): Promise<void> {
    this.correoTocado.set(true);
    this.error.set(null);
    this.aviso.set(null);
    const correoLimpio = this.correo().trim().toLowerCase();
    if (!EMAIL_REGEX.test(correoLimpio)) return;

    this.cargando.set(true);
    try {
      await firstValueFrom(
        this.http.post('/api/v1/auth/recuperacion/solicitar', { correo: correoLimpio }),
      );
      this.aviso.set(
        'Si el correo está registrado, enviamos un código de 6 dígitos a tu bandeja.',
      );
      this.recuperacionTocada.set(false);
      this.modo.set('codigo');
    } catch (err) {
      this.asignarErrorHttp(err, 'No se pudo solicitar el código de recuperación.');
    } finally {
      this.cargando.set(false);
    }
  }



  async confirmarCodigo(): Promise<void> {
    this.recuperacionTocada.set(true);
    this.error.set(null);
    const codigoLimpio = this.codigo().trim();
    if (!/^\d{6}$/.test(codigoLimpio)) return;

    this.cargando.set(true);
    try {
      const resp = await firstValueFrom(
        this.http.post<{ datos?: { comprobanteRecuperacion?: string } }>(
          '/api/v1/auth/recuperacion/confirmar',
          { correo: this.correo().trim().toLowerCase(), codigo: codigoLimpio },
        ),
      );
      this.comprobanteRecuperacion = resp?.datos?.comprobanteRecuperacion ?? '';
      if (!this.comprobanteRecuperacion) {
        this.error.set('El código no es válido o ya expiró.');
        return;
      }
      this.recuperacionTocada.set(false);
      this.aviso.set(null);
      this.modo.set('nueva');
    } catch (err) {
      this.asignarErrorHttp(err, 'El código no es válido o ya expiró.');
    } finally {
      this.cargando.set(false);
    }
  }



  async restablecerContrasena(): Promise<void> {
    this.recuperacionTocada.set(true);
    this.error.set(null);
    if (this.errorNuevaClave() !== null || this.errorConfirmarClave() !== null) return;

    this.cargando.set(true);
    try {
      await firstValueFrom(
        this.http.post('/api/v1/auth/recuperacion/restablecer', {
          comprobanteRecuperacion: this.comprobanteRecuperacion,
          nuevaContrasena: this.nuevaContrasena(),
          confirmarContrasena: this.confirmarContrasena(),
        }),
      );
      this.toastService.exito('Contraseña restablecida. Ya puedes iniciar sesión.');
      this.contrasena.set('');
      this.contrasenaTocada.set(false);
      this.volverALogin();
    } catch (err) {
      this.asignarErrorHttp(err, 'No se pudo restablecer la contraseña.');
    } finally {
      this.cargando.set(false);
    }
  }



  private asignarErrorHttp(err: unknown, respaldo: string): void {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.error?.mensaje;
      this.error.set(typeof msg === 'string' ? msg : respaldo);
    } else {
      this.error.set('No fue posible conectar con el servidor.');
    }
  }

  async iniciarSesion(): Promise<void> {
    this.correoTocado.set(true);
    this.contrasenaTocada.set(true);
    this.error.set(null);

    if (!this.formularioValido()) {
      return;
    }

    this.cargando.set(true);
    try {
      const res = await this.authService.login(this.correo().trim(), this.contrasena());
      if ('requiere2fa' in res && res.requiere2fa) {
        this.desafio2faToken.set(res.desafioToken);
        this.codigo2fa.set('');
        this.codigoRecuperacion2fa.set('');
        this.usarCodigoRecuperacion2fa.set(false);
        if (res.modo2fa === 'configurar') {
          const prep = await this.authService.preparar2faAdmin(res.desafioToken);
          this.qr2faDataUrl.set(prep.qrDataUrl);
          this.secreto2faManual.set(prep.secretoManual);
          this.modo.set('admin_2fa_configurar');
        } else {
          this.modo.set('admin_2fa_verificar');
        }
        return;
      }
      await this.router.navigateByUrl(this.authService.rutaInicioPorRol(res.usuario.rol));
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'No fue posible iniciar sesión.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }



  ngAfterViewInit(): void {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="google-client-id"]');
    const clientId = meta?.content?.trim();
    if (!clientId) return;
    this.googleDisponible.set(true);

    const inicializarGsi = () => {
      const g = (window as unknown as {
        google?: {
          accounts?: {
            id?: {
              initialize: (cfg: { client_id: string; callback: (r: { credential?: string }) => void }) => void;
              renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
            };
          };
        };
      }).google?.accounts?.id;
      if (!g) return;
      g.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res.credential) {
            void this.manejarCredentialGoogle(res.credential);
          }
        },
      });
      this.gsiListo.set(true);
      this.renderizarBotonGoogle(this.temaService.oscuro());
    };

    if ((window as unknown as { google?: unknown }).google) {
      setTimeout(inicializarGsi, 0);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = inicializarGsi;
    document.head.appendChild(script);
  }

  private renderizarBotonGoogle(esOscuro: boolean): void {
    const g = (window as unknown as {
      google?: {
        accounts?: {
          id?: {
            renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
          };
        };
      };
    }).google?.accounts?.id;
    const host = this.googleBtnHost?.nativeElement;
    if (!g || !host) return;
    host.innerHTML = '';
    const ancho = Math.min(Math.max(host.clientWidth || 320, 240), 400);
    g.renderButton(host, {
      theme: esOscuro ? 'filled_black' : 'outline',
      size: 'large',
      shape: 'pill',
      logo_alignment: 'center',
      width: ancho,
      text: 'continue_with',
      locale: 'es',
    });
  }

  async manejarCredentialGoogle(idToken: string, negocio?: string): Promise<void> {
    this.error.set(null);
    this.cargando.set(true);
    try {
      const resp = await this.authService.loginGoogle(idToken, negocio);
      if (resp.requiereRegistro) {
        this.googleTokenPendiente.set(idToken);
        this.googleNombrePendiente.set(resp.perfilGoogle.nombre);
        this.negocioGoogle.set('');
        this.modo.set('google_negocio');
      } else {
        this.googleTokenPendiente.set(null);
        const destino =
          negocio && resp.sesion.usuario.rol === 'MERCHANT'
            ? '/panel?bienvenida=1'
            : this.authService.rutaInicioPorRol(resp.sesion.usuario.rol);
        await this.router.navigateByUrl(destino);
      }
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        const msg = err.error?.error?.mensaje;
        this.error.set(typeof msg === 'string' ? msg : 'No fue posible iniciar sesión con Google.');
      } else {
        this.error.set('No fue posible conectar con el servidor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }



  async completarRegistroGoogle(): Promise<void> {
    const token = this.googleTokenPendiente();
    const negocio = this.negocioGoogle().trim();
    if (!token || negocio.length < 2) return;
    await this.manejarCredentialGoogle(token, negocio);
  }

  async confirmarConfiguracion2fa(): Promise<void> {
    this.error.set(null);
    const codigo = this.codigo2fa().trim();
    if (!/^\d{6}$/.test(codigo)) {
      this.error.set('Ingresa el código de 6 dígitos de tu aplicación autenticadora.');
      return;
    }
    this.cargando.set(true);
    try {
      const res = await this.authService.confirmar2faAdmin(this.desafio2faToken(), codigo);
      this.codigosRecuperacionGenerados.set(res.codigosRecuperacion);
      this.modo.set('admin_2fa_codigos');
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'Código TOTP inválido.');
      } else {
        this.error.set('No fue posible confirmar el segundo factor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async verificar2faLogin(): Promise<void> {
    this.error.set(null);
    this.cargando.set(true);
    try {
      const payload = this.usarCodigoRecuperacion2fa()
        ? { codigoRecuperacion: this.codigoRecuperacion2fa().trim() }
        : { codigoTotp: this.codigo2fa().trim() };
      const sesion = await this.authService.verificar2faAdmin(this.desafio2faToken(), payload);
      await this.router.navigateByUrl(this.authService.rutaInicioPorRol(sesion.usuario.rol));
    } catch (err) {
      if (err instanceof HttpErrorResponse) {
        this.error.set(err.error?.error?.mensaje ?? 'Código de verificación inválido.');
      } else {
        this.error.set('No fue posible verificar el segundo factor.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async continuarTrasCodigos2fa(): Promise<void> {
    await this.router.navigateByUrl('/admin');
  }
}
