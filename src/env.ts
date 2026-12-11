export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_URL: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  OPENROUTER_FALLBACK_MODEL?: string;
  /** Só para testes: troca a chamada ao OpenRouter por um gerador determinístico. */
  AI_STUB?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  /** `starttls` (porta 587), `implicit` (465) ou `none` (só no dublê local dos testes). */
  SMTP_TLS?: string;
  MAIL_FROM?: string;
  /** Cadastros por hora e IP (padrão 10). Os testes E2E, que criam muitas contas do mesmo IP, aumentam. */
  REGISTER_LIMIT_PER_HOUR?: string;
  /** Só para testes: relógio fixo (ISO 8601 com fuso). */
  NOW_ISO?: string;
}

export interface SessionUser {
  userId: string;
  name: string;
  email: string;
}

export interface ClientRow {
  id: string;
  userId: string;
  name: string;
  tagsJson: string;
  demo: boolean;
  clockOffsetMs: number;
  createdAt: number;
}

export type AppBindings = { Bindings: Env; Variables: { user: SessionUser; client: ClientRow } };
