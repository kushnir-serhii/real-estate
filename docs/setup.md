# Connecting accounts

Everything runs in **demo mode** out of the box: mock data in memory, no Docker, no keys, no network (spec 011). This file collects what the user does to leave it and connect the real accounts. Agents never do these steps; they add to this file when a spec needs a new account, key or migration.

## Leaving demo mode

The demo is the same code on a different data driver, so leaving it is configuration, not a rewrite. Connect the accounts in the order of [template.md](template.md); the steps here are the switch itself.

1. **Set the driver and the keys.** In the host's env (and in `.env.local` to try it locally) set `DATA_DRIVER=supabase` plus `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (see **Supabase**). A build with `DATA_DRIVER=supabase` and no public Supabase env fails on purpose. Leaving `DATA_DRIVER` empty also selects `supabase` as soon as the Supabase env is set.
2. **Unset the `DEMO_*` variables.** `DEMO_SESSION_SECRET` and `DEMO_UPLOAD_MAX_MB` only matter on the demo driver. On the `supabase` driver the demo sign-in button, `/api/demo/*` and the demo banner are gone (404).
3. **Admin.** Create the first admin (see **Admin**); the one-click demo admin disappears.
4. **Photos.** The demo keeps uploads in memory. Create the R2 bucket and set the `R2_*` variables (see **Admin photos: R2**).
5. **Site URL.** Set `NEXT_PUBLIC_SITE_URL` (see **Site URL**). A demo build without it only warns and uses `http://localhost:3000`; a `supabase` build fails. Set the real number in `NEXT_PUBLIC_AGENCY_PHONE` (see **Agency phone**).
6. **Replace the demo content.** Brand, contacts and texts in `src/constants/` (see [template.md](template.md)); the listings and pages in `src/lib/demo/seed/` are demo-only. `supabase/seed.sql` is that same demo data for a local Supabase: never seed production with it.
7. Connect the rest: Turnstile, Telegram, Plektan (optional), the LLM key.

What the demo replaces, and what takes over:

| Demo (`DATA_DRIVER=demo`) | Real (`DATA_DRIVER=supabase`) |
| --- | --- |
| Data store: typed mock data in memory (`src/lib/demo/`); resets on restart and with «Скинути демо-дані» | Supabase Postgres with RLS (migrations below) |
| Admin auth: one-click demo sign-in, a signed `httpOnly` cookie (`DEMO_SESSION_SECRET`) | Supabase Auth, email + password, `admins` table |
| Photo storage: uploads kept in memory, served by `/api/demo/photos/...`; seed photos are the files in `public/placeholders/` | Cloudflare R2 (S3 API, public URL) |
| Fonts and maps: local fonts (Sofia Sans, Playfair Display, Cormorant SC), a static SVG map; nothing is loaded from third parties | unchanged: they stay local |
| Plektan: `pnpm sync` prints a notice and exits 0; the Plektan badge is hidden | sync and badge once `PLEKTAN_API_KEY` is set |
| Plektan leads, Telegram, Turnstile, LLM, geocoder: fixture modes while their keys are empty | the real services once their keys are set |

## Status

| Service | Status | Needed from |
| --- | --- | --- |
| Supabase | not connected: demo mode (mock data in memory); a local Supabase in Docker is optional, only to test the `supabase` driver | 002, 007 (auth) |
| Cloudflare R2 | not connected | 003 |
| Cloudflare Turnstile | not connected — the check passes in fixture mode, no widget | 006 |
| Plektan | not connected — fixtures; 003 sync is ready, needs the API key and `PLEKTAN_*_ID`; leads are `skipped` until the key exists (local: `PLEKTAN_LEADS_FIXTURE`) | 003, 006 |
| Telegram bot | not connected — the channel is `skipped` (local: `TELEGRAM_FIXTURE`) | 006 |
| LLM | not connected — fixture assistant (scripted, answers without a key); set `LLM_API_KEY` (+ optional `LLM_MODEL`, default `gpt-4o-mini`) | 010 |

