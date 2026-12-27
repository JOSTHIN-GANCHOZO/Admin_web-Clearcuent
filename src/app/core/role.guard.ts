import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';
import { RolUsuario } from './models';

export const invitadoGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const sesion = await authService.asegurarSesionVerificada();
  if (sesion) {
    return router.parseUrl(authService.rutaInicioPorRol(sesion.usuario.rol));
  }
  return true;
};

export const autenticadoGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const sesion = await authService.asegurarSesionVerificada();
  if (!sesion) {
    return router.parseUrl('/login');
  }
  return true;
};

export const rolGuard =
  (rolEsperado: RolUsuario): CanActivateFn =>
  async () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const sesion = await authService.asegurarSesionVerificada();
    if (!sesion) {
      return router.parseUrl('/login');
    }
    if (sesion.usuario.rol !== rolEsperado) {
      return router.parseUrl(authService.rutaInicioPorRol(sesion.usuario.rol));
    }
    return true;
  };

export const inicioPorDefectoGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const sesion = await authService.asegurarSesionVerificada();
  if (!sesion) {
    return router.parseUrl('/inicio');
  }
  return router.parseUrl(authService.rutaInicioPorRol(sesion.usuario.rol));
};
