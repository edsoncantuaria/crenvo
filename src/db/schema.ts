import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('users_email_uq').on(t.email)],
);

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const passwordResets = sqliteTable('password_resets', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
  usedAt: integer('used_at'),
});

/** Contador por chave dentro de uma janela fixa: login, cadastro, recuperação e geração. */
export const rateLimits = sqliteTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: integer('window_start').notNull(),
});

/** Cliente = marca administrada pela pessoa (um freela pode ter várias). Cada um tem a sua agenda. */
export const clients = sqliteTable(
  'clients',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    tagsJson: text('tags_json').notNull().default('[]'),
    avatarName: text('avatar_name').notNull().default(''),
    avatarMime: text('avatar_mime').notNull().default(''),
    avatarData: text('avatar_data').notNull().default(''),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('clients_user_idx').on(t.userId)],
);

export const posts = sqliteTable(
  'posts',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    /** rascunho | agendado | enviando | publicado | falha */
    status: text('status').notNull(),
    /** Dia e hora locais (America/Sao_Paulo) no formato AAAA-MM-DD e HH:MM; vazios no rascunho. */
    dia: text('dia').notNull().default(''),
    hora: text('hora').notNull().default(''),
    title: text('title').notNull(),
    body: text('body').notNull(),
    tagsJson: text('tags_json').notNull().default('[]'),
    channel: text('channel').notNull(),
    error: text('error').notNull().default(''),
    /** Endereço do post publicado na rede. */
    externalUrl: text('external_url').notNull().default(''),
    imageName: text('image_name').notNull().default(''),
    imageMime: text('image_mime').notNull().default(''),
    /** Imagem em base64; fica fora das listagens e sai por rota própria. */
    imageData: text('image_data').notNull().default(''),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('posts_client_status_idx').on(t.clientId, t.status, t.dia)],
);

export const activity = sqliteTable(
  'activity',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    dia: text('dia').notNull(),
    hora: text('hora').notNull(),
    text: text('text').notNull(),
    at: integer('at').notNull(),
  },
  (t) => [index('activity_client_idx').on(t.clientId, t.at)],
);

/** Gerações por IA por cliente e por dia (teto diário aplicado no servidor). */
export const usage = sqliteTable(
  'usage',
  {
    clientId: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    dia: text('dia').notNull(),
    count: integer('count').notNull(),
  },
  (t) => [primaryKey({ columns: [t.clientId, t.dia] })],
);

/** Conta da rede conectada a um cliente. O token fica cifrado e nunca volta para o navegador. */
export const connections = sqliteTable('connections', {
  clientId: text('client_id')
    .primaryKey()
    .references(() => clients.id, { onDelete: 'cascade' }),
  pageId: text('page_id').notNull(),
  pageName: text('page_name').notNull(),
  igUserId: text('ig_user_id').notNull().default(''),
  igUsername: text('ig_username').notNull().default(''),
  tokenSealed: text('token_sealed').notNull(),
  createdAt: integer('created_at').notNull(),
});
