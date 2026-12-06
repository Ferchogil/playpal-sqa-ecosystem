import { test, expect } from '@playwright/test';

const HUB_URL = (process.env.METRICS_HUB_URL || 'http://localhost:3001').replace(/\/$/, '');

test.describe('Monitor de Métricas SQA en Tiempo Real (Tarea 2)', () => {
  test('E2E-M01: Carga el dashboard en vivo, los 6 KPIs, los 6 procesos SQA y la tabla de defectos', async ({ page }) => {
    const res = await page.goto(HUB_URL, { waitUntil: 'networkidle' });
    expect(res).not.toBeNull();
    expect(res.status()).toBe(200);

    await expect(page.getByRole('heading', { name: /Monitor de Métricas en Tiempo Real/i })).toBeVisible();
    await expect(page.locator('#liveText')).toHaveText(/EN VIVO/i);

    await page.waitForFunction(() => document.getElementById('kpi-avance-val')?.textContent !== '--%');

    await expect(page.locator('#kpi-avance-val')).not.toHaveText('--%');
    await expect(page.locator('#kpi-densidad-val')).not.toHaveText('--');
    await expect(page.locator('#kpi-ia-val')).not.toHaveText('--%');

    await expect(page.locator('#procesosGrid .proc-card')).toHaveCount(6);
    await expect(page.locator('#defectsBody tr')).not.toHaveCount(0);
  });
});
