import { expect, test, type Page } from '@playwright/test';
import type { ResumenMedicion } from '../src/ui/pruebaLienzo/medidorFotogramas';
import type { UltimoFotograma } from '../src/ui/pruebaLienzo/PruebaLienzo';

// Las cifras de fotogramas solo valen en un equipo real con la ventana visible.
// `npm run medir` activa estos umbrales; `npm run e2e` solo comprueba la sincronización.
const COMPROBAR_UMBRALES = process.env['MEDIR_UMBRALES'] === '1';

async function leer(page: Page): Promise<{ resumen: ResumenMedicion; ultimo: UltimoFotograma }> {
  return page.evaluate(() => {
    const medicion = window.__medicionLienzo;
    if (!medicion) throw new Error('La página no expone la medición.');
    return { resumen: medicion.resumen(), ultimo: medicion.ultimoFotograma() };
  });
}

test('prueba del lienzo: 40 nodos, 60 conexiones y 600 partículas', async ({ page }, info) => {
  await page.goto('/?prueba-lienzo');
  await expect(page.locator('.react-flow__node')).toHaveCount(40);
  await expect(page.locator('.react-flow__edge')).toHaveCount(60);
  await page.waitForTimeout(1000);

  // La capa de partículas debe cubrir todo el lienzo.
  const lienzo = await page.locator('.react-flow').boundingBox();
  const capa = await page.locator('canvas.capa-flujo').boundingBox();
  expect(capa?.width).toBe(lienzo?.width);
  expect(capa?.height).toBe(lienzo?.height);

  await page.evaluate(() => window.__medicionLienzo?.reiniciar());

  // Reposo
  await page.waitForTimeout(3000);

  // Arrastre de un nodo central durante unos tres segundos
  const nodo = page.locator('[data-id="n3-2"]');
  const caja = await nodo.boundingBox();
  if (!caja) throw new Error('No se encuentra el nodo que se arrastra.');
  const cx = caja.x + caja.width / 2;
  const cy = caja.y + caja.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 180; i += 1) {
    const angulo = (i / 180) * Math.PI * 4;
    await page.mouse.move(cx + Math.cos(angulo) * 120, cy + Math.sin(angulo) * 80);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();

  // Zoom rápido y desplazamiento sobre una zona vacía del lienzo
  const panel = page.locator('.react-flow__pane');
  const zona = await panel.boundingBox();
  if (!zona) throw new Error('No se encuentra el lienzo.');
  await page.mouse.move(zona.x + zona.width - 40, zona.y + zona.height - 40);
  for (let i = 0; i < 120; i += 1) {
    await page.mouse.wheel(0, i % 20 < 10 ? -120 : 120);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);

  const { resumen, ultimo } = await leer(page);
  await info.attach('medicion.json', {
    body: JSON.stringify({ resumen, ultimo }, null, 2),
    contentType: 'application/json',
  });
  console.log(JSON.stringify({ resumen, ultimo }, null, 2));

  expect(ultimo.particulasDibujadas).toBe(600);
  // Un nodo central tiene como mucho cuatro cables en esta cuadrícula.
  expect(ultimo.maxCablesRecalculadosAlArrastrar).toBeGreaterThan(0);
  expect(ultimo.maxCablesRecalculadosAlArrastrar).toBeLessThanOrEqual(4);
  for (const fase of ['reposo', 'arrastre', 'zoom'] as const) {
    expect(resumen[fase].fotogramas, `fotogramas en ${fase}`).toBeGreaterThan(0);
    expect(resumen[fase].desfasados, `desfases en ${fase}`).toBe(0);
  }

  if (COMPROBAR_UMBRALES) {
    expect(resumen.reposo.media ?? 0, 'media en reposo').toBeGreaterThanOrEqual(58);
    expect(resumen.arrastre.minimo ?? 0, 'peor segundo al arrastrar').toBeGreaterThanOrEqual(30);
    expect(resumen.zoom.minimo ?? 0, 'peor segundo con zoom').toBeGreaterThanOrEqual(30);
  }
});
