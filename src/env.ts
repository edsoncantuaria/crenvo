export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Endereço público (https) do app: vai nos e-mails e é de onde o Instagram baixa as imagens. */
  APP_URL: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  OPENROUTER_FALLBACK_MODEL?: string;
  /** Base compatível com a API do OpenRouter (padrão: a do próprio OpenRouter). */
  OPENROUTER_URL?: string;
  /** Canal de publicação. Hoje: `meta` (Instagram e Página do Facebook). */
  CHANNEL_PROVIDER?: string;
  /** Segredo que cifra os tokens das contas conectadas e assina os links de imagem. */
  CHANNEL_SECRET?: string;
  /** Base da Graph API com a versão (padrão: https://graph.facebook.com/v23.0). */
  META_GRAPH_URL?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  /** `starttls` (porta 587), `implicit` (465) ou `none`. */
  SMTP_TLS?: string;
  MAIL_FROM?: string;
  /** Cadastros por hora e IP (padrão 10). */
  REGISTER_LIMIT_PER_HOUR?: string;
  /** Relógio fixo (ISO 8601 com fuso), usado pelos testes automatizados. */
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
  avatarName: string;
  avatarMime: string;
  avatarData: string;
  createdAt: number;
}

export type AppBindings = { Bindings: Env; Variables: { user: SessionUser; client: ClientRow } };
