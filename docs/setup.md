# Connecting accounts

A fresh clone runs in **demo mode** with no `.env.local`, no keys, no Docker and no network: the CMS (Payload) on a local SQLite file filled with demo data. This file collects what the user does to leave it and to host the site. Agents never do these steps; they add to this file when a spec needs a new account, key or migration.

Needs Node 24.22 or newer and pnpm.

## Demo mode and the real database

There is one codebase and one data layer; only the database differs:

| | SQLite demo (`DATABASE_URL` empty) | Postgres (`DATABASE_URL` set) |
| --- | --- | --- |
| Data | demo seed, loaded on start into `.data/cms-demo.db`; «Скинути демо-дані» in the admin | yours; demo data only if you run `pnpm payload:seed` |
| Schema | pushed on start | committed migrations (`src/migrations/`) |
| Admin (`/admin`) | prefilled demo sign-in (public password) | the first user you create |
| Photos | `.data/media` | Cloudflare R2 (`R2_*`); without it, the local disk |
| Visitor accounts | stub Google page | off until Google sign-in arrives (spec 024) |

**Never deploy a real site without `DATABASE_URL`.** With Postgres, `PAYLOAD_SECRET` and `NEXT_PUBLIC_SITE_URL` are required (the build fails without them).

For local work against Postgres put `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`, if the provider has both) and `PAYLOAD_SECRET` into `.env.local`. `pnpm build` applies the pending migrations before building; for `pnpm dev` run `pnpm payload migrate` once and after pulling new ones. For `pnpm build` without a domain add `SEO_ALLOW_LOCALHOST=1`.

Replace the demo content before going live: brand, contacts and texts in `src/constants/` (see [template.md](template.md)); the listings in `src/lib/demo/seed/` are demo-only.

## Development hosting: Vercel + Neon (free tiers)

For development and demos to the client. Vercel Hobby is for non-commercial use, so the client's live site runs on the production server ([spec 023](specs/023-hostpro-vps.md)); the app code is the same. Nothing in the code depends on Vercel (no `@vercel/*` packages, no `vercel.json`).

### Two ways to run it on Vercel

- **With Neon (recommended):** a stable database, the same for every visitor, edits are kept.
- **Without a database:** the SQLite demo, with no variables at all (set `DEMO_SESSION_SECRET` and `PAYLOAD_SECRET` anyway, the demo is public). Its limits:
  - every server instance has its own database file in `/tmp`, seeded on a cold start (the first request is slow);
  - two requests can reach two instances, so an edit, a lead or a saved property may be visible in one and missing in the next, and everything resets when the instance is stopped;
  - uploaded photos disappear the same way.

  Fine for showing the design. Use Neon for anything somebody will try to edit.

### 1. Vercel project
1. vercel.com → Add New → Project → import the GitHub repository. Framework: Next.js. Keep the default **Build Command** (`pnpm build` runs the migrations first; `next build` alone would skip that) and Output Directory.
2. Settings → Build and Deployment → **Node.js Version: 24.x**.
3. Settings → Functions: leave Fluid Compute on (the sync route may run up to 300 s). Pick the region next to the Neon project.

### 2. Neon database
Use the Neon-managed integration with the existing Neon project (not a new database bought through the Vercel Marketplace):

1. console.neon.tech → the project → **Integrations → Vercel → Add** → authorise, pick the Vercel project, the database and the role.
2. Turn on **a database branch for every preview deployment** and the automatic deletion of obsolete branches.
3. The integration writes `DATABASE_URL` (pooled host, `-pooler`) and `DATABASE_URL_UNPOOLED` (direct) into the Vercel project: for Production, and for each preview deployment those of its own branch. Don't add them by hand as well.

How the app uses them:
- **Running app:** `DATABASE_URL`, the pooled one, with a small pool per instance (5 on Vercel; `DATABASE_POOL_MAX` overrides).
- **Migrations:** applied once by `pnpm build`, over `DATABASE_URL_UNPOOLED`. So every preview deployment migrates its own branch, and a deployment of `main` migrates the main one.
- **Preview branches** are copies of the parent branch at the moment of creation: its data and accounts are in them. The 7-day expiry in `neon.ts` covers branches made with the Neon CLI (`neon checkout`), not the ones the integration makes: those are removed by the integration's clean-up (or by hand in the console). The Free plan limits the number of branches.
- **Sleeping compute:** an idle Free database sleeps; the first request after that takes a few seconds more.

