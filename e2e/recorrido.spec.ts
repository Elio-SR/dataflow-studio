import { expect, test, type Page } from '@playwright/test';

// Recorrido de Perecederos solo con teclado: el foco se mueve al control y se actúa con Enter, Espacio o escribiendo.

async function pulsar(page: Page, nombre: string) {
  const b = page.getByRole('button', { name: nombre, exact: true });
  await b.focus();
  await page.keyboard.press('Enter');
}

async function escribir(page: Page, etiqueta: string | RegExp, valor: string) {
  const c = page.getByLabel(etiqueta);
  await c.focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(valor);
}

async function elegir(page: Page, etiqueta: string | RegExp, opcion: string) {
  const s = page.getByLabel(etiqueta);
  await s.focus();
  await s.selectOption({ label: opcion });
}

async function marcar(page: Page, etiqueta: string) {
  const c = page.getByRole('checkbox', { name: etiqueta, exact: true });
  await c.focus();
  if (!(await c.isChecked())) await page.keyboard.press('Space');
}

async function seleccionarEnTabla(page: Page, nombre: string) {
  await page.getByRole('table').getByRole('button', { name: nombre, exact: true }).focus();
  await page.keyboard.press('Enter');
}

async function conectar(page: Page, de: string, a: string) {
  await seleccionarEnTabla(page, de);
  const s = page.getByLabel('Conectar con');
  await s.focus();
  const opciones = await s.locator('option').allTextContents();
  const etiqueta = opciones.find((o) => o === a || o.startsWith(`${a} (`));
  expect(etiqueta, `${de} → ${a}: ${opciones.join(' | ')}`).toBeDefined();
  await s.selectOption({ label: etiqueta! });
  await pulsar(page, 'Confirmar conexión');
}

async function agregarComponente(page: Page, nombre: string) {
  await page.getByRole('navigation', { name: 'Bandeja de componentes' }).getByRole('button', { name: nombre, exact: true }).focus();
  await page.keyboard.press('Enter');
}

async function ejecutarYLeerNota(page: Page) {
  await pulsar(page, '▶ Run');
  await pulsar(page, 'Ver resultado al instante');
  const nota = page.locator('#titulo-resultado + p');
  await expect(nota).toBeVisible();
  return Number((await nota.innerText()).split(' ')[0]!.replace('.', '').replace(',', '.'));
}

async function construirReferencia(page: Page) {
  await page.goto('/');
  await marcar(page, 'Vista de tabla');

  await agregarComponente(page, 'Conector batch');
  await escribir(page, /^Unidades/, '2');
  await agregarComponente(page, 'Llamada directa a API');
  await marcar(page, 'Reintentar si falla la conexión');
  await agregarComponente(page, 'Calidad y limpieza');
  await escribir(page, /^Unidades/, '2');
  await elegir(page, 'Operación', 'Limpiar (descarta el 2 %)');
  await agregarComponente(page, 'Spark batch');
  await escribir(page, /^Unidades/, '2');
  await elegir(page, 'Operación', 'Agregar (sale el 10 %)');
  await agregarComponente(page, 'Data Warehouse');
  await escribir(page, /^Unidades/, '2');
  await escribir(page, 'Retención (días)', '730');
  await elegir(page, 'Compresión', 'Por columnas (×4)');
  await marcar(page, 'Retención limitada');
  await agregarComponente(page, 'Panel de BI');
  await escribir(page, /^Unidades/, '2');
  await agregarComponente(page, 'Entrenamiento de ML');
  await agregarComponente(page, 'Inferencia de ML');
  await agregarComponente(page, 'Informe periódico');

  await conectar(page, 'Ventas de caja', 'Conector batch');
  await conectar(page, 'Inventario y caducidades', 'Conector batch');
  await conectar(page, 'Previsión meteorológica (API externa)', 'Llamada directa a API');
  await conectar(page, 'Conector batch', 'Calidad y limpieza');
  await conectar(page, 'Llamada directa a API', 'Calidad y limpieza');
  await conectar(page, 'Calidad y limpieza', 'Spark batch');
  await conectar(page, 'Spark batch', 'Data Warehouse');
  await conectar(page, 'Data Warehouse', 'Panel de BI');
  await conectar(page, 'Data Warehouse', 'Inferencia de ML');
  await conectar(page, 'Data Warehouse', 'Entrenamiento de ML');
  await conectar(page, 'Inferencia de ML', 'Informe periódico');
  await conectar(page, 'Entrenamiento de ML', 'Inferencia de ML');

  await page.getByRole('tab', { name: 'Encargo' }).focus();
  await page.keyboard.press('Enter');
  await elegir(page, /^Lo entrega: Panel diario/, 'Panel de BI');
  await elegir(page, /^Lo entrega: Informe de previsión/, 'Informe periódico');
  await marcar(page, 'Mi diseño incluye: Diccionario de datos');
  await marcar(page, 'Mi diseño incluye: KPI de kilos desperdiciados');
}

