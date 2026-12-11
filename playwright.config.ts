import { defineConfig, devices } from '@playwright/test';

const PORT = 18790;
// Relógio fixo (sexta, 11/12/2026, 14:20 em São Paulo) e dublês locais: nada sai da máquina.
const VARS = [
  `APP_URL:http://127.0.0.1:${PORT}`,
  'AI_STUB:1',
  'REGISTER_LIMIT_PER_HOUR:1000',
  'NOW_ISO:2026-12-11T14:20:00-03:00',
  'SMTP_HOST:127.0.0.1',
  'SMTP_PORT:28792',
  'SMTP_TLS:none',
  'SMTP_USER:e2e',
  'SMTP_PASS:e2e',
  'MAIL_FROM:dial@exemplo.test',
]
  .map((v) => `--var ${v}`)
  .join(' ');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'node e2e/stub-server.mjs', url: 'http://127.0.0.1:28793/_health', reuseExistingServer: false },
    {
      command: `npm run e2e:prepare && npx wrangler dev --local --port ${PORT} --persist-to .wrangler/e2e ${VARS}`,
      url: `http://127.0.0.1:${PORT}/login.html`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
