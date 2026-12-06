import { test, expect } from '@playwright/test';

test.describe('PlayPal E2E — Balanceador Nginx y Flujos Críticos', () => {
  test('E2E-01: El balanceador Nginx responde en / con cabeceras de trazabilidad de réplica', async ({ page }) => {
    const response = await page.goto('/');
    expect(response).not.toBeNull();
    expect(response.status()).toBe(200);

    const headers = response.headers();
    expect(headers['x-load-balancer']).toBe('playpal-nginx-lb');
    expect(headers['x-playpal-replica']).toBeTruthy();

    await expect(page.getByRole('heading', { name: 'INDEX' })).toBeVisible();
  });

  test('E2E-02: /login permite alternar visualmente entre Sign in y Sign up', async ({ page }) => {
    await page.goto('/login');

    await expect(page.locator('#title')).toHaveText('Sign in');
    await expect(page.locator('#loginActionButton')).toHaveText('LOGIN');

    await page.locator('#loginRegisterChange').click();

    await expect(page.locator('#title')).toHaveText('Sign up');
    await expect(page.locator('#loginActionButton')).toHaveText('REGISTER');
    await expect(page.locator('#loginRegisterChange')).toHaveText('Have an account already? Login');
  });

  test('E2E-03: Nginx sirve correctamente rutas SPA /browse y /my-reservations', async ({ page }) => {
    const browseResp = await page.goto('/browse');
    expect(browseResp.status()).toBe(200);
    await expect(page.getByText('Los Castores').first()).toBeVisible();

    const resResp = await page.goto('/my-reservations');
    expect(resResp.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'My Reservations' })).toBeVisible();
    await expect(page.getByText('Cancha1').first()).toBeVisible();
  });
});
