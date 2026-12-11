# Dial

> Write the brief, review the text and hashtags, and drop the post on the grid. Dial publishes on time, like a radio station schedule.

**English** · [Português](README.md)

![Dial: day schedule, edit drawer and wall](docs/assets/preview.gif)

Dial is an AI post generator and scheduler for small businesses and freelance social media managers. You describe what you want to say (the *brief*), the AI returns editable text and hashtags, and the post goes onto a time-based **schedule** (the "escaleta"). At the set time it goes live on Dial's own **wall** (the "mural").

> **Demo:** the publishing channel is a wall inside Dial. No real social network is touched and nothing is posted to anyone's account. Sample data (3 fictional clients, simulated clock) is labelled as demo.

## Screens

| Schedule | Brief | Wall |
|---|---|---|
| ![Schedule](docs/assets/escaleta.png) | ![Brief](docs/assets/brief.png) | ![Wall](docs/assets/mural.png) |

On mobile: ![Schedule on mobile](docs/assets/escaleta-mobile.png)

## What it does

- **Own sign-up, login and password recovery** (single-use link by SMTP email).
- **Several clients per account**: each brand has its own schedule, wall, activity and AI usage.
- **Brief → text + hashtags** from the AI, editable; "Gerar outra versão" regenerates from the brief and "Ajustar tom" rewrites the current text.
- **Time-based schedule** (07:00–20:30, 30-minute steps, 1 h between posts), a drawer for drafts, and editable day, time and channel.
- **Clock-driven publishing**: a cron every minute plus on every read; a failure shows the reason and offers "Tentar de novo" (retry).
- **Phone photos** are shrunk in the browser before upload; search on every list; CSV and JSON export.
- **Clear limits**: 500 characters, 12 hashtags, 30 generations per day per client, estimated cost shown (≈ US$ 0.00004 per generation).

## Quickstart

```bash
npm ci
cp .dev.vars.example .dev.vars   # set AI_STUB=1 to run without an AI key
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

For real AI, fill `OPENROUTER_API_KEY` in `.dev.vars`. The model comes from `OPENROUTER_MODEL` (free by default) with `OPENROUTER_FALLBACK_MODEL` (cheap) as a fallback. For the password-recovery email, fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. None of this goes into the repository.

After creating an account, open **Conta → Carregar dados de demonstração** to see a full schedule.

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
npm run test:e2e    # Playwright, with a local server and a test SMTP server
npm run screenshots # capturas/<screen>-<width>.png at the 4 widths
```

This is the same set CI runs (`.github/workflows/ci.yml`). No test uses the external network or a secret.

## Decisions

Summary in [`docs/decisions.md`](docs/decisions.md) (Portuguese): fixed timezone and injectable clock, publishing on read and on cron, AI by environment variable (free first), native SMTP, images in D1, and why the UI is Portuguese only.

## Known limits

- The UI is Brazilian Portuguese only; there is no EN/ES in the UI (this README exists in PT and EN).
- The channel is only the demo wall; a real social network needs a `Channel` implementation (`src/services/channel.ts`).
- Images live in D1 (up to 600 KB each, after in-browser shrinking).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; static frontend in plain HTML, CSS and JS (self-hosted Bricolage Grotesque); Vitest and Playwright.

## License

[MIT](LICENSE)
