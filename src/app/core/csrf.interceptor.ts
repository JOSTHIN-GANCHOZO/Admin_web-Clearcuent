import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from './auth.service';

const METODOS_MUTABLES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!req.url.startsWith('/api/')) {
    return next(req);
  }

  const csrfToken = authService.obtenerCsrfToken();
  const esMutable = METODOS_MUTABLES.has(req.method.toUpperCase());

  const reqClonada = req.clone({
    withCredentials: true,
    ...(esMutable && csrfToken ? { setHeaders: { 'X-CSRF-Token': csrfToken } } : {}),
  });

  return next(reqClonada).pipe(
    catchError((error: unknown) => {
      const codigoError = (error instanceof HttpErrorResponse ? error.error?.error?.codigo : undefined) as
        | string
        | undefined;
      const esClaveActualInvalida =
        req.url.includes('/api/v1/web/auth/contrasena') && codigoError === 'credenciales_invalidas';

      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !esClaveActualInvalida &&
        !req.url.includes('/api/v1/web/auth/login') &&
        !req.url.includes('/api/v1/web/auth/sesion')
      ) {
        authService.limpiarSesionLocal();
        void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    }),
  );
};
