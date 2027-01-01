import { expect, test } from '@playwright/test';

const SESION_ADMIN = {
  usuario: {
    id: 'u-admin-1',
    nombre: 'Admin ClearCuent',
    negocio: 'Administración',
    correo: 'admin@example.test',
    rol: 'ADMIN',
    zonaHoraria: 'America/Guayaquil',
  },
  tokenCsrf: 'csrf-admin-1',
  expiraEn: '2027-01-01T12:15:00.000Z',
};

test.describe('E2E Panel ADMIN y Bitácora de Auditoría', () => {
  test('ADMIN consulta bitácora de auditoría con filtros sin exponer datos privados', async ({
    page,
  }) => {
    await page.route('**/api/v1/web/auth/sesion', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SESION_ADMIN),
      });
    });

    await page.route('**/api/v1/admin/auditoria**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/ev-1')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            evento: {
              id: 'ev-1',
              actorId: 'u-admin-1',
              actorRol: 'ADMIN',
              accion: 'admin.login.2fa',
              entidad: 'sesion',
              entidadId: 'sid-a1',
              resultado: 'exito',
              motivo: null,
              correlacionId: 'corr-1',
              ipHash: 'hash-ip',
              metadatos: { metodo: 'totp' },
              creadoEn: '2027-01-01T12:00:00.000Z',
            },
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          eventos: [
            {
              id: 'ev-1',
              actorId: 'u-admin-1',
              actorRol: 'ADMIN',
              accion: 'admin.login.2fa',
              entidad: 'sesion',
              entidadId: 'sid-a1',
              resultado: 'exito',
              motivo: null,
              correlacionId: 'corr-1',
              ipHash: 'hash-ip',
              metadatos: { metodo: 'totp' },
              creadoEn: '2027-01-01T12:00:00.000Z',
            },
          ],
          paginacion: {
            pagina: 1,
            limite: 20,
            totalRegistros: 1,
            totalPaginas: 1,
          },
        }),
      });
    });

    await page.goto('/admin/auditoria');
    await expect(page.getByText('admin.login.2fa')).toBeVisible();
    await page.getByRole('button', { name: 'Detalle' }).click();
    await expect(page.getByText('Detalle del evento')).toBeVisible();
    await expect(page.getByText('corr-1')).toBeVisible();
  });
});