async function construirStreaming(page: Page) {
  await page.goto('/');
  await marcar(page, 'Vista de tabla');

  await agregarComponente(page, 'Broker (Kafka)');
  await agregarComponente(page, 'Conector batch');
  await escribir(page, /^Unidades/, '2');
  await agregarComponente(page, 'Llamada directa a API');
  await marcar(page, 'Reintentar si falla la conexión');
  await agregarComponente(page, 'Calidad y limpieza');
  await escribir(page, /^Unidades/, '2');
  await agregarComponente(page, 'Spark microbatch');
  await escribir(page, /^Unidades/, '2');
  await elegir(page, 'Ventana de acumulación', '1 min');
  await elegir(page, 'Operación', 'Agregar (sale el 10 %)');
  await agregarComponente(page, 'Data Warehouse');
  await escribir(page, /^Unidades/, '2');
  await escribir(page, 'Retención (días)', '730');
  await marcar(page, 'Retención limitada');
  await agregarComponente(page, 'Panel de BI');
  await escribir(page, /^Unidades/, '2');
  await agregarComponente(page, 'Entrenamiento de ML');
  await agregarComponente(page, 'Inferencia de ML');
  await agregarComponente(page, 'Informe periódico');

  await conectar(page, 'Ventas de caja', 'Broker (Kafka)');
  await conectar(page, 'Inventario y caducidades', 'Conector batch');
  await conectar(page, 'Previsión meteorológica (API externa)', 'Llamada directa a API');
  await conectar(page, 'Broker (Kafka)', 'Calidad y limpieza');
  await conectar(page, 'Conector batch', 'Calidad y limpieza');
  await conectar(page, 'Llamada directa a API', 'Calidad y limpieza');
  await conectar(page, 'Calidad y limpieza', 'Spark microbatch');
  await conectar(page, 'Spark microbatch', 'Data Warehouse');
  await conectar(page, 'Data Warehouse', 'Panel de BI');
  await conectar(page, 'Data Warehouse', 'Inferencia de ML');
  await conectar(page, 'Data Warehouse', 'Entrenamiento de ML');
  await conectar(page, 'Inferencia de ML', 'Informe periódico');
  await conectar(page, 'Entrenamiento de ML', 'Inferencia de ML');

  await page.getByRole('tab', { name: 'Encargo' }).focus();
  await page.keyboard.press('Enter');
  await elegir(page, /^Lo entrega: Panel diario/, 'Panel de BI');
  await elegir(page, /^Lo entrega: Informe de previsión/, 'Informe periódico');
  await marcar(page, 'Mi diseño incluye: Diccionario de datos');
  await marcar(page, 'Mi diseño incluye: KPI de kilos desperdiciados');
}

test('la solución de referencia, hecha solo con teclado, saca 90 o más', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await construirReferencia(page);
  const nota = await ejecutarYLeerNota(page);
  await page.screenshot({ path: 'test-results/recorrido-referencia.png' });
  expect(nota).toBeGreaterThanOrEqual(90);
  expect(errores).toEqual([]);
});

test('el diseño con streaming aprueba sin tercera estrella y el coste encabeza el informe', async ({ page }) => {
  await construirStreaming(page);
  const nota = await ejecutarYLeerNota(page);
  await page.screenshot({ path: 'test-results/recorrido-streaming.png' });
  expect(nota).toBeGreaterThanOrEqual(60);
  await expect(page.locator('p').filter({ hasText: 'de 3 estrellas' })).toContainText(/[12] de 3 estrellas · Aprobado/);
  await expect(page.getByRole('listitem').filter({ hasText: 'presupuesto' }).first()).toBeVisible();
});

test('una conexión no válida no se puede confirmar y explica el motivo', async ({ page }) => {
  await page.goto('/');
  await marcar(page, 'Vista de tabla');
  await agregarComponente(page, 'Panel de BI');
  await agregarComponente(page, 'Conector batch');
  await seleccionarEnTabla(page, 'Ventas de caja');
  const s = page.getByLabel('Conectar con');
  await s.focus();
  await s.selectOption({ label: 'Panel de BI (no válida)' });
  await expect(page.getByRole('button', { name: 'Confirmar conexión' })).toBeDisabled();
  const motivo = page.locator('p.text-red-800');
  await expect(motivo).toBeVisible();
  console.log('MOTIVO', await motivo.innerText());
  await page.screenshot({ path: 'test-results/recorrido-no-valida.png' });

  // Arrastrar sobre un destino no válido tampoco crea la conexión y avisa del motivo.
  await page.getByRole('checkbox', { name: 'Vista de tabla', exact: true }).focus();
  await page.keyboard.press('Space');
  const origen = page.locator('[data-id="ventas"] .react-flow__handle.source');
  const destino = page.locator('.react-flow__node').filter({ hasText: 'Panel de BI' }).locator('.react-flow__handle.target');
  await origen.dragTo(destino);
  await expect(page.locator('.react-flow__edge')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText(/Panel de BI|consumo/);
  console.log('AVISO', await page.getByRole('status').innerText());
});

async function unaConexion(page: Page) {
  await page.goto('/');
  await marcar(page, 'Vista de tabla');
  await agregarComponente(page, 'Conector batch');
  await conectar(page, 'Ventas de caja', 'Conector batch');
  await conectar(page, 'Inventario y caducidades', 'Conector batch');
  await page.getByRole('checkbox', { name: 'Vista de tabla', exact: true }).uncheck();
  await expect(page.locator('.react-flow__edge')).toHaveCount(2);
}

test('una conexión se quita con el ratón: se pulsa el cable y luego «Quitar»', async ({ page }) => {
  await unaConexion(page);
  await page.locator('.react-flow__edge').first().locator('path.react-flow__edge-interaction').click({ force: true });
  await page.getByRole('button', { name: /^Quitar la conexión de/ }).click();
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  // También con la tecla Supr tras seleccionar el cable.
  await page.locator('.react-flow__edge').first().locator('path.react-flow__edge-interaction').click({ force: true });
  await page.keyboard.press('Delete');
  await expect(page.locator('.react-flow__edge')).toHaveCount(0);
});

test('una conexión se quita con el teclado: foco en el cable, Intro y Supr', async ({ page }) => {
  await unaConexion(page);
  const cable = page.getByRole('group', { name: /^Conexión de Ventas de caja a Conector batch/ }).or(page.getByLabel(/^Conexión de Ventas de caja a Conector batch/));
  await cable.first().focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Delete');
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  await expect(page.getByLabel(/^Conexión de Inventario/)).toHaveCount(1);
});
