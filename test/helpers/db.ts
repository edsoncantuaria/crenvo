import { readdirSync, readFileSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { getDb, type AppDb } from '../../src/db/client';
import type { Env } from '../../src/env';

export interface TestDb {
  db: AppDb;
  d1: D1Database;
  env: Env;
  close: () => Promise<void>;
}

const DIR = new URL('../../migrations/', import.meta.url);
const MIGRATION = readdirSync(DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => readFileSync(new URL(f, DIR), 'utf8'))
  .join('\n--> statement-breakpoint\n');

/** D1 local em memória (Miniflare) com as migrations reais aplicadas. */
export async function createTestDb(overrides: Partial<Env> = {}): Promise<TestDb> {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: crypto.randomUUID() },
  });
  const d1 = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const statement of MIGRATION.split('--> statement-breakpoint')) {
    if (statement.trim()) await d1.prepare(statement).run();
  }
  const env = { DB: d1, APP_URL: 'http://localhost:8790', NOW_ISO, CHANNEL_PROVIDER: 'meta', CHANNEL_SECRET: 'segredo-de-teste-com-32-caracteres', META_GRAPH_URL: 'https://graph.teste', ...overrides } as Env;
  return { db: getDb(d1), d1, env, close: () => mf.dispose() };
}

/** Sexta, 11/12/2026, 14:20 em São Paulo. */
export const NOW_ISO = '2026-12-11T14:20:00-03:00';
export const NOW = Date.parse(NOW_ISO);
