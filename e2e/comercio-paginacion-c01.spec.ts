import { expect, test } from '@playwright/test';

const SESION_MERCHANT = {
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
};

test.describe('E2E Paginación comercial, ventas anuladas y bloqueo C-01', () => {
  test('Ventas navega páginas 1 -> 2 y oculta comprobante en ventas anuladas', async ({ page }) => {
    await page.route('**/api/v1/web/auth/sesion', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SESION_MERCHANT),
      });
    });

    await page.route('**/api/v1/control/estado', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          estado: 'web_activo',
          titular: 'web',
          version: 4,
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

    await page.route('**/api/v1/web/comercio/ventas?*', async (route) => {
      const url = new URL(route.request().url());
      const pagina = Number(url.searchParams.get('pagina') ?? '1');
      if (pagina === 1) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ventas: [
              {
                id: 'v-1',
                clienteId: 'c-1',
                clienteNombre: 'Isaac Ganchozo',
                modalidad: 'credito',
                total: 2000,
                saldo: 1000,
                estado: 'abonada',
                codigoComprobante: '000001',
                fecha: '2027-01-01',
                creadoEn: '2027-01-01T10:00:00.000Z',
              },
            ],
            paginacion: { pagina: 1, limite: 50, totalRegistros: 75, totalPaginas: 2 },
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ventas: [
            {
              id: 'v-2',
              clienteId: 'c-2',
              clienteNombre: 'María López',
              modalidad: 'contado',
              total: 1500,
              saldo: 0,
              estado: 'anulada',
              codigoComprobante: '000051',
              fecha: '2027-01-01',
              creadoEn: '2027-01-01T11:00:00.000Z',
            },
          ],
          paginacion: { pagina: 2, limite: 50, totalRegistros: 75, totalPaginas: 2 },
        }),
      });
    });

    await page.route('**/api/v1/web/comercio/ventas/v-2', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          venta: {
            id: 'v-2',
            clienteId: 'c-2',
            clienteNombre: 'María López',
            modalidad: 'contado',
            total: 1500,
            saldo: 0,
            estado: 'anulada',
            codigoComprobante: '000051',
            fecha: '2027-01-01',
            creadoEn: '2027-01-01T11:00:00.000Z',
            motivoAnulacion: 'Error de digitación',
            detalles: [],
            cuotas: [],
            abonos: [
              {
                id: 'a-2',
                tipo: 'contado',
                monto: 1500,
                metodo: 'efectivo',
                fecha: '2027-01-01',
                estado: 'vigente',
                comprobanteImagenUrl: null,
              },
            ],
          },
        }),
      });
    });

    await page.goto('/ventas');
    await expect(page.getByText('Isaac Ganchozo')).toBeVisible();

    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByText('María López')).toBeVisible();

    await page.getByRole('button', { name: 'Ver detalle' }).click();
    await expect(page.getByText('Venta al contado · 000051')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver comprobante' })).toHaveCount(0);
  });

  test('Clientes bloquea escrituras y WhatsApp definitivo cuando el celular tiene el control C-01', async ({
    page,
  }) => {
    await page.route('**/api/v1/web/auth/sesion', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SESION_MERCHANT),
      });
    });

    await page.route('**/api/v1/control/estado', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          estado: 'movil_activo',
          titular: 'movil',
          version: 5,
          dispositivo_id: 'dev-1',
          sesion_web_id: null,
          es_esta_sesion_web: false,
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

    await page.route('**/api/v1/web/comercio/clientes?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          clientes: [
            {
              id: 'c-1',
              nombre: 'Carlos Mora',
              telefono: '0991234567',
              saldoPendiente: 4500,
              creditosActivos: 1,
              estadoPago: 'pendiente',
            },
          ],
          paginacion: { pagina: 1, limite: 50, totalRegistros: 1, totalPaginas: 1 },
        }),
      });
    });

    await page.route('**/api/v1/web/comercio/cuentas-cobro', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ cuentas: [] }),
      });
    });

    await page.goto('/clientes');
    await expect(page.getByText('Carlos Mora')).toBeVisible();
    await expect(page.getByText(/Operando desde el celular/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Estado WhatsApp' })).toBeDisabled();
  });
});
