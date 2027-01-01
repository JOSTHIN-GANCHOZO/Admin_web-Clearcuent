import { expect, test } from '@playwright/test';

test.describe('E2E Auth Web y 2FA ADMIN', () => {
  test('MERCHANT inicia sesión por formulario y accede al panel comercial', async ({ page }) => {
    let autenticado = false;

    await page.route('**/api/v1/web/auth/sesion', async (route) => {
      if (!autenticado) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: { codigo: 'no_autenticado', mensaje: 'Sin sesión' } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          usuario: {
            id: 'u-merc-1',
            nombre: 'Ana Comercio',
            negocio: 'Tienda Ana',
            correo: 'ana@example.test',
            rol: 'MERCHANT',
            zonaHoraria: 'America/Guayaquil',
          },
          tokenCsrf: 'csrf-merc-1',
          expiraEn: '2027-01-02T00:00:00.000Z',
        }),
      });
    });

    await page.route('**/api/v1/web/auth/csrf', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ tokenCsrf: 'csrf-login-1' }),
      });
    });

    await page.route('**/api/v1/web/auth/login', async (route) => {
      autenticado = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          usuario: {
            id: 'u-merc-1',
            nombre: 'Ana Comercio',
            negocio: 'Tienda Ana',
            correo: 'ana@example.test',
            rol: 'MERCHANT',
            zonaHoraria: 'America/Guayaquil',
          },
          tokenCsrf: 'csrf-merc-1',
          expiraEn: '2027-01-02T00:00:00.000Z',
        }),
      });
    });

    await page.route('**/api/v1/control/estado', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          estado: 'web_activo',
          titular: 'web',
          version: 3,
          dispositivo_id: null,
          sesion_web_id: 'sid-1',
          es_esta_sesion_web: true,
          solicitud_id: null,
          punto_corte_cursor: null,
          motivo_bloqueo: null,
          requiere_conciliacion: false,
          movil_compatible: true,
          ultima_sync_completa_en: '2027-01-01T10:00:00.000Z',
          actualizado_en: '2027-01-01T10:00:00.000Z',
        }),
      });
    });

    await page.route('**/api/v1/web/comercio/resumen', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalVentasMes: 15000,
          totalCobradoMes: 12000,
          totalEgresosMes: 3000,
          saldoPorCobrar: 3000,
          creditosActivos: 2,
          clientesRegistrados: 5,
          proximasCuotas: [],
        }),
      });
    });

    await page.goto('/login');
    const correoInput = page.getByLabel('Correo electrónico');
    await correoInput.click();
    await correoInput.fill('ana@example.test');
    const passInput = page.getByRole('textbox', { name: 'Contraseña' });
    await passInput.click();
    await passInput.fill('ClaveSegura123!');
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

    await expect(page).toHaveURL(/\/panel$/);
    await expect(page.getByText('Tienda Ana').first()).toBeVisible();
  });

  test('ADMIN exige verificación 2FA TOTP antes de acceder al panel administrativo', async ({
    page,
  }) => {
    let sesionAdminLista = false;

    await page.route('**/api/v1/web/auth/sesion', async (route) => {
      if (!sesionAdminLista) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: { codigo: 'no_autenticado', mensaje: 'Sin sesión' } }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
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
        }),
      });
    });

    await page.route('**/api/v1/web/auth/csrf', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ tokenCsrf: 'csrf-login-admin' }),
      });
    });

    await page.route('**/api/v1/web/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          requiere2fa: true,
          modo2fa: 'verificar',
          desafioToken: 'des-admin-1',
          expiraEn: '2027-01-01T12:05:00.000Z',
        }),
      });
    });

    await page.route('**/api/v1/web/auth/admin/2fa/verificar', async (route) => {
      const cuerpo = route.request().postDataJSON() as { codigoTotp?: string };
      if (cuerpo.codigoTotp !== '123456') {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { codigo: 'totp_invalido', mensaje: 'Código TOTP incorrecto.' },
          }),
        });
        return;
      }
      sesionAdminLista = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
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
        }),
      });
    });

    await page.route('**/api/v1/admin/resumen', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalCuentas: 42,
          registrosUltimos30Dias: 10,
          registrosUltimos7Dias: 3,
        }),
      });
    });

    await page.route('**/api/v1/admin/estadisticas/registros**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ diarios: [], semanales: [], mensuales: [] }),
      });
    });

    await page.route('**/api/v1/admin/cuentas**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cuentas: [],
          paginacion: { pagina: 1, limite: 20, totalRegistros: 0, totalPaginas: 0 },
        }),
      });
    });

    await page.route('**/api/v1/admin/piloto**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cuentasActivasHoy: 12,
          cuentasActivas7Dias: 28,
          sincronizacionesExitosasHoy: 95,
          sincronizacionesFallidasHoy: 1,
        }),
      });
    });

    await page.goto('/login');
    const correoAdmin = page.getByLabel('Correo electrónico');
    await correoAdmin.click();
    await correoAdmin.fill('admin@example.test');
    const passAdmin = page.getByRole('textbox', { name: 'Contraseña' });
    await passAdmin.click();
    await passAdmin.fill('AdminSegura123!');
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

    await expect(page.locator('#totp-verify')).toBeVisible();
    await page.locator('#totp-verify').fill('000000');
    await page.getByRole('button', { name: 'Verificar y acceder' }).click();
    await expect(page.getByText('Código TOTP incorrecto.')).toBeVisible();

    await page.locator('#totp-verify').fill('123456');
    await page.getByRole('button', { name: 'Verificar y acceder' }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('link', { name: 'Auditoría' })).toBeVisible();
  });
});
