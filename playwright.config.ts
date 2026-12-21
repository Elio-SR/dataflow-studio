import { defineConfig } from '@playwright/test';

// Usa el Chrome instalado en el equipo para no descargar navegadores y
// medir con la aceleración gráfica real.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
});
