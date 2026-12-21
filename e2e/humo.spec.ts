import { test, expect } from '@playwright/test';

test('la pantalla de juego carga sin errores', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.goto('/');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/humo/inicio.png' });
  console.log('ERRORES', JSON.stringify(errores));
  expect(errores).toEqual([]);
});
