// Variáveis do Worker local nos testes e nas capturas: relógio fixo e provedores apontando para os dublês.
const STUB = 'http://127.0.0.1:47613';

/** Sexta, 11/12/2026, 14:20 em São Paulo. */
export const NOW_ISO = '2026-12-11T14:20:00-03:00';

export const serverVars = (base) => [
  `APP_URL:${base}`,
  `NOW_ISO:${NOW_ISO}`,
  'REGISTER_LIMIT_PER_HOUR:1000',
  'CHANNEL_PROVIDER:meta',
  'CHANNEL_SECRET:segredo-dos-testes-e2e-com-32-caracteres',
  `META_GRAPH_URL:${STUB}/graph`,
  `OPENROUTER_URL:${STUB}/ai`,
  'OPENROUTER_API_KEY:chave-de-teste',
  'SMTP_HOST:127.0.0.1',
  'SMTP_PORT:47612',
  'SMTP_TLS:none',
  'SMTP_USER:e2e',
  'SMTP_PASS:e2e',
  'MAIL_FROM:crenvo@exemplo.test',
];
