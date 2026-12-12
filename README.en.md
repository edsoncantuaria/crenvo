# Tavri

> Write the brief, review the text and hashtags, and drop the post on the grid. Tavri publishes on time, like a radio station schedule.

**English** · [Português](README.md)

![Tavri: day schedule, edit drawer and wall](docs/assets/preview.gif)

Tavri is an AI post generator and scheduler for small businesses and freelance social media managers. You describe what you want to say (the *brief*), the AI returns editable text and hashtags, and the post goes onto a time-based **schedule** (the "escaleta"). At the scheduled time it is published to the client's **Instagram** or **Facebook Page** through Meta's Graph API, and the **wall** keeps the history with a link to the live post.

## Screens

| Schedule | Brief | Wall |
|---|---|---|
| ![Schedule](docs/assets/escaleta.png) | ![Brief](docs/assets/brief.png) | ![Wall](docs/assets/mural.png) |

On mobile: ![Schedule on mobile](docs/assets/escaleta-mobile.png)

## What it does

- **Own sign-up, login and password recovery** (single-use link by SMTP email).
- **Several clients per account**: each brand has its own schedule, wall, connected Meta account, activity and AI usage.
- **Brief → text + hashtags** from the AI, editable; "Gerar outra versão" regenerates from the brief and "Ajustar tom" rewrites the current text.
- **Time-based schedule** (07:00–20:30, 30-minute steps, 1 h between posts), a drawer for drafts, and editable day, time and channel.
- **Real clock-driven publishing**: a cron every minute posts to Instagram (feed or stories) or the Facebook Page; a failure shows Meta's reason and can be rescheduled. A post is never resent automatically.
- **Phone photos** become a shrunk JPEG in the browser, cropped to a ratio Instagram accepts; search on every list; CSV and JSON export.
- **Clear limits**: 500 characters, 12 hashtags, 30 generations per day per client, estimated cost shown (≈ US$ 0.00004 per generation).

## Run locally

```bash
npm ci
cp .dev.vars.example .dev.vars   # fill in the keys (table below)
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

The local server does not fire the cron by itself: call `curl "http://127.0.0.1:8790/cdn-cgi/local/scheduled"` to publish what is due. Instagram publishing needs a public https `APP_URL`, because Meta downloads the image from it.

## Configure the keys

| Variable | Purpose |
|---|---|
| `APP_URL` | Public address of the app (email links and images sent to Meta) |
| `CHANNEL_PROVIDER` | `meta` |
| `CHANNEL_SECRET` | 32+ random characters (`openssl rand -hex 32`); encrypts connected tokens and signs image links. Changing it means reconnecting the Pages |
| `OPENROUTER_API_KEY` | Key created at openrouter.ai |
| `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | Main and fallback model (defaults in `wrangler.toml`: free and cheap) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Password reset email |

Without a service configured, the action that depends on it fails with an on-screen message. No value goes into the repository.

### Instagram and Facebook

1. Have a Facebook Page. For Instagram, link a **professional** (business or creator) account to it.
2. At developers.facebook.com, create an app and generate a **Page** access token with `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` and `instagram_content_publish`. Use a long-lived token. Meta requires app review for Pages you do not own.
3. In Tavri, open **Conta → Canal de publicação** and enter the Page ID and token. Tavri verifies both with Meta before saving.

Instagram requires an image; Facebook posts with or without one. There is no webhook: Tavri only sends.

## Deploy (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create tavri-db        # copy database_id into wrangler.toml
# in wrangler.toml, [vars]: set APP_URL to the final https address
npx wrangler d1 migrations apply tavri-db --remote
for name in CHANNEL_SECRET OPENROUTER_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM; do
  npx wrangler secret put "$name"
done
npx wrangler deploy
```

The one-minute cron is already in `wrangler.toml`. After deploying: create your account, request a password reset to check email, connect the Page and schedule a test post.

## What it validates

- Domain rules (limits, grid, spacing, text and hashtags) in unit tests.
- Sign-up, login, attempt limits, password recovery, per-resource ownership, generation, scheduling, publishing, failure and retry in integration tests on an in-memory D1.
- Full browser flows (Playwright): sign-up through the UI, password recovery with a test SMTP server, brief → grid → needle → wall, editing, deletion with confirmation, photo, export, demo data and account deletion.
- At 390, 768, 1366 and 1440 px: no horizontal scroll, no console errors, no external requests, touch targets of at least 44 px and no serious axe violations.
- A very long client name neither cuts nor breaks the header.

## How to test

```bash
npm run check       # types + lint
npm test            # Vitest (unit + integration)
npm run test:e2e    # Playwright, with a local server and test doubles
npm run screenshots # capturas/<screen>-<width>.png at the 4 widths
```

This is the same set CI runs (`.github/workflows/ci.yml`). No test uses the external network or a secret.

## Decisions

Summary in [`docs/decisions.md`](docs/decisions.md) (Portuguese): fixed timezone and injectable clock, cron-only publishing, the Meta channel with encrypted tokens, AI by environment variable (free first), native SMTP, images in D1, and why the UI is Portuguese only.

## Known limits

- The UI is Brazilian Portuguese only; there is no EN/ES in the UI (this README exists in PT and EN).
- Real publishing was tested against a Graph API test double; it still needs a check with a real Meta app and Page.
- The connection is a token pasted on screen; there is no "Log in with Facebook" (OAuth) flow.
- Removing a post from the wall does not delete it from the social network.
- Images live in D1 (up to 600 KB each, after in-browser shrinking).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; static frontend in plain HTML, CSS and JS (self-hosted Bricolage Grotesque); Vitest and Playwright.

## License

[MIT](LICENSE)