## Payload CMS (spec 022, in progress)

Needs Node 24.22 or newer. The CMS is at `/cms`, next to the current admin at `/admin`.

| Variable | What |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Empty = the SQLite demo (`.data/payload.db`; `/tmp` on Vercel), which signs in as the demo admin by itself: **never deploy a real site without `DATABASE_URL`** |
| `PAYLOAD_SECRET` | long random value (`openssl rand -hex 32`) that signs CMS sessions. Required with `DATABASE_URL` (the build fails without it); the demo falls back to a fixed dev secret. Server only |

The public site, the lead forms, the assistant, the retry cron and the Plektan sync work with `DATA_DRIVER=payload`; the own `/admin` moves to the CMS in slice 5.

### Cron on `payload`

The routes under `/api/cron/` answer only to `Authorization: Bearer <CRON_SECRET>` (empty secret = every call is refused):

| Route | What it does | How often |
| --- | --- | --- |
| `POST /api/cron/leads` | retries lead deliveries to Plektan and Telegram | every 30 minutes |
| `POST /api/cron/sync` (`?full=1`) | Plektan sync inside the app; does nothing without `PLEKTAN_API_KEY`, answers 409 while a run is going | every 30 minutes, `full=1` at night |
| `POST /api/cron/assistant` | deletes assistant chats older than 30 days | nightly |

**Development:** an external scheduler, `.github/workflows/sync.yml` (its `leads` and `assistant-cleanup` jobs call the routes; its `sync` job runs `pnpm sync` on the runner). For `payload` set the repository variable `DATA_DRIVER=payload`, the secrets `DATABASE_URL` and `PAYLOAD_SECRET`, and all the `R2_*` values: the runner's disk is thrown away, so photos must go to R2.

**Production (HostPro VPS, spec 023):** the host's own cron calls the app on the server itself (not through Cloudflare, which cuts a request off after 100 s). Keep the secret in a root-only file, for example `/etc/diplomathall.cron.env` with `CRON_SECRET=...`, and add to `crontab -e` (server time):

```cron
*/30 * * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/leads > /dev/null
10,40 7-21 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST --max-time 5400 -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/sync > /dev/null
0 3 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST --max-time 5400 -H "Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:3000/api/cron/sync?full=1" > /dev/null
30 3 * * *  . /etc/diplomathall.cron.env && curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/assistant > /dev/null
```

Then leave the repository secrets `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL` and `PLEKTAN_API_KEY` of the GitHub workflow empty (its jobs skip themselves), so nothing runs twice.

With Postgres: a production server applies the committed migrations (`src/migrations/`) on start; for development run `pnpm payload migrate` once and after pulling new ones. Then open `/cms` and create the first user (it becomes the admin).

## Site URL

Set `NEXT_PUBLIC_SITE_URL` to the production domain (for example `https://diplomathall.example`, no trailing path) in Cloudflare, for **build and runtime** (`NEXT_PUBLIC_*` are inlined at build time). It sets `metadataBase` and canonical URLs. Empty means `http://localhost:3000` in `pnpm dev`. A production build (`pnpm build`) on the `demo` driver warns and uses localhost; on the `supabase` driver it fails with a clear error if the value is empty or not a valid URL. For a local `supabase` build without a domain put `SEO_ALLOW_LOCALHOST=1` in `.env.local` (never in Cloudflare).

## Agency phone

Set `NEXT_PUBLIC_AGENCY_PHONE` to the agency number in E.164 (`+380` and 9 digits, for example `+380671234567`) as a **build** variable (and in `.env.local` to try it locally). It is the only place the site reads the phone from (`src/constants/contacts.ts`): the header, footer, contacts page, mobile menu, JSON-LD, the Viber link and the fallback on property pages all follow it, shown as `+380 67 123 45 67`. Empty or not a Ukrainian number = the mock `+380 00 000 00 01`. `NEXT_PUBLIC_*` is inlined at build time, so a new number needs a rebuild and redeploy.

