import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { RolUsuario, SesionWeb } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sesionSignal = signal<SesionWeb | null>(null);
  private readonly sesionVerificadaSignal = signal(false);
  private csrfEnMemoria: string | null = null;
  private verificacionEnCurso: Promise<SesionWeb | null> | null = null;

  readonly sesion = this.sesionSignal.asReadonly();
  readonly estaAutenticado = computed(() => this.sesionSignal() !== null);
  readonly rol = computed<RolUsuario | null>(() => this.sesionSignal()?.usuario.rol ?? null);

  obtenerCsrfToken(): string | null {
    return this.csrfEnMemoria;
  }

  limpiarSesionLocal(): void {
    this.csrfEnMemoria = null;
    this.sesionSignal.set(null);
    this.sesionVerificadaSignal.set(true);
  }

  actualizarDatosUsuarioLocal(nombre: string, negocio: string): void {
    this.sesionSignal.update((actual) =>
      actual
        ? {
            ...actual,
            usuario: {
              ...actual.usuario,
              nombre,
              negocio,
            },
          }
        : null,
    );
  }

  rutaInicioPorRol(rol: RolUsuario): string {
    return rol === 'ADMIN' ? '/admin' : '/panel';
  }

  async asegurarSesionVerificada(): Promise<SesionWeb | null> {
    if (this.sesionVerificadaSignal()) {
      return this.sesionSignal();
    }
    if (this.verificacionEnCurso) {
      return this.verificacionEnCurso;
    }

    this.verificacionEnCurso = firstValueFrom(
      this.http.get<SesionWeb>('/api/v1/web/auth/sesion', { withCredentials: true }),
    )
      .then((sesion) => {
        this.csrfEnMemoria = sesion.tokenCsrf;
        this.sesionSignal.set(sesion);
        this.sesionVerificadaSignal.set(true);
        return sesion;
      })
      .catch(() => {
        this.limpiarSesionLocal();
        return null;
      })
      .finally(() => {
        this.verificacionEnCurso = null;
      });

    return this.verificacionEnCurso;
  }

  async login(
    correo: string,
    contrasena: string,
  ): Promise<
    | ({ requiere2fa?: false } & SesionWeb)
    | { requiere2fa: true; modo2fa: 'configurar' | 'verificar'; desafioToken: string; expiraEn: string }
  > {
    const csrfResp = await firstValueFrom(
      this.http.get<{ tokenCsrf: string }>('/api/v1/web/auth/csrf', { withCredentials: true }),
    );
    this.csrfEnMemoria = csrfResp.tokenCsrf;

    const resp = await firstValueFrom(
      this.http.post<
        | SesionWeb
        | { requiere2fa: true; modo2fa: 'configurar' | 'verificar'; desafioToken: string; expiraEn: string }
      >(
        '/api/v1/web/auth/login',
        { correo, contrasena },
        { withCredentials: true },
      ),
    );
    if ('requiere2fa' in resp && resp.requiere2fa) {
      return resp;
    }
    const sesion = resp as SesionWeb;
    this.csrfEnMemoria = sesion.tokenCsrf;
    this.sesionSignal.set(sesion);
    this.sesionVerificadaSignal.set(true);
    return sesion;
  }

  async preparar2faAdmin(desafioToken: string): Promise<{
    otpauthUri: string;
    qrDataUrl: string;
    secretoManual: string;
  }> {
    return firstValueFrom(
      this.http.post<{ otpauthUri: string; qrDataUrl: string; secretoManual: string }>(
        '/api/v1/web/auth/admin/2fa/preparar',
        { desafioToken },
        { withCredentials: true },
      ),
    );
  }

  async confirmar2faAdmin(
    desafioToken: string,
    codigoTotp: string,
  ): Promise<SesionWeb & { codigosRecuperacion: string[] }> {
    const resp = await firstValueFrom(
      this.http.post<SesionWeb & { codigosRecuperacion: string[] }>(
        '/api/v1/web/auth/admin/2fa/confirmar',
        { desafioToken, codigoTotp },
        { withCredentials: true },
      ),
    );
    this.csrfEnMemoria = resp.tokenCsrf;
    this.sesionSignal.set({
      usuario: resp.usuario,
      tokenCsrf: resp.tokenCsrf,
      expiraEn: resp.expiraEn,
    });
    this.sesionVerificadaSignal.set(true);
    return resp;
  }

  async verificar2faAdmin(
    desafioToken: string,
    entrada: { codigoTotp?: string; codigoRecuperacion?: string },
  ): Promise<SesionWeb> {
    const resp = await firstValueFrom(
      this.http.post<SesionWeb>(
        '/api/v1/web/auth/admin/2fa/verificar',
        { desafioToken, ...entrada },
        { withCredentials: true },
      ),
    );
    this.csrfEnMemoria = resp.tokenCsrf;
    this.sesionSignal.set(resp);
    this.sesionVerificadaSignal.set(true);
    return resp;
  }

  async loginGoogle(
    idToken: string,
    negocio?: string,
  ): Promise<
    | { requiereRegistro: true; perfilGoogle: { nombre: string; correo: string } }
    | { requiereRegistro: false; sesion: SesionWeb }
  > {
    const csrfResp = await firstValueFrom(
      this.http.get<{ tokenCsrf: string }>('/api/v1/web/auth/csrf', { withCredentials: true }),
    );
    this.csrfEnMemoria = csrfResp.tokenCsrf;

    const resp = await firstValueFrom(
      this.http.post<
        | { requiereRegistro: true; perfilGoogle: { nombre: string; correo: string } }
        | ({ requiereRegistro: false } & SesionWeb)
      >(
        '/api/v1/web/auth/google',
        { idToken, ...(negocio ? { negocio } : {}) },
        { withCredentials: true },
      ),
    );

    if (resp.requiereRegistro) {
      return resp;
    }

    const sesion: SesionWeb = {
      usuario: resp.usuario,
      tokenCsrf: resp.tokenCsrf,
      expiraEn: resp.expiraEn,
    };
    this.csrfEnMemoria = sesion.tokenCsrf;
    this.sesionSignal.set(sesion);
    this.sesionVerificadaSignal.set(true);
    return { requiereRegistro: false, sesion };
  }

  async registrarWeb(payload: {
    nombre: string;
    negocio: string;
    correo: string;
    comprobanteVerificacion: string;
    contrasena: string;
    confirmarContrasena: string;
    aceptaPolitica: true;
    aceptaTerminos: true;
    declaraMayoriaEdad: true;
  }): Promise<SesionWeb> {
    const csrfResp = await firstValueFrom(
      this.http.get<{ tokenCsrf: string }>('/api/v1/web/auth/csrf', { withCredentials: true }),
    );
    this.csrfEnMemoria = csrfResp.tokenCsrf;

    const sesion = await firstValueFrom(
      this.http.post<SesionWeb>('/api/v1/web/auth/registro', payload, {
        withCredentials: true,
      }),
    );
    this.csrfEnMemoria = sesion.tokenCsrf;
    this.sesionSignal.set(sesion);
    this.sesionVerificadaSignal.set(true);
    return sesion;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post('/api/v1/web/auth/logout', {}, { withCredentials: true }),
      );
    } catch {
      // Si la sesión ya venció o fue revocada, igual limpiamos el estado local.
    } finally {
      this.limpiarSesionLocal();
      await this.router.navigateByUrl('/login');
    }
  }
}
