# Crenvo

> Write a short brief, review the generated copy and hashtags, and schedule by time slot. Crenvo publishes on time to Instagram and Facebook Pages via the Meta Graph API.

**[English](README.md)** · [Português](README.pt-BR.md) · [Español](README.es.md)

Crenvo is an AI-assisted social post generator and scheduler built for small businesses and freelance social media managers. A two-line brief becomes editable copy and hashtags; each brand has its own daily schedule, optional logo/photo, connected Meta channel, published history, activity log, and AI usage counter.

## Screens

| Schedule | New post | Published |
|---|---|---|
| ![Schedule](docs/assets/agenda.png) | ![New post](docs/assets/brief.png) | ![Published](docs/assets/publicados.png) |

Mobile: ![Mobile schedule](docs/assets/agenda-mobile.png)

## Features

- **Built-in auth and password reset** (single-use reset link over native SMTP).
- **Multiple clients per account (up to 20 brands)**: isolated schedule, brand photo, published history, Meta channel, activity log, and AI usage per brand.
- **Brief → copy + hashtags** via configurable AI models; regenerate from brief or rewrite tone while keeping facts.
- **Time-slot schedule** (07:00–20:30, 30-min steps, 1-hour minimum interval), collapsible drafts section, rescheduling, canceling a scheduled post back to drafts without losing content, search, and status filter.
- **Real cron-based publishing**: 1-minute Cloudflare Cron Trigger publishes due posts to Instagram (feed or stories) or Facebook Page; failures display Meta's error reason and never auto-retry silently.
- **Client-side image optimization**: photos are resized to JPEG in the browser to match Instagram aspect ratios; CSV and JSON export per brand.
- **Clear limits**: 500 characters, 12 hashtags, 30 AI generations per brand per day, transparent cost estimate (≈ US$ 0.00004/generation). No in-app billing.

## Local development

```bash
npm ci
cp .dev.vars.example .dev.vars   # fill in the keys below
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

Local dev does not fire cron triggers automatically. Trigger due posts with `curl "http://127.0.0.1:8790/cdn-cgi/local/scheduled"`. Instagram publishing requires a public HTTPS `APP_URL` so Meta can fetch signed media URLs.

## Environment variables

| Variable | Purpose |
|---|---|
| `APP_URL` | Public app URL (password reset links and signed media URLs for Meta) |
| `CHANNEL_PROVIDER` | `meta` |
| `CHANNEL_SECRET` | Random 32+ char secret (`openssl rand -hex 32`) used to encrypt Meta tokens and sign media URLs |
| `OPENROUTER_API_KEY` | OpenRouter API key |
| `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | Primary and fallback models (defaults in `wrangler.toml`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Outbound SMTP for password reset emails |

Unconfigured services fail explicitly with a clear UI error instead of faking success.

## Production deploy (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create crenvo-db        # copy database_id into wrangler.toml
# update APP_URL under [vars] in wrangler.toml
npx wrangler d1 migrations apply crenvo-db --remote
for name in CHANNEL_SECRET OPENROUTER_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM; do
  npx wrangler secret put "$name"
done
npx wrangler deploy
```

## Testing

```bash
npm run check       # TypeScript + ESLint
npm test            # Vitest (unit + in-memory D1 integration)
npm run build       # Worker dry-run bundle
npm run test:e2e    # Playwright E2E against local stubs
npm run screenshots # Capture all 4 viewport widths
```

## Known limits

- The interface is available in English (default), Portuguese and Spanish; AI copy is generated in the language chosen on the new post form (English, Brazilian Portuguese or Spanish); rewriting keeps the language of the text.
- Publishing is verified against a local Graph API stub; live Meta app review is still required for third-party Pages.
- Channel connection uses a pasted Page access token rather than Facebook OAuth.
- Removing a post from Published history does not delete it from Instagram or Facebook.
- Post images and brand avatars are stored in D1 (up to 600 KB each after browser resize).

## Stack

Cloudflare Workers + D1, Hono, Drizzle ORM, Zod, TypeScript; static HTML/CSS/JS frontend (self-hosted Bitter and Mulish, Boxicons); Vitest and Playwright.

## License

[MIT](LICENSE)
