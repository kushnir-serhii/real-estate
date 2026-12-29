# 022 — Stack move: Payload CMS + Postgres on a plain Node server

**Status:** done · **Depends on:** 021 · **Route(s):** `/admin` (Payload), all public routes unchanged

> **Approved 2026-12-28** (the client made the first payment: HostPro + its Postgres is the production stack). Production hosting is a HostPro VPS: [023](023-hostpro-vps.md) (Railway is dropped, the file name is kept so links don't break). Supabase is removed completely: code, dependencies, migrations, `supabase/`, CI steps and docs. Development database: the Neon project «Diplomat Hall» (`steep-mouse-84063882`, linked with `neon init`, env in `.env.local`), for development and tests only.

## Goal
The site runs as one Node service (Next.js + Payload CMS) with its own Postgres, in production on a HostPro VPS (023), and Cloudflare stays in front for photos (R2), WAF, DDoS protection and admin access. Admins get a ready-made CMS (users, roles, drafts, media, blog, SEO pages) instead of our own admin, so each agency built from the template costs less code to maintain. Visitors see the same site.

Why (stack review, 2026-11-16):
- A ready CMS replaces the custom admin, auth and roles we would otherwise maintain per client; the blog and future content types become collections.
- A plain Node server removes the Workers limits (bundle size, CPU time, no `sharp`) and the OpenNext layer; long Plektan syncs and Payload run as is.

## Stages
1. **Development (free tiers only):** Vercel Hobby (app) + Neon Free (Postgres, a branch per preview deploy) + Cloudflare Free (R2, Turnstile, Image Transformations). Cloudflare DNS stays *DNS only* in front of Vercel (Vercel doesn't support a proxy in front); WAF and Access come with stage 2.
   - Vercel Hobby is for non-commercial use: fine for development and demos to the client, not for the client's live site.
   - Hobby cron runs at most once a day: the Plektan sync and lead retries are triggered by an external scheduler (GitHub Actions or a Cloudflare Worker cron) calling `/api/cron/*` with a secret.
   - Neon Free: compute sleeps when idle and has a monthly compute-hour cap; acceptable for development.
2. **Production:** HostPro VPS (app + Postgres in Docker Compose) with Cloudflare proxied in front, see [023](023-hostpro-vps.md). The app code doesn't change between stages; 023 adds the image, deploy and server setup.

**Portability rule (both stages):** the code stays host-agnostic: Node runtime only, no `@vercel/*` packages, no Vercel Blob / KV / Edge Config, no `vercel.json` crons the app depends on; storage is R2 through the S3 API, the database is any Postgres behind `DATABASE_URL`, images go through the Cloudflare loader (not Vercel image optimization).

## Scope
- In:
  - Payload 3 (≥ 3.73, needs Next ≥ 16.2) inside the Next app. **Postgres is the one real database** everywhere: production, previews and local development (a Neon branch). SQLite only for the offline demo, so a fresh clone still runs with no Docker, keys or network.
    - Why: SQLite and Postgres need two separate Drizzle migration sets and behave differently in SQL (JSON, case sensitivity in `like`, types). Only Postgres migrations are generated and committed; the SQLite demo uses Payload's schema push, no migrations.
    - Driver contract tests run on Postgres in CI (a Postgres service container in GitHub Actions or a throwaway Neon branch); the SQLite demo gets a smoke test only.
  - Collections mirroring today's data: properties, media (photos, S3 adapter → R2), agents, leads, pages + SEO, settings, posts (blog), `users` (realtors and admins, roles) and `customers` (visitor accounts with saved properties, never admin access).
  - The `src/lib/db/` facades reimplemented on the Payload Local API; public pages and components don't change.
  - Leads pipeline (store first → Plektan `addAdvert` → Telegram, retries) and Plektan sync writing through the Local API; the «one source of truth» setting kept.
  - Hosting in two stages (see «Stages»): Vercel + Neon on free tiers during development, then a HostPro VPS for production (023); cron endpoints `/api/cron/*` protected by a secret and called by an external scheduler.
  - App side of the Cloudflare protection: origin header and Access JWT checks, image resizing via Cloudflare Image Transformations or sizes made on upload (not `next/image` on the server).
  - Removing the Supabase driver, Supabase Auth, the own admin and OpenNext/wrangler once Payload covers them.
  - Docs: `CLAUDE.md`, `docs/product.md`, `docs/setup.md`, `docs/conventions.md`, `docs/diagrams.md`.
- Out:
  - Production server, deploy, Cloudflare rules, backups and monitoring: [023](023-hostpro-vps.md).
  - Caching HTML in Cloudflare with purge from Payload hooks (later, only if traffic needs it).
  - Real Google sign-in for visitors on Payload auth: spec 024 (the `customers` collection and favorites are in this spec).
  - Any change to the public design or routes.

## Data
- Payload collections and migrations (Drizzle, generated by Payload) replace `supabase/migrations/` and RLS; access control moves to Payload `access` functions (public: published properties and posts only; leads: admins only). In production the database is reachable only inside the server's Docker network.
- Seed: the typed demo seed in `src/lib/demo/seed/` loads into Payload (SQLite locally, Postgres on a fresh deploy); `supabase/seed.sql` and `pnpm seed:sql` go away.
- Photos: Payload media → R2 through `@payloadcms/storage-s3`; existing R2 keys are kept where possible.
- External clients (`src/lib/plektan`, `telegram`, `llm`, `geocode`, `turnstile`) keep their fixture modes unchanged.

## Slices

### [x] 1. Payload in the app, SQLite locally
- **Build:** add Payload with the SQLite adapter for dev/demo and the Postgres adapter behind `DATABASE_URL`; admin users collection with roles; Payload admin mounted at a temporary path (`/cms`) next to the current admin.
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [x] `pnpm install && pnpm dev` works with no env, Docker or network; `/cms` opens with a seeded demo admin.
  - [x] typecheck, lint, test and build green.

### [x] 2. Collections and seed
- **Build:** properties, media (→ R2, local files in demo), agents, leads, pages + SEO, settings, posts, `customers` (+ their saved properties); access rules; the demo seed loads into Payload.
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [x] every field the site reads today exists in a collection; seed loads with no errors.
  - [x] anonymous Local/REST access returns only published properties and posts; leads need an admin.
  - [x] a `customers` user can't open `/admin` and sees only their own saved properties.

### [x] 3. Facades on the Local API
- **Build:** a `payload` driver behind `src/lib/db/`; the existing driver contract tests run against it.
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [x] driver contract tests pass for `payload`; public pages render the same (UI check).

### [x] 4. Leads and Plektan sync on Payload
- **Build:** lead pipeline and sync write through the Local API; cron endpoints protected by a secret, called by an external scheduler in development and by host cron in production.
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [x] a lead is stored before Plektan and Telegram are called; failures are recorded and retried (fixture mode).
  - [x] sync in fixture mode creates, updates and hides properties; photos land in storage.

### [x] 5. Payload admin replaces the own admin
- **Build:** custom views where the stock admin falls short (lead filters and statuses, photo ordering); Payload admin moves to `/admin`; the old admin, Supabase Auth and the Supabase driver are removed.
- **Agent:** designer + backend · **Model:** sonnet
- **Accept:**
  - [x] an admin can do everything specs 007, 008, 009 and 015 allow, in Payload.
  - [x] no forgot-password link or endpoint (403); an admin can set a new password for a realtor, a realtor can change their own.
  - [x] no Supabase code, dependency, migration or CI step left; the in-memory demo driver is gone too (doc mentions: slice 7).

### [x] 6. Development hosting: Vercel + Neon (free tiers)
- **Build:** OpenNext and wrangler removed; the app deploys to Vercel Hobby against Neon Free (Neon–Vercel integration: a database branch per preview deploy); external scheduler (GitHub Actions or a Cloudflare Worker cron) for `/api/cron/*`; env list for this stage in `docs/setup.md`.
- **Agent:** backend · **Model:** sonnet
- **Accept:**
  - [x] `pnpm build && pnpm start` serves the site against Postgres locally.
  - [x] no `@vercel/*` dependency or Vercel-only API in the code (portability rule).
  - [x] `docs/setup.md` lists every Vercel/Neon/Cloudflare variable and the cron setup.

### [x] 7. App side of the Cloudflare protection + docs
- **Build:**
  - Image loader for Cloudflare Image Transformations (or sizes on upload).
  - **Origin lock (Cloudflare can't be bypassed).** The server side (firewall, Transform Rule, WAF, Access application) is 023 slice 3; the app checks:
    - Next middleware rejects (403) any request without the right `X-Origin-Auth: <ORIGIN_SECRET>` header (added by a Cloudflare Transform Rule); exceptions: the health check path (returns only its status) and cron calls from the server itself carrying `CRON_SECRET`. The check is switched off by env in development, where Cloudflare doesn't proxy;
    - for `/admin` and `/api/admin/*` the middleware also verifies the `Cf-Access-Jwt-Assertion` JWT (signature against the team's Access certs, `aud` = the Access app), on top of Payload's own login.
  - `docs/setup.md`: the new env vars and how to rotate `ORIGIN_SECRET`.
  - Update `CLAUDE.md`, `product.md`, `conventions.md`, `diagrams.md`.
- **Agent:** backend · **Model:** sonnet (docs: haiku)
- **Accept:**
  - [x] a request to the origin without the secret header gets 403; with it, the site works.
  - [x] `/admin` without a valid Access JWT gets 403 even with the origin header; unit tests cover valid, expired and wrong-`aud` tokens.
  - [x] health check and cron calls still work.
  - [x] Core Web Vitals stay green (`pnpm perf`), images served resized.
  - [x] docs describe the new stack only, with no Supabase mention (incl. `CLAUDE.md`, `README.md`, `.claude/agents/*`, `docs/process.md` safety rules, `conventions.md` `/cms` paths); `pnpm diagrams` has no drift.

## Known risks
- Backups exist only in production (023). Development data on Neon Free is disposable.
- Payload versions are tied to Next versions: upgrades go together.

## External needs
- Development: Vercel Hobby and Neon Free accounts (developer-owned is fine), Cloudflare Free for R2 and Turnstile.
- Production: see 023; R2 bucket and keys, Cloudflare Access policy for admins.

## Open questions
- R2 uploads get no long `Cache-Control` from the storage adapter: a Cloudflare Cache Rule on the R2 domain sets it (023). Draft property photos served by the app are `public` like the public R2 bucket (random URLs); accepted unless a client needs private drafts.
- `/api/demo/reset` is not behind Access (demo only, staff login required). `HEAD` on a Payload file answers 404 (only `GET` is routed). A refused forwarded admin server action logs a harmless `Error: aborted` from Next.
- Vercel limits request bodies to 4.5 MB, so most phone photos fail to upload on the Vercel stage (not on HostPro). **Accepted (2026-12-28)** for development; no client uploads.
- Previews and the stable Vercel site share one R2 bucket if given the same keys. **Accepted (2026-12-28):** development only.
- 023: a Docker image built without `DATABASE_URL` would prerender demo pages. **Decided (2026-12-28):** no prerender in the image build, pages render from the VPS database on first request (023 slice 2).
- Admin details (5b): Payload's small buttons get 44px only on touch screens (`pointer: coarse`); demo reset takes 10–13 s in dev (check on a production build).
- **Decided in 5a (confirmed by the user 2026-12-28):** only `admin` deletes, and only never-published drafts in admin mode; exchange rates and the source switch are admin-only; leads are read-only for staff; photos removed from a property or post are deleted; uploads ≤ 30 MB with randomised names; `slug` (once published), computed prices and sync columns are server-only.
- HEIC photos aren't converted on the server (the old client-side resize is gone); R2 uploads' `Cache-Control` unchecked; CI job `payload-database` is now `database` (check branch protection; GitHub `DATA_DRIVER` variable and Supabase secrets are obsolete).
- Agent photos from sync still go through `src/lib/r2` (local fallback `public/r2-local`, not served by `next start` when added after the build): slice 5 makes them a Payload upload.
- The sync saves its cursor with a normal settings save; an admin saving settings in the same instant could overwrite it. Low risk; a column-only update like the lead deliveries would close it.
- Without R2 public URLs, `og:image` and photos are served under `/api/cms/*/file/`, which `robots.txt` disallows (`/api/`). Slice 7: allow `/api/cms/*/file/` for crawlers, and set `Cache-Control` on Payload's local file responses if production ever serves photos without R2.
- Catalog sorting is done in code (Payload can't sort «nulls last»): fine for thousands of listings, revisit at hundreds of thousands.
- Not enforced in the CMS yet (slices 3–5): the «source of truth» mode, `price_usd` / `price_per_m2` on edit, recomputing prices when rates change, atomic AI usage counting, the `post-schemas.ts` limits; the 7-day sold window (anonymous reads are published only, the facade adds the window with `overrideAccess`).
- Staff and customers share Payload's `payload-token` cookie: signing in as one replaces the other in the same browser (024).
- Email adapter for Payload (password reset for staff, later visitor mail): none is set yet, so Payload warns at start and reset mails go nowhere. **Decided (2026-12-28, revised):** no mail service for now. Visitors sign in with Google only (024); staff sign in with a password, and an admin sets a new one in the CMS when a realtor forgets it. Slice 5 hides «Забули пароль?» and turns Payload's forgot-password endpoint off (403), so no mail is ever attempted; the start-up warning about the missing email adapter is acceptable.
- Slice 6: `drizzle-kit` (the SQLite schema push of the demo) may be missing from the Vercel server file trace; check `outputFileTracingIncludes` when the Vercel demo moves.
- **Decided (2026-12-28):**
  - **Two kinds of users, two Payload auth collections.** `users`: realtors and admins, the only ones who can open `/admin` (roles `admin` = everything; `realtor` = leads, properties, posts, no users or settings). `customers`: site visitors with a personal account (saved properties on every device); `access.admin` is always false for them, they can never open the admin. A visitor who isn't signed in keeps saved properties in the browser only; after sign-in the browser list is merged into the account in the database (as in 019).
  - **Real Google sign-in on Payload is a separate spec (024).** In 022 the `customers` collection and the favorites move to Payload, and the demo keeps the stub Google consent page; on Postgres accounts stay `NEXT_PUBLIC_ACCOUNTS=off` until 024.
  - **Demo mode = Payload on SQLite** (not the in-memory store): a SQLite file seeded from `src/lib/demo/seed/` on start, re-seeded by «Скинути демо-дані». One data driver (`payload`) is left; only the database adapter differs (`DATABASE_URL` set → Postgres, else SQLite). The in-memory demo driver goes away with the Supabase driver in slice 5. On Vercel without a database the file sits in `/tmp` (per instance, may reset); a stable demo uses Neon.
  - **Libraries approved:** `payload`, `@payloadcms/next`, `@payloadcms/db-postgres`, `@payloadcms/db-sqlite`, `@payloadcms/storage-s3`, `@payloadcms/translations`, `graphql` (Payload peer dependency), `sharp` (Payload image sizes; prebuilt for Linux in the HostPro Docker image), `jose` (Access JWT, slice 7). Added by `neon init`: `@neon/config`, `@neon/env` (`neon.ts`).
  - **Node ≥ 24.22** (Payload 3.97 engines); local Node updated to 24.24.0.
  - **Blog body stays Markdown**, edited with the existing TipTap editor as a custom Payload field (no Lexical, no content format change).
  - **Admin in Ukrainian** (Payload's built-in `uk` translation + our labels). Everything the own admin does is kept: lead filters and statuses, photo order, the «source of truth» setting, page SEO, blog, «Скинути демо-дані», one-click demo sign-in.
  - **No Supabase data move script:** no client is live on Supabase.
  - **CI:** database tests run on a Postgres service container; `pnpm smoke` runs on `next start` (no Worker build).

## Log
| Date | Slice | Result | Notes / files |
| --- | --- | --- | --- |
| 2026-11-16 | — | spec drafted | stack review; on hold until the client approves |
| 2026-11-16 | — | stages added | development on Vercel Hobby + Neon Free + Cloudflare Free; production on Railway; portability rule |
| 2026-11-16 | — | review fixes | origin lock against Cloudflare bypass (slice 7), SSL Full not Strict, Railway backups are Pro-only, Postgres everywhere with SQLite only for the offline demo |
| 2026-12-17 | — | Railway dropped, production is HostPro (023) | slice 6b deleted: replaced by spec 023; slice 7 keeps only the app side, the server and Cloudflare setup is 023 slice 3; the Railway backup scheme removed (backups are 023 slice 4) |
| 2026-12-28 | — | approved, `ready` | answers recorded under «Open questions»: two user collections, Google sign-in moved to 024, demo on Payload + SQLite, Supabase removed completely, Neon project linked for development |
| 2026-12-28 | 1 | done | Payload 3.97 at `/cms` (REST `/api/cms`, GraphQL off), SQLite demo (schema push on start, demo admin prefilled, one click) / Postgres + migrations when `DATABASE_URL` is set (initial migration applied to the Neon dev DB); `users` with roles `admin`/`realtor`; app moved under `src/app/(app)/` + `(payload)/` root layouts; OpenNext, wrangler and the R2 Worker binding removed already here (Payload can't run on Workers; CI builds and smokes `next start`); `"type": "module"`, `engines` Node ≥ 24.22, audit overrides `dompurify`, `@esbuild-kit/core-utils>esbuild`. First-load JS `/` +3.7 KB gz (Next error UI chunk of two root layouts) |
| 2026-12-28 | 2 | done | collections `properties`, `property-photos` (WebP `w480/w960/w1600` on upload), `agents`, `leads`, `ai-conversations`, `ai-messages`, `ai-usage`, `posts`, `post-covers`, `pages`, `users`, `customers` (`access.admin` false, own `first-register` blocked), `favorites` (separate collection, unique pair, max 100), `settings` global; uuid ids; access mirrors RLS (private `raw`/`house`/`agent` staff-only); R2 via `@payloadcms/storage-s3` when `R2_*` is set, else local `.data/media`; seed loader (SQLite on start, `pnpm payload:seed` on Postgres, run on Neon dev); migration `20261228_132906_collections` (casts to uuid hand-fixed before first apply) |
| 2026-12-28 | 3 | done | `DATA_DRIVER=payload` (third driver, default unchanged until slice 5) in `src/lib/db/payload/`: properties, posts, pages, agents, settings, assistant storage, favorites, visitors (demo stub Google on `customers`); not-yet-ported functions throw (lead writes, sync: slice 4; own admin: slice 5); revalidate hooks on CMS edits; contract suites on SQLite always and on Postgres with `PAYLOAD_CONTRACT_DB=postgres` (CI job `payload-database`, `postgres:18`); public HTML identical to `demo` except photo URLs (`/api/cms/.../file/`, plus `srcset`); UI check 62 passed on `payload`; accounts forced off on Postgres until 024; first-load JS unchanged |
| 2026-12-28 | 4 | done | lead writes, deliveries (column-only updates, so the two channels don't overwrite each other), retries, sync upserts/hide/photos and AI usage on `payload`; sync moved behind a data driver (`src/lib/db/sync.ts`, Supabase path moved too, typecheck only); new `POST /api/cron/sync` for host cron (409 while running); `pnpm sync --fixtures` works on the SQLite demo; checked end to end: forms → `failed/1` → cron → `sent/2`, cron 401 without secret, sync fixture runs on SQLite and Neon dev |
| 2026-12-28 | 5 (5a) | backend half done | Payload admin at `/admin` (`/cms` → 308); own admin, `/api/admin/*`, Supabase (code, `supabase/`, packages, CI job, env, build guard), in-memory demo driver, `src/lib/r2` and `@aws-sdk/client-s3` removed; `payload` is the only driver (SQLite without `DATABASE_URL`); admin rules of 007/008/009/015 as Payload hooks/validation with tests (source mode, prices + recompute on new rates, publish checks, limits); agent photos are a Payload upload (migrations `agent_photos`, `drop_agent_photo_url`, applied to Neon dev); forgot/reset password 403; demo reset endpoint; first-load JS `/` 234.5 → 230.6 KB. Old admin UI pieces moved to `src/features/cms/` for 5b. Doc mentions of Supabase: slice 7 |
| 2026-12-28 | 5 (5b) | done | admin UI in Payload: leads list filters in the URL (`leadListWhereFromQuery`, `admin.baseFilter`) + delivery badges, read-only lead card with retry and AI transcript; property photo grid (drag and drop + keyboard, «Головне»), Ukrainian selects for Plektan codes (custom field, no migration), no-photo/no-coordinates notes, publish checks, Plektan-mode banner; settings source switch with the consequences dialog; TipTap Markdown field for posts and pages, SEO hints + SERP preview; pages defaults/restore; demo reset on the dashboard; Diplomat Hall logo, brand theme (light/dark, no shadows), «Забули пароль?» replaced by a note; `@payloadcms/ui` added as a direct dependency; screenshots 375/1280 light/dark reviewed |
| 2026-12-28 | 6 | done | `output: "standalone"` + `outputFileTracingIncludes` (libvips always; drizzle-kit, libSQL and seed photos for builds without `DATABASE_URL`), checked by running the standalone server outside the repo with no `node_modules` (SQLite demo and Neon); `prebuild` runs `payload migrate` once over `DATABASE_URL_UNPOOLED`; pool size `DATABASE_POOL_MAX` (5 on Vercel); `/api/cron/sync` `maxDuration` 300; «Scheduled jobs» workflow curls `/api/cron/*` (skips while `CRON_SITE_URL`/`CRON_SECRET` are unset), runner sync manual only; `docs/setup.md` rewritten for Vercel + Neon + R2 + scheduler; no `@vercel/*`, only optional `VERCEL*` hints with non-Vercel paths |
| 2026-12-28 | 7 | done | origin lock in `src/proxy.ts` (`ORIGIN_SECRET`, `ORIGIN_SECRET_PREVIOUS` for rotation; exemptions `/api/health` and `/api/cron/*` with `CRON_SECRET`), Cloudflare Access JWT on `/admin` + `/api/cms` (`jose`, cached JWKS; photo files stay public; one of two `CF_ACCESS_*` set = admin closed), `/api/health` (SELECT 1 → 200/503), `images.unoptimized` + optional Cloudflare loader, robots allow photo files, one-year cache on local photo files, `proxyClientMaxBodySize` 35 MB; docs rewritten for Payload + Postgres (README, product, conventions, process, template, diagrams, stack, `CLAUDE.md`, backend agent; 020 marked for re-plan); `pnpm perf`: `/` 232.6 KB, LCP 0.9 s, CLS 0.024 |
| 2026-12-28 | — | UI check | `SPEC=022` on the SQLite demo (clean copy, no env): `/`, `/catalog`, a property, `/blog`, a post, `/about`, `/contacts`, `/favorites`, `/admin` at 375/1280, light/dark: 70 passed; screenshots reviewed |
| 2026-12-28 | follow-up | shared-bucket warning | with `APP_ENV=development` every staff action that deletes a photo file (photo grid «Прибрати», post cover «×», file replace, single and bulk delete of photo docs, deleting a property or post with photos) shows «Видалити фото зі спільного сховища?» first; off without the env; branch `chore/dev-delete-warning`. Dev shows Payload's confirm, then ours |