### 3. Variables
Vercel → Settings → Environment Variables. «Production» = deployments of `main`, «Preview» = every other branch. `NEXT_PUBLIC_*` are inlined at build time: redeploy after a change.

| Variable | Where the value comes from | Needed | Environment |
| --- | --- | --- | --- |
| `DATABASE_URL` | Neon integration | yes (without it: the SQLite demo) | Production, Preview |
| `DATABASE_URL_UNPOOLED` | Neon integration | yes, with Neon | Production, Preview |
| `PAYLOAD_SECRET` | `openssl rand -hex 32` | yes | Production, Preview |
| `NEXT_PUBLIC_SITE_URL` | the production address, e.g. `https://<project>.vercel.app` | yes, with Postgres (previews use it too, so their canonical links point at production) | Production, Preview |
| `NEXT_PUBLIC_AGENCY_PHONE` | the agency (`+380` and 9 digits); empty = mock number | optional | Production, Preview |
| `CRON_SECRET` | `openssl rand -hex 32`; the same value goes to GitHub | for the scheduler | Production |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 | yes with Postgres (photos) | Production, Preview |
| `NEXT_PUBLIC_R2_PUBLIC_URL` | the bucket's public URL | recommended; empty = photos are served through the app | Production, Preview |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile | optional; empty = no widget, the check always passes | Production |
| `ASSISTANT_IP_SALT` | `openssl rand -hex 32` | yes on a public address | Production, Preview |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_MONTHLY_BUDGET_USD` | OpenAI | optional; empty key = scripted assistant | Production |
| `ASSISTANT_RATE_LIMIT`, `ASSISTANT_RATE_WINDOW_MIN`, `ASSISTANT_CONVERSATION_LIMIT` | your choice | optional | Production |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MANAGER_CHAT_ID` | @BotFather | optional; empty = `skipped` | Production |
| `PLEKTAN_API_KEY`, `PLEKTAN_COUNTRY_ID`, `PLEKTAN_REGION_ID`, `PLEKTAN_LOCALITY_ID`, `PLEKTAN_LANG` | Plektan account | optional | Production |
| `GEOCODER_CONTACT_EMAIL` | a monitored email (Nominatim usage policy) | with the sync; empty = fake coordinates | Production |
| `ORIGIN_SECRET`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `NEXT_PUBLIC_IMAGE_LOADER` | production behind Cloudflare only | leave empty on Vercel (no proxy in front: with `ORIGIN_SECRET` every request would get 403) | — |
| `NEXT_PUBLIC_ACCOUNTS` | leave empty | no (forced off on Postgres until spec 024) | — |
| `DEMO_SESSION_SECRET` | `openssl rand -hex 32` | SQLite demo only | Production, Preview |
| `APP_ENV` | `development` | yes in the Vercel development project: the admin then warns before any step that deletes photo files, since the stable site and every preview share one bucket. **Never set on HostPro** | Production, Preview |

Never set on a deployment: `SEO_ALLOW_LOCALHOST`, `PLEKTAN_LEADS_FIXTURE`, `TELEGRAM_FIXTURE`, `PLEKTAN_FIXTURE_SET`. `PAYLOAD_DATA_DIR` isn't needed (the app uses `/tmp` on Vercel by itself).

