# Product

## What it is
The website and admin for **Diplomat Hall**, a fictional real estate agency in Kyiv, Ukraine: the repo is a working demo and a template for a real agency site (see [template.md](template.md)). Until real accounts are connected it runs on mock data. Visitors browse the agency's properties (sale and rent), leave a request or talk to an AI assistant; the manager gets every lead in Telegram and in the admin. Properties come from the agency's CRM (Plektan) or are entered in the admin.

**Demo mode (spec 011):** with no keys the whole product works on typed mock data held in memory (`DATA_DRIVER=demo`): catalog, forms and lead pipeline, AI assistant (scripted), the admin behind a one-click demo sign-in, photo uploads. Data resets on restart and with «Скинути демо-дані» in the admin. Leaving it is a config change: [setup.md](setup.md) → «Leaving demo mode».

**The site is the foundation, the CRM is optional.** The owner (Andrii) may drop Plektan. Properties, photos, leads and clients therefore live in our Supabase + R2; Plektan is an external source and the channel to the portals, not the store. Without Plektan only portal publishing disappears.

Target stack, stages and decisions: [reference/stack.md](reference/stack.md).

## Users
- **Visitors** — buying or renting; mostly on phones; non-technical. Want real photos, clear price, fast contact. Browsing and leaving a request never need an account. Optionally they sign in with Google (spec 019) so their saved properties follow them to every device; signing in is never required.
- **Manager / agent** — gets leads in Telegram, works them in Plektan or in the admin.
- **Admin (Andrii or staff)** — edits SEO and static content; edits properties when the admin is the source of truth.

## Data flows
- **Properties (CRM mode):** Plektan `search` → cron sync (`after_date`) → Supabase, photos copied to R2 → site. Properties that vanish from `search` (non-actual, deferred, closed) are hidden. `is_mls` (partner) objects are skipped. No coordinates in Plektan → geocode. Prices come as text → parse.
- **Properties (admin mode):** admin CRUD → Supabase + R2.
- **Only one source of truth at a time** (a setting), otherwise duplicates.
- **Visitor accounts and saved properties (spec 019):** the saved list lives in the browser (`localStorage`). A visitor who signs in with Google (Supabase Auth; on the demo driver a stub consent page) gets an account: the browser list is merged into it silently, then hearts and `/favorites` read and write the account list (`favorites` table, row-level security, at most 100). Name and email come from the Google identity; there is no password, no profile table and no mail service. Sign-out empties the browser list (the account keeps it); «Видалити акаунт» removes the user and their list, leads stay. Accounts are switchable (`NEXT_PUBLIC_ACCOUNTS`); with them off everything stays local.
- **Leads:** form / AI assistant → Supabase **first** → Plektan `addAdvert` → Telegram to the manager. External failures are recorded and retried.
- Owner listings that Plektan scrapes from portals are leads for agents and are **never** shown on the site.

## Core concepts

| Concept | Meaning | Spec |
| --- | --- | --- |
| Property | Flat, house, commercial or plot for sale or rent, with price, areas, rooms, floor, location, photos, SEO. Source: `plektan` or `admin`. Status: published / hidden. | [002](specs/002-data-model.md) |
| Photo | Stored in R2 as WebP in 2–3 sizes, ordered. | [003](specs/003-plektan-sync.md), [008](specs/008-admin-properties.md) |
| Lead | A request from a visitor: contact, what they want, the property it's about, consent, delivery status to Plektan and Telegram. | [006](specs/006-leads.md) |
| Page | Static content (home, about, contacts) with SEO fields. | [004](specs/004-site-shell.md), [009](specs/009-seo.md) |
| Post | Blog article: Markdown body (written in a visual editor), one category from a fixed list, tags, cover, optional agent as author, up to 3 related properties, SEO fields. Status: draft / published. | [015](specs/015-blog.md) |

## Screens

