# Training app

Michael's workout logbook, served at **train.michaelprendergast.xyz**. It lives
apart from the main site: its own repo, its own Cloudflare Worker, and its own
D1 database. The photo site on GitHub Pages is not touched.

```
phone (Add to Home Screen) ──┐
                             ├─► Cloudflare Worker "training"
Claude (scripts/train, curl)─┘      ├─ public/   the app (static files)
                                    └─ /api/*    JSON API, Bearer token ─► D1 "training"
```

## What's here

```
public/index.html   app shell; styles.css + css/ hold the design (matches michaelprendergast.xyz)
public/app/         ES modules: plan.js (workouts), schedule.js, stats.js, views/ (see docs/ARCHITECTURE.md)
public/db.js        talks to /api, asks for the access key once per device
src/ics.js          calendar feed
src/worker.js       the API + static file serving
schema.sql          one table: docs(collection, id, data JSON, ts, ...)
wrangler.jsonc      Worker, D1 binding, custom domain
scripts/train       command-line bridge for Claude and you
```

## One-time setup (about 15 minutes, from your desktop)

1. **Repo.** Push this folder to a new private GitHub repo, e.g. `michaelprendergast/training`.
2. **Database.** `npm install`, then `npx wrangler login` and `npx wrangler d1 create training`.
   Paste the printed `database_id` into `wrangler.jsonc`, then run `npm run db:init`.
3. **Access key.** Make a long random key (`openssl rand -hex 32`), keep it in your
   password manager, and run `npx wrangler secret put API_TOKEN`. The API refuses every
   request until a key of at least 24 characters is set.
4. **Deploy.** `npm run deploy`. Because `michaelprendergast.xyz` is on Cloudflare, the
   `custom_domain` route creates `train.michaelprendergast.xyz` and its certificate for you.
   It's a new subdomain, so the main site isn't affected.
5. **Auto-deploy (optional, recommended).** Cloudflare dashboard → Workers & Pages →
   `training` → Settings → Builds → connect the GitHub repo. After that, every push to
   `main` deploys, so Claude can change the app with a commit.
6. **Phone.** Open the URL, enter the key once, then Add to Home Screen.

## Claude bridge

Any Claude session can read and write your log through the API.

- In a claude.ai cloud environment, allow the host `train.michaelprendergast.xyz` and store
  the key as a **network secret** for that host (header `Authorization: Bearer <key>`), so
  the key is added by the proxy and never shown in chat.
- Then: `TRAINING_API_TOKEN=dummy scripts/train list sessions since=2026-12-01`

| Method | Path | What |
| --- | --- | --- |
| GET | `/api/health` | no auth, uptime check |
| GET | `/api/{col}?since=YYYY-MM-DD&type=leg-a&limit=500` | list, newest first |
| POST | `/api/{col}` | add, id generated |
| GET / PUT / PATCH / DELETE | `/api/{col}/{id}` | read, replace, merge, delete |
| GET | `/api/export` | everything, for backups |

Collections: `sessions` (workouts), `tests` (benchmarks), `goals`, `notes` (free-form, e.g. weekly
check-ins from Claude), `config` (settings Claude can tune without a deploy: `schedule` holds
office days, moves and skips; `streak` holds paused weeks).

Calendar feed: `GET /api/feed-url` returns a private `/cal/<key>.ics` link the phone calendar can
subscribe to (next 8 weeks of planned workouts with a morning alert).

### Data shapes the app writes

```jsonc
// sessions, lift day
{"type":"leg-a","date":"2026-12-18","ts":1797600000000,"feel":3,"notes":"",
 "sets":{"squat":[{"w":"135","r":"8"},{"w":"135","r":"7"}]},"v":1}
// sessions, cardio day (ride | soccer | run)
{"type":"ride","date":"2026-12-20","f":{"mins":"30","watts":"120","hr":"142"},"feel":2,"v":1}
// tests
{"date":"2026-12-20","weight":"160","pullups":"0","ftp":"140","v":1}
```

Session types and exercise ids are defined in the `S` object in `public/app/plan.js`.

## Local development

```
echo 'API_TOKEN=local-test-token-0123456789abcdef' > .dev.vars
npm run db:init:local && npm run dev    # http://localhost:8787
```

## Later: a Claude connector

The same Worker can host a remote MCP server (Cloudflare's `agents` + OAuth provider
libraries), added to claude.ai as a custom connector. Then any Claude chat, including on
your phone, could log or read workouts with no setup per session.
