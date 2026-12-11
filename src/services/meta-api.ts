import type { Env } from '../env';

const DEFAULT_BASE = 'https://graph.facebook.com/v23.0';
const TIMEOUT_MS = 20_000;
const EXPIRED_TOKEN = 190;

export class MetaError extends Error {}

export interface GraphCall {
  token: string;
  method?: 'GET' | 'POST';
  params?: Record<string, string>;
  file?: { field: string; blob: Blob; name: string };
}

interface GraphFailure {
  error?: { message?: string; error_user_msg?: string; code?: number };
}

function describe(status: number, data: GraphFailure): string {
  if (data.error?.code === EXPIRED_TOKEN) return 'A conexão com a Meta expirou. Reconecte a Página em Conta.';
  const detail = data.error?.error_user_msg || data.error?.message || `resposta ${status}`;
  return `A Meta recusou o envio: ${detail.slice(0, 200)}`;
}

function bodyOf(call: GraphCall): BodyInit {
  if (!call.file) return new URLSearchParams(call.params);
  const form = new FormData();
  for (const [k, v] of Object.entries(call.params ?? {})) form.set(k, v);
  form.set(call.file.field, call.file.blob, call.file.name);
  return form;
}

/** Uma chamada à Graph API. O token vai no cabeçalho, nunca na URL. */
export async function graph<T>(env: Pick<Env, 'META_GRAPH_URL'>, path: string, call: GraphCall): Promise<T> {
  const method = call.method ?? 'GET';
  const query = method === 'GET' && call.params ? `?${new URLSearchParams(call.params)}` : '';
  let response: Response;
  try {
    response = await fetch(`${env.META_GRAPH_URL || DEFAULT_BASE}/${path}${query}`, {
      method,
      headers: { authorization: `Bearer ${call.token}` },
      body: method === 'POST' ? bodyOf(call) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new MetaError('A Meta não respondeu. Confira na rede se o post saiu antes de tentar de novo.');
  }
  const data = (await response.json().catch(() => ({}))) as T & GraphFailure;
  if (!response.ok || data.error) throw new MetaError(describe(response.status, data));
  return data;
}