| Screen | Route | Spec |
| --- | --- | --- |
| Home — search entry, featured properties, about, CTA | `/` | [004](specs/004-site-shell.md) |
| Catalog — filters in the URL, list/grid, pagination | `/catalog` (exact URLs per SEO in 005) | [005](specs/005-catalog.md) |
| Property page — gallery, facts, description, location, agent, request form | `/catalog/[slug]` | [005](specs/005-catalog.md) |
| Favorites — saved on the device (localStorage), or on the account when signed in | `/favorites` | [005](specs/005-catalog.md), [019](specs/019-user-accounts.md) |
| Sign in with Google (one button; a notice in in-app browsers) | `/sign-in` | [019](specs/019-user-accounts.md) |
| Account — name, email, saved count, sign out, sign out everywhere, delete account | `/account` | [019](specs/019-user-accounts.md) |
| About, Contacts, 404 | `/about`, `/contacts` | [004](specs/004-site-shell.md) |
| Admin: sign in, leads | `/admin`, `/admin/leads` | [007](specs/007-admin-leads.md) |
| Admin: properties, photos | `/admin/properties` | [008](specs/008-admin-properties.md) |
| Admin: SEO + pages | `/admin/pages` | [009](specs/009-seo.md) |
| Blog — list with category filter, article with related properties; «Останні статті» on home | `/blog`, `/blog/[slug]` | [015](specs/015-blog.md) |
| Admin: blog (TipTap editor, cover, related properties) | `/admin/blog` | [015](specs/015-blog.md) |
| AI assistant — chat widget on every page | — | [010](specs/010-ai-assistant.md) |

The Plektan partner button ("Ми працюємо з Plektan") is in the footer of every page **only when the Plektan integration is on** (`PLEKTAN_API_KEY` set); the demo doesn't show it.

Build order and status: [roadmap.md](roadmap.md). Later options (email + password accounts [020](specs/020-email-accounts.md), saved searches with Telegram alerts, price-drop alerts, XML feed to LUN, simple lead pipeline) are in [reference/stack.md](reference/stack.md) → «Можливий функціонал»; not planned yet.

## Design principles
**Template, mock data:** the site is a template for the real project. All agency data (name, contacts, messengers, texts, coordinates) is mock and lives only as consts in `src/constants/` and the typed seed in `src/lib/demo/seed/`, so the real agency's data replaces it in one place. Components never hardcode agency data. `supabase/seed.sql` is generated from that seed (`pnpm seed:sql`).

**Design status:** the brand is Diplomat Hall: a monochrome shield mark + a Cormorant SC wordmark («DIPLOMAT / HALL»), Playfair Display headings + Sofia Sans type, a monochrome blue palette (midnight + one royal-blue accent for details, at most 5% of a screen, no orange), sharp shapes (0px cards and media, 2px controls), editorial motion without libraries (off under reduced motion), placeholder photos. It is still a demo (fictional) agency and the repo is a template. Everything visual goes through tokens in `globals.css`; the logo lives in `src/components/layout/logo.tsx` + `shield-mark.tsx`, so another brand replaces it without touching pages.

1. Photos first; clean, calm, trustworthy. Neutral palette + one accent. Premium look that still serves every segment: an exclusive collection on the home plus all listings.
2. Mobile-first: catalog, property page and forms must be perfect at 375px.
3. Price always with currency; tabular numbers.
4. Every state designed: loading (skeleton), empty, error with retry, long values, missing photo.
5. WCAG 2.1 AA: contrast, visible focus, labels, 44px touch targets.
6. Fast: Core Web Vitals green on mobile; images sized and lazy.

## Technical frame
This is the stack the code runs on now. The target is Payload CMS + Postgres on a HostPro VPS: [022](specs/022-railway-payload.md), [023](specs/023-hostpro-vps.md).

- Next.js (App Router, TypeScript) at the repo root, run as a Node server (spec 022; Payload CMS is being added). SSR/ISR for SEO.
- **Demo mode:** `DATA_DRIVER=demo` (the default without Supabase env) swaps the data store, admin auth and photo storage for in-memory equivalents behind the same interfaces (`src/lib/db/`, `src/lib/demo/`); nothing is loaded from third parties (fonts, maps and badge are local). `pnpm install && pnpm dev` needs no Docker, keys or network. `DATA_DRIVER=supabase` is the real stack below.
- Supabase Postgres (Pro) with RLS; Supabase Auth for the admin (email + password) and for visitors (Google only).
- Cloudflare R2 for photos (WebP, 2–3 sizes), Turnstile against spam.
- Plektan CRM API (sync + `addAdvert`), Telegram Bot API (manager notifications), an LLM API for the assistant.
- UI language: Ukrainian.
- Accounts (Supabase, Cloudflare, domain) belong to the client; the developer has access.
