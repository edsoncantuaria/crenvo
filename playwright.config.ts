import { defineConfig, devices } from '@playwright/test';
import { EM_PORTUGUES } from './e2e/idioma.mjs';
import { serverVars } from './e2e/server-vars.mjs';

const PORT = 47611;
// Relógio fixo e dublês locais: nada sai da máquina.
const VARS = serverVars(`http://127.0.0.1:${PORT}`)
  .map((v) => `--var ${v}`)
  .join(' ');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: 'pt-BR', storageState: EM_PORTUGUES, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'node e2e/stub-server.mjs', url: 'http://127.0.0.1:47613/_health', reuseExistingServer: false },
    {
      command: `npm run e2e:prepare && npx wrangler dev --local --port ${PORT} --persist-to .wrangler/e2e ${VARS}`,
      url: `http://127.0.0.1:${PORT}/login.html`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