## Supabase

### 1. Project
- Create the project in the **client's** Supabase account (Pro plan), region close to Ukraine (Frankfurt, `eu-central-1`).
- Save the database password somewhere safe (it's needed for `db push`).

### 2. Keys
From Project Settings → API:

| Variable | Where it goes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local`, host env (build **and** runtime: `NEXT_PUBLIC_*` are inlined at build time) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local`, host runtime secret only. Never in the browser, never committed |

### 3. Apply migrations
From the repo root, on the branch that has been merged into `main`:

```sh
pnpm exec supabase login
pnpm exec supabase link --project-ref <project-ref>
pnpm exec supabase db push --dry-run   # check the list below matches
pnpm exec supabase db push
```

**Don't seed production.** `supabase/seed.sql` is local demo data; `db push` doesn't run it.

Migrations to apply (in order; add new ones here when a spec adds them):

| Migration | Spec | Applied |
| --- | --- | --- |
| `20261028120000_properties.sql` | 002 | [ ] |
| `20261028130000_leads_pages_settings.sql` | 002 | [ ] |
| `20261028140000_hide_private_property_columns.sql` | 003 | [ ] |
| `20261028150000_property_hidden_at.sql` | 005 | [ ] |
| `20261028160000_lead_retry.sql` | 006 | [ ] |
| `20261028170000_admins.sql` | 007 | [ ] |
| `20261029120000_admin_properties.sql` | 008 | [ ] |
| `20261029130000_pages_noindex.sql` | 009 | [ ] |
| `20261029140000_pages_is_draft.sql` | 009 | [ ] |
| `20261029150000_ai_assistant.sql` | 010 | [ ] |
| `20261104120000_ai_limits.sql` | 010 | [ ] |
| `20261105120000_blog.sql` | 015 | [ ] |
| `20261112120000_leads_telegram_alerted_at.sql` | 017 | [ ] |
| `20261115120000_property_exclusive.sql` | 021 | [ ] |
| `20261217120000_favorites.sql` | 019 | [ ] |

### 4. Check
- Dashboard → Advisors → Security: no "RLS disabled" warnings.
- Table editor: `settings` has exactly one row; `properties_source` is `plektan` (switch to `admin` if the agency won't use Plektan).
- Set real exchange rates in `settings.exchange_rates` (UAH and EUR per 1 USD) until the admin can edit them (008).

### 5. Later
- Types: `src/lib/supabase/database.types.ts` is generated from the local DB (`pnpm db:types`); it matches production as long as every migration is applied.

## Admin (spec 007)

Email + password sign-in; no SMTP needed. On the demo driver sign-in is one click and needs no account. On a **local** Supabase the seed creates `demo@example.com` / `admin12345` (an admin) and a non-admin `user@example.com` / `user12345`; they exist only in `supabase/seed.sql`, which is never run in production.

### Auth settings (Supabase dashboard)
- Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". Keep the **Email** provider on with password sign-in.
  - **Changes when visitor accounts are on (spec 019):** Google creates the visitor's account on the first sign-in, and that needs sign-ups **on** globally. Then turn on "Confirm email" (Authentication → Sign In / Providers → Email): no mail service sends the confirmation, so an email sign-up through the public API can never sign in. Admins are created as below with "Auto Confirm User". The Google provider steps come with the sign-in itself (spec 019, slice 2).
- Authentication → URL Configuration: Site URL = the production domain; Redirect URLs = the production domain and `http://localhost:3000`.

### Add an admin
1. Authentication → Users → Add user → Create new user: email + password, tick "Auto Confirm User".
2. SQL editor:
   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'person@example.com';
   ```
To remove access: `delete from public.admins where email = '...';`. Password reset: Authentication → Users → the user → Send password recovery, or set a new password there.

## Visitor accounts: sign in with Google (spec 019)

Visitors sign in with Google in one click; their saved properties («Обране») then follow them to every device. It is optional: with `NEXT_PUBLIC_ACCOUNTS=off` (or empty on the `supabase` driver) there is no sign-in entry anywhere, `/sign-in` and `/account` are 404 and favourites stay in the browser. On the **demo driver** it works with no setup: «Увійти через Google» opens a stub consent page (`/demo/google`), and accounts live in memory like the rest of the demo. No mail service is needed: Google has verified the address, there are no passwords.

### 1. Migration
Apply `20261217120000_favorites.sql` (table above). It creates `favorites` with row-level security (a user sees and changes only their own rows; nothing for anonymous callers) and a trigger that caps a user at 100 saved properties.

### 2. Google Cloud (console.cloud.google.com)
1. Create a project (or use the one you already have) → **APIs & Services → OAuth consent screen**: user type **External**; app name «Diplomat Hall»; logo; support email; **Authorized domains**: the site's domain and `supabase.co`; **Application home page** = the site; **Privacy policy** = `https://<site>/privacy`.
2. Scopes: only `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (the defaults; nothing sensitive, so no Google verification is needed except to show the logo).
3. **Publish the app** (Publishing status: In production). While it is in «Testing», only listed test users can sign in.
4. **Credentials → Create credentials → OAuth client ID → Web application**:
   - **Authorized JavaScript origins:** `https://<site>` and, for local tests, `http://localhost:3000`.
   - **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback` (the Supabase project's URL, Settings → API → Project URL, plus `/auth/v1/callback`) and, for the local Supabase, `http://127.0.0.1:54321/auth/v1/callback`.
5. Copy the **Client ID** and **Client secret**.

### 3. Supabase dashboard (production)
- Authentication → Sign In / Providers → **Google**: enable, paste the Client ID and the Client secret. Leave «Skip nonce checks» off and «Allow users without an email» off.
- Authentication → Sign In / Providers → **Email → Confirm email: on**, and **Allow new users to sign up: on**. (Google creates the visitor's account on the first sign-in, which needs sign-ups on. An email sign-up through the public API then can never sign in, because the confirmation is never sent. Admins are still created by hand with «Auto Confirm User».)
- Authentication → URL Configuration: **Site URL** = `https://<site>`; **Redirect URLs** = `https://<site>/auth/callback` (and `http://localhost:3000/auth/callback` for local work). The redirect list is exact, not a pattern.

### 4. Env
- `NEXT_PUBLIC_ACCOUNTS=google` in production (it is inlined at build time: rebuild after a change).
- `NEXT_PUBLIC_SITE_URL=https://<site>` must be set: the OAuth redirect is built from it, never from the request's `Host` header.
- Only to try the real Google flow against the **local** Supabase: `SUPABASE_AUTH_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_GOOGLE_SECRET` in the shell that runs `supabase start` (`supabase/config.toml` reads them; unset, the stack still starts). Then `DATA_DRIVER=supabase`, `NEXT_PUBLIC_ACCOUNTS=google` and the local Supabase keys in `.env.local`.

### 5. Things to know
- Google's consent screen names the Supabase domain (`<project-ref>.supabase.co`), not the site, unless you buy a Supabase **custom domain** (paid add-on). The app name and logo come from the Google consent screen.
- **Preview deployments** (branch URLs): signing in there sends the visitor back to the production domain, where the sign-in cookie doesn't exist, so it fails; Supabase also only redirects to the URLs listed above. Test Google sign-in on the production domain or on localhost; previews browse as anonymous visitors.
- In-app browsers (Instagram, Facebook, Telegram, TikTok): Google refuses OAuth there, so `/sign-in` shows «Відкрийте сайт у звичайному браузері» instead of the button. Telegram's own browser often can't be told apart; a visitor there who signs in anyway sees Google's error.
- A visitor deleting their account (`/account`) removes the user and their saved properties; leads they sent stay (they aren't linked to the account). An admin's account can't be deleted from `/account`.

## Leads: Telegram, Turnstile, Plektan (spec 006)

A lead is always saved in Supabase first. Then, after the response, it goes to Plektan (`addAdvert`) and to the managers' Telegram chat. A channel whose keys are empty is marked `skipped` (never a fake `sent`). For local work `PLEKTAN_LEADS_FIXTURE=ok|fail` and `TELEGRAM_FIXTURE=ok|fail` switch on a fake transport per channel; never set them in production.

### Telegram
1. In Telegram, open @BotFather → `/newbot` → pick a name and a username → copy the **bot token**.
2. Create a group with the managers and add the bot to it (and give it permission to write).
3. Get the chat id: send any message in the group, open `https://api.telegram.org/bot<token>/getUpdates` in a browser and read `message.chat.id` (a negative number for groups, for example `-1001234567890`).
4. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_MANAGER_CHAT_ID` as **runtime secrets** in Cloudflare (and in `.env.local` to try it locally). Both must be set, otherwise the channel is `skipped`.

### Leads that arrived before a channel was connected
A lead saved while a channel was off keeps that channel `skipped`. Once the keys are set, the retry cron (every 30 minutes) moves `skipped` back to `pending` for leads younger than 7 days and sends them in the same run; nothing is sent twice, and the two channels are independent. Older leads stay `skipped`: open the lead in the admin and press «Надіслати» for that channel (one attempt, any age). While a channel is still off nothing changes and no attempt is counted.

### Turnstile
1. Cloudflare dashboard → Turnstile → Add site → the production domain (add `localhost` only if you want to test the real widget locally).
2. `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: Cloudflare **build and runtime** (`NEXT_PUBLIC_*` is inlined at build time). Empty = the forms show no widget.
3. `TURNSTILE_SECRET_KEY`: Cloudflare **runtime secret**. Empty = the server check always passes (fixture), so never leave it empty in production.

### AI assistant limits (spec 010 slice 4)
1. Apply `20261104120000_ai_limits.sql` (the monthly spend counter `ai_usage`, message dedupe, IP index).
2. `ASSISTANT_IP_SALT`: Cloudflare **runtime secret**, a long random value (for example `openssl rand -hex 32`). Visitor IPs are stored only as a salted hash; empty = a fixed dev salt, so never leave it empty in production. Changing it resets everyone's rate-limit history.
3. Budget and limits (optional, runtime variables): `LLM_MONTHLY_BUDGET_USD` (20), `ASSISTANT_RATE_LIMIT` (20) per `ASSISTANT_RATE_WINDOW_MIN` (10), `ASSISTANT_CONVERSATION_LIMIT` (30). Prices live in `src/lib/llm/pricing.ts`; update them if OpenAI changes prices or you switch `LLM_MODEL`.
4. Also set a hard monthly limit in the OpenAI dashboard (Settings → Limits): the in-app cap is an estimate from token usage.
5. Turnstile (above) protects the first message of each chat; with an empty `TURNSTILE_SECRET_KEY` the check passes.
6. Cleanup: the `assistant-cleanup` job in `.github/workflows/sync.yml` calls `/api/cron/assistant` nightly (and on manual run) and deletes chats older than 30 days; leads are kept. Needs `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL` like the `leads` job.

### Plektan leads
Leads use the same `PLEKTAN_API_KEY` as the sync; set it as a **runtime secret** in Cloudflare too (the sync only has it in GitHub Actions). Before launch, confirm with Plektan that regular buy / rent requests without an email are accepted from the site (the quick request needs an email).

## Admin photos: R2 (spec 008 slice 4)

The admin uploads photos through `POST /api/admin/photos`, which writes to R2 with the S3 API (`R2_*`, the same as `pnpm sync`); without all four values `src/lib/r2` writes to `public/r2-local/` (fixture mode).

1. Create the R2 bucket (the same one the sync writes to) and enable its public access / custom domain.
2. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` as server **runtime secrets**.
3. Set `NEXT_PUBLIC_R2_PUBLIC_URL` (the bucket's public base URL) as a **build** variable too, since it is inlined into the client bundle; without it the site links photos to `/r2-local/...`.

## Plektan sync (GitHub Actions)

`.github/workflows/sync.yml` runs `pnpm sync` (spec 003): incremental every 30 minutes 07:00-22:00 Kyiv time, a full sync nightly, and on demand. It writes to Supabase directly and then calls `/api/cron/revalidate` on the site to refresh the cache. Without `PLEKTAN_API_KEY` the job exits early with a notice (fixtures are never synced into production).

The same workflow has a separate `leads` job that runs on every schedule: it calls `/api/cron/leads` to retry failed lead deliveries to Plektan and Telegram (up to 5 attempts, after 5 min, 15 min, 1 h, 3 h) and to pick up leads whose first delivery was lost. After the 5th failed Plektan attempt, or the 5th failed Telegram attempt, the manager gets one Telegram alert with the name and phone and a link to the lead in the admin (one message when both channels gave up; a Telegram alert goes out once Telegram works again, and is repeated by the next run if sending it fails). The alert is sent only while Telegram is on. It needs `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL` (below) and runs even when `PLEKTAN_API_KEY` is empty; without those two it is skipped with a notice.

### Repo secrets
GitHub → repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Where the value comes from |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (same values as in Cloudflare) |
| `PLEKTAN_API_KEY` | from the agency (Plektan account); empty = the job is skipped |
| `PLEKTAN_COUNTRY_ID`, `PLEKTAN_REGION_ID`, `PLEKTAN_LOCALITY_ID` | Plektan geography ids of the agency's area; `search` needs a geography. Empty ones are left out of the request |
| `CRON_SECRET` | any long random string (for example `openssl rand -hex 32`); the **same** value must be set as a runtime secret in Cloudflare, where `/api/cron/revalidate` checks it |
| `NEXT_PUBLIC_SITE_URL` | the production domain, for example `https://diplomathall.example`; the script posts the cache purge to it |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `NEXT_PUBLIC_R2_PUBLIC_URL` | Cloudflare R2 (used by the photo step, spec 003 slice 4) |
| `GEOCODER_CONTACT_EMAIL` | a real, monitored email for Nominatim's User-Agent (usage policy: max 1 request/s, identify yourself); empty = fixture mode with fake coordinates, so never leave it empty in production. Coordinates are rounded to ~100 m. Wherever coordinates or a map are shown (spec 005) the page must carry the attribution "© OpenStreetMap contributors" |

### Run it by hand
Actions → "Plektan sync" → Run workflow (tick **full** for a full sync). The same works locally: `pnpm sync`, `pnpm sync --full`, with flags `--no-revalidate` and `--force-hide` (hide vanished properties even when the safety guard refuses: it refuses if the result is empty or fewer than half of the published Plektan properties would remain).

Guard: with the `supabase` or `payload` driver and an empty `PLEKTAN_API_KEY`, `pnpm sync` stops with exit code 1 and writes nothing, because the Plektan client would fall back to fixtures and insert fake listings. To sync fixtures on purpose into a development database, run `pnpm sync --fixtures`. With a key set the flag is rejected (exit code 2), so it can't linger in a real command. The in-memory demo driver is unaffected (it prints a notice and exits 0).

### First real run
1. Check `PLEKTAN_COUNTRY_ID` / `PLEKTAN_REGION_ID` / `PLEKTAN_LOCALITY_ID` against the Plektan account.
2. Make sure `settings.properties_source` is `plektan` and the migration above is applied.
3. Run **full** by hand once and read the summary (`added`, `updated`, `hidden`, `unchanged`, `skipped`, `failed`) before leaving the schedule on.

### Actions minutes
On a private repo the free plan gives 2000 minutes a month. About 34 incremental runs a day plus a nightly full sync come to roughly 1000 minutes (every run is billed in whole minutes); watch Settings → Billing, and make the interval longer in `sync.yml` if needed.