### 4. First deployment
1. Deploy. The build creates the tables.
2. **Open `/admin` at once and create the first user**: while there is none, whoever opens the page first becomes the administrator.
3. Demo data, once per long-lived database branch (never on a client's real data): on your machine, with that branch's `DATABASE_URL`, `PAYLOAD_SECRET` **and the four `R2_*` values** in `.env.local`, run `pnpm payload:seed`. Without `R2_*` the photo files stay on your disk and the site shows broken images.

### 5. Limits of this stage
- **Photos need R2.** The disk of a Vercel function is temporary: with Postgres and no `R2_*`, uploads vanish.
- **Uploads over 4.5 MB fail** on Vercel (its limit for a request body), so most original phone photos must be made smaller first. The production server has the CMS limit only (30 MB).
- Previews and the stable site share one bucket if given the same `R2_*`: deleting a photo in a preview removes the file for both. With `APP_ENV=development` the admin shows a warning and deletes only after «Видалити»: removing a photo from a property or a cover from a post, replacing the file of a photo, deleting photos (one or in bulk) and deleting a property or a post that has photos.
- DNS in Cloudflare stays **DNS only** (grey cloud) in front of Vercel. WAF and Access come with the production server.

## Cloudflare (Free)

### R2 (photos)
1. Cloudflare → R2 → Create bucket.
2. Bucket → Settings → Public access: connect a custom domain (or enable the `r2.dev` address for development). That URL is `NEXT_PUBLIC_R2_PUBLIC_URL`.
3. R2 → Manage API tokens → Create: permission **Object Read & Write**, for this bucket only. It gives `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`; `R2_ACCOUNT_ID` is on the R2 overview page, `R2_BUCKET` is the bucket's name.

All four `R2_*` values must be set, otherwise files go to the local disk.

### Turnstile (spam check on the forms)
1. Cloudflare → Turnstile → Add widget → the site's hostname (add `localhost` only to test the real widget locally).
2. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. An empty secret means the server check always passes, so never leave it empty on a real site.

## Cloudflare in front (production)

For the server of [spec 023](specs/023-hostpro-vps.md), where Cloudflare proxies the site. The app checks that requests really came through Cloudflare. Every value is empty in development and on Vercel, and the checks are then off. They are read when the app runs (restart after a change), except `NEXT_PUBLIC_IMAGE_LOADER`, which is inlined at build time.

| Variable | Value |
| --- | --- |
| `ORIGIN_SECRET` | `openssl rand -hex 32`; the same value goes into the Cloudflare Transform Rule |
| `ORIGIN_SECRET_PREVIOUS` | empty, except during a rotation |
| `CF_ACCESS_TEAM_DOMAIN` | `<team>.cloudflareaccess.com` (Zero Trust → Settings) |
| `CF_ACCESS_AUD` | Zero Trust → Access → Applications → the app → «Application Audience (AUD) Tag» |
| `NEXT_PUBLIC_IMAGE_LOADER` | empty, or `cloudflare` |

### Origin lock
1. Cloudflare → the zone → Rules → Transform Rules → **Modify Request Header** → all incoming requests → **Set static** `X-Origin-Auth` = the value of `ORIGIN_SECRET`. «Set» replaces anything a visitor sends.
2. Set `ORIGIN_SECRET` in the app's environment and restart.

A request without the header gets 403, static files included. Two exceptions: `GET /api/health` (answers only `{"ok":true}` or 503) and `/api/cron/*` with the right `Authorization: Bearer <CRON_SECRET>` (the server's own cron). A build on Postgres without `ORIGIN_SECRET` prints a warning. To run `pnpm smoke` against a locked app, give it the same `ORIGIN_SECRET`.

**Rotating `ORIGIN_SECRET`** (no downtime):
1. In the app: `ORIGIN_SECRET` = the new value, `ORIGIN_SECRET_PREVIOUS` = the old one. Restart. Both are accepted.
2. In the Transform Rule: put the new value. Check the site opens.
3. In the app: clear `ORIGIN_SECRET_PREVIOUS`. Restart.

### Access on the admin
1. Zero Trust → Access → Applications → Self-hosted: **one** application (one AUD) with the paths `<domain>/admin` and `<domain>/api/cms`, policy «Allow» for the staff emails.
2. Photo files under `/api/cms/*/file/` are public: add a second application for the path `<domain>/api/cms/*/file/*` with a «Bypass → Everyone» policy (the app doesn't ask for a token there).
3. Set both `CF_ACCESS_*` and restart. Setting only one of them closes the admin with 403.

The staff then pass Cloudflare's sign-in first and the CMS password second. Scripts that call `/api/cms` from outside need an Access service token.

### Photos
- By default the site uses the sizes made on upload (480, 960, 1600 px, WebP). The Node server never resizes on request.
- Optional: Cloudflare → Images → Transformations → enable for the zone, allow the R2 public host as a source, set `NEXT_PUBLIC_IMAGE_LOADER=cloudflare` and rebuild. Only photos under `NEXT_PUBLIC_R2_PUBLIC_URL` go through `/cdn-cgi/image/…`.
- Cache: files the app serves itself answer `Cache-Control: public, max-age=31536000, immutable`. Uploads to R2 carry no `Cache-Control` (the storage adapter has no option for it): on the R2 custom domain add a Cache Rule with a one-year Edge and Browser TTL.

### Health check
`GET /api/health` runs `SELECT 1`: 200 `{"ok":true}` or 503 `{"ok":false}`, never cached.

## Scheduled jobs

The routes under `/api/cron/` answer only to `Authorization: Bearer <CRON_SECRET>` (empty secret = every call is refused):

| Route | What it does | How often |
| --- | --- | --- |
| `POST /api/cron/leads` | retries lead deliveries to Plektan and Telegram | every 30 minutes |
| `POST /api/cron/sync` (`?full=1`) | Plektan sync inside the app; answers `skipped` without `PLEKTAN_API_KEY`, 409 while a run is going | every 30 minutes, `full=1` at night |
| `POST /api/cron/assistant` | deletes assistant chats older than 30 days | nightly |

### Development: GitHub Actions
Vercel Hobby runs its own cron once a day at most, so `.github/workflows/sync.yml` («Scheduled jobs») calls the routes: every 30 minutes 07:00–22:00 Kyiv time and once at night. GitHub → repository → Settings → Secrets and variables → Actions:

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `CRON_SITE_URL` | the production address, e.g. `https://<project>.vercel.app` |
| Secret | `CRON_SECRET` | the same as in Vercel |

While either is empty the runs end quietly (forks and a fresh repository don't fail). Schedules run from the default branch only and GitHub may start them late. If Vercel Deployment Protection covers the production address, the calls get 401: keep production public.

**The first Plektan sync** geocodes every address (about one a second) and can outlast the 300 s limit. Run it on the runner: Actions → «Scheduled jobs» → Run workflow, tick **full** and **on_runner**. That job writes straight into the database, so it also needs these **secrets**: `DATABASE_URL` (the Neon production branch), `PAYLOAD_SECRET`, `PLEKTAN_API_KEY`, `PLEKTAN_COUNTRY_ID`, `PLEKTAN_REGION_ID`, `PLEKTAN_LOCALITY_ID`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `NEXT_PUBLIC_R2_PUBLIC_URL`, `GEOCODER_CONTACT_EMAIL`. Other scheduled runs wait until it ends.

Actions minutes: a private repository has 2000 free minutes a month; about 35 one-job runs a day come to roughly 1100.

### Production: cron on the server
The host's own cron calls the app on the server itself (not through Cloudflare, which cuts a request off after 100 s); details in [spec 023](specs/023-hostpro-vps.md). Keep the secret in a root-only file, for example `/etc/diplomathall.cron.env` with `CRON_SECRET=...`, and add to `crontab -e` (server time):

```cron
*/30 * * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/leads > /dev/null
10,40 7-21 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST --max-time 5400 -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/sync > /dev/null
0 3 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST --max-time 5400 -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:3000/api/cron/sync?full=1" > /dev/null
30 3 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/assistant > /dev/null
```

Then delete the GitHub variable `CRON_SITE_URL`, so nothing runs twice.

## Site URL

`NEXT_PUBLIC_SITE_URL` is the site's address (for example `https://diplomathall.example`, no trailing path). It sets `metadataBase`, canonical URLs and the sitemap. It is inlined at build time: set it for the build and the running app. Empty means `http://localhost:3000` in `pnpm dev`. A production build of the SQLite demo falls back to the project's domain on Vercel, else to localhost with a warning; on Postgres it fails when the value is empty or not a URL (`SEO_ALLOW_LOCALHOST=1` allows it for a local build).

## Agency phone

Set `NEXT_PUBLIC_AGENCY_PHONE` to the agency number in E.164 (`+380` and 9 digits, for example `+380671234567`) as a **build** variable (and in `.env.local` to try it locally). It is the only place the site reads the phone from (`src/constants/contacts.ts`): the header, footer, contacts page, mobile menu, JSON-LD, the Viber link and the fallback on property pages all follow it. Empty or not a Ukrainian number = the mock `+380 00 000 00 01`. A new number needs a rebuild and redeploy.

## Admin and accounts

- The CMS is at `/admin`. The first user created becomes an administrator; administrators add realtors (`realtor`: leads, properties, posts).
- There is no mail service, so no «forgot password»: an administrator sets a new password for a realtor in the CMS.
- Visitor sign-in with Google on Postgres arrives with [spec 024](specs/024-google-sign-in-payload.md); until then saved properties stay in the browser.
- Settings in the CMS: exchange rates (UAH and EUR per 1 USD) and the source of properties (`plektan` or `admin`, one at a time). Set both before the first real use.

## Leads: Telegram, Turnstile, Plektan (spec 006)

A lead is always saved in the database first. Then, after the response, it goes to Plektan (`addAdvert`) and to the managers' Telegram chat. A channel whose keys are empty is marked `skipped` (never a fake `sent`). For local work `PLEKTAN_LEADS_FIXTURE=ok|fail` and `TELEGRAM_FIXTURE=ok|fail` switch on a fake transport per channel; never set them on a deployment.

### Telegram
1. In Telegram, open @BotFather → `/newbot` → pick a name and a username → copy the **bot token**.
2. Create a group with the managers and add the bot to it (and give it permission to write).
3. Get the chat id: send any message in the group, open `https://api.telegram.org/bot<token>/getUpdates` in a browser and read `message.chat.id` (a negative number for groups, for example `-1001234567890`).
4. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_MANAGER_CHAT_ID` on the host (and in `.env.local` to try it locally). Both must be set, otherwise the channel is `skipped`.

### Retries
The retry cron (every 30 minutes) resends failed deliveries (up to 5 attempts, after 5 min, 15 min, 1 h, 3 h) and picks up leads whose first delivery was lost. After the 5th failed attempt the manager gets one Telegram alert with a link to the lead. A lead saved while a channel was off keeps it `skipped`; once the keys are set, the cron sends those younger than 7 days. For older ones press «Надіслати» on the lead in the admin.

### Plektan leads
Leads use the same `PLEKTAN_API_KEY` as the sync. Before launch, confirm with Plektan that regular buy / rent requests without an email are accepted from the site (the quick request needs an email).

## AI assistant (spec 010)

- `ASSISTANT_IP_SALT`: a long random value. Visitor IPs are stored only as a salted hash; empty = a fixed dev salt, so never leave it empty on a real site. Changing it resets the rate-limit history.
- Budget and limits (optional): `LLM_MONTHLY_BUDGET_USD` (20), `ASSISTANT_RATE_LIMIT` (20) per `ASSISTANT_RATE_WINDOW_MIN` (10), `ASSISTANT_CONVERSATION_LIMIT` (30). Prices live in `src/lib/llm/pricing.ts`; update them if OpenAI changes prices or you switch `LLM_MODEL`.
- Also set a hard monthly limit in the OpenAI dashboard (Settings → Limits): the in-app cap is an estimate from token usage.
- Turnstile protects the first message of each chat.

## Plektan sync (spec 003)

The sync runs inside the app (`/api/cron/sync`, above) or as a script, `pnpm sync` (`--full`, `--no-revalidate`, `--force-hide`), which writes to the database of `DATABASE_URL` and then asks the site (`NEXT_PUBLIC_SITE_URL` + `CRON_SECRET`) to refresh its cache.

Guard: with an empty `PLEKTAN_API_KEY`, `pnpm sync` stops and writes nothing, because the Plektan client would fall back to fixtures and insert fake listings. To sync fixtures on purpose into a development database, run `pnpm sync --fixtures`; with a key set the flag is rejected.

A full sync hides properties missing from Plektan, unless the result is empty or fewer than half of the published Plektan properties would remain (`--force-hide` overrides). Wherever coordinates or a map are shown, the page must carry the attribution "© OpenStreetMap contributors".

### First real run
1. Check `PLEKTAN_COUNTRY_ID` / `PLEKTAN_REGION_ID` / `PLEKTAN_LOCALITY_ID` against the Plektan account (`search` needs a geography; empty ones are left out of the request).
2. Make sure the source in the CMS settings is `plektan`.
3. Run **full** by hand once and read the summary (`added`, `updated`, `hidden`, `unchanged`, `skipped`, `failed`) before leaving the schedule on.

## Status

| Service | Status | Needed from |
| --- | --- | --- |
| Neon (Postgres) | linked for local development; the Vercel integration is not connected | 022 |
| Vercel | the public demo runs without a database | 022 |
| HostPro VPS | not paid yet | 023 |
| Cloudflare R2 | not connected | 003 |
| Cloudflare Turnstile | not connected — the check passes in fixture mode, no widget | 006 |
| Plektan | not connected — fixtures; leads are `skipped` until the key exists | 003, 006 |
| Telegram bot | not connected — the channel is `skipped` | 006 |
| LLM | not connected — scripted assistant | 010 |
