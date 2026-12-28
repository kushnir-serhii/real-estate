# Conventions

Every slice is checked against these rules. If a rule gets in the way, raise it in the spec's open questions instead of breaking it quietly.

## Stack (don't add libraries without asking)
Next.js (App Router) · React · TypeScript (strict) · Tailwind 4 · shadcn/ui (Radix) · lucide-react · zod · Payload 3 (`payload`, `@payloadcms/next`, `@payloadcms/ui`, `@payloadcms/db-postgres`, `@payloadcms/db-sqlite`, `@payloadcms/storage-s3`, `@payloadcms/translations`, all pinned to one version; `graphql`, `sharp`) · TipTap and `react-markdown` (Markdown bodies) · `jose` (Cloudflare Access tokens) · `@neon/config` + `@neon/env` (`neon.ts` only) · Vitest · Playwright (UI check only) · `mermaid` (dev-only, renders `pnpm diagrams`). Versions are fixed in spec 001; Payload and Next are upgraded together. Node 24.22 or newer.

## Files and folders
**Every file and folder name is `kebab-case`.** Next.js reserved files keep their names (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`, `sitemap.ts`, `robots.ts`).

| What | Where | Inside |
| --- | --- | --- |
| Route | `src/app/(app)/(site)/catalog/[slug]/page.tsx` | `const PropertyPage = async (…) => …` + `export default` |
| Admin (`/admin`) | `src/app/(payload)/` (Payload's routes) | our views and fields are components in `src/features/cms/<area>/`, wired by path in the collections and `payload.config.ts` |
| API / cron / webhooks | `src/app/api/<name>/route.ts` | |
| Server actions | `src/features/<domain>/actions.ts` | `'use server'` at the top |
| Component | `src/features/<domain>/property-card.tsx` | `export const PropertyCard = …` |
| Shared UI | `src/components/layout/`, `src/components/` | |
| shadcn primitive | `src/components/ui/button.tsx` | as the CLI generated it |
| Agency-specific data | `src/constants/<topic>.ts` (`contacts`, `brand`, `home`, `pages`, …) | `UPPER_SNAKE_CASE` consts `as const`; mock values until the real agency's data arrives |
| Data access (facade) | `src/lib/db/<domain>.ts` | `getPublishedProperties(…)`: the only thing `src/features/**` and `src/app/**` import for data; adds caching |
| Data driver | `src/lib/db/payload/<domain>.ts` | Payload Local API, implements the types in `src/lib/db/driver-types.ts` |
| Database mode | `src/lib/data-driver.ts` | `isDemoMode()`: `DATABASE_URL` empty = the SQLite demo |
| CMS config | `src/payload.config.ts` | collections, globals, plugins, admin UI |
| Collections / globals | `src/payload/collections/`, `src/payload/globals/` | |
| Access, hooks, endpoints | `src/payload/access.ts`, `src/payload/hooks/`, `src/payload/endpoints/` | |
| Demo data | `src/lib/demo/seed/*` (typed rows), `src/payload/seed.ts` (loader) | |
| External client | `src/lib/plektan/`, `src/lib/telegram/`, `src/lib/turnstile/`, `src/lib/geocode/`, `src/lib/llm/` | |
| Migrations | `src/migrations/` | from the Payload CLI, committed |
| Generated | `src/payload-types.ts`, `src/app/(payload)/admin/importMap.js`, `src/migrations/` | never hand-edited (one exception for migrations below), committed |

- The file name is the kebab-case form of its main export. One exported component per file; small private helpers may stay next to it.
- Our components are arrow functions with named exports; pages and layouts use default exports (Next.js). shadcn files keep their CLI style.
- Identifiers: components and types `PascalCase`; variables, functions, hooks `camelCase`; constants `UPPER_SNAKE_CASE`.
- Import through the `@/` alias. No deep relative paths.

## TypeScript
- No `any`. Use `unknown` and narrow (zod at every boundary: Plektan responses, form input, route handler bodies, LLM output). No `as` casts without a comment saying why.
- `import type` for type-only imports. No `enum` / `namespace`: use `as const` arrays plus a derived union.
- Document types come from the generated `src/payload-types.ts`; the row shapes the facades hand out are derived from them in `src/lib/db/rows.ts`. Derive with `Pick` / `Omit`, don't redeclare.
- State as discriminated unions, not boolean flags. Exhaustive `switch` ends with a `never` check.
- Props types are `<Component>Props`, next to the component.

## Next.js
- Server Components by default. `'use client'` only where interactivity needs it, pushed to the leaves.
- Public pages are statically rendered / ISR where possible; revalidate by tag after a sync or a CMS edit (`revalidateTag`; collections do it from hooks). No `cache: 'no-store'` on public pages without a reason.
- Mutations go through server actions or route handlers, validated with zod, never trusting the client.
- Filters, sort, pagination and tabs live in the URL (`searchParams`).
- Every route segment that loads data has `loading.tsx` (skeleton) and `error.tsx` (message + retry) where it makes sense.
- Metadata via `generateMetadata`; canonical URLs always set.
- Images: `next/image` (or `<img>` with explicit `width`/`height`, `srcset` from the stored sizes, `loading="lazy"` below the fold). Never layout shift. The server never optimises images (`images.unoptimized`): photos use the sizes made on upload through `photoSrcSet` / `smallestPhotoUrl` (`src/lib/photos/`); the optional Cloudflare loader (`NEXT_PUBLIC_IMAGE_LOADER=cloudflare`, R2 photos only) is `src/lib/photos/cloudflare-image.ts`.
- Photo sizes are made once, on upload (WebP at 480, 960 and 1600 px by `sharp`). `NEXT_PUBLIC_IMAGE_LOADER=cloudflare` resizes photos of the public R2 bucket through Cloudflare Image Transformations instead; empty (the default) uses the uploaded sizes. The server never resizes per request.
- Runtime is a plain Node server (`output: "standalone"`, `next start`): Node APIs are fine in server code. The code stays host-agnostic: no `@vercel/*` packages, no host key-value or blob stores, no host cron the app depends on; storage is R2 through the S3 API, the database is any Postgres behind `DATABASE_URL`.
- Two root layouts: `src/app/(app)/layout.tsx` (site) and `src/app/(payload)/layout.tsx` (admin). Unmatched URLs render `src/app/global-not-found.tsx`.

## Data (Payload)
- One database, chosen by `DATABASE_URL`: Postgres when it is set (Neon in development, Postgres on the HostPro server in production), else a SQLite file in `.data/` (the offline demo, never a real site).
- Every collection and global states its `access` with the helpers in `src/payload/access.ts`. There are no row rules in the database: these functions are the guard, and Payload's default lets in any signed-in user of any auth collection.
  - The public reads only published properties and posts (their photos and covers follow them, plus the 7-day sold window of a hidden property), active agents and the pages.
  - Leads are staff-only and never public. Private fields (`raw`, `house`, `agent`) are staff-only.
  - Staff (`users`) and visitors (`customers`) are told apart by collection. Only staff open `/admin`.
- Server code that must see or write everything passes `overrideAccess: true`, with a narrow `select` where the result can reach a visitor. Public reads use `overrideAccess: false` without a user, so `access` stays the guard.
- Ids are uuid strings. Field names are `snake_case` (`price_amount`); relations drop `_id` (`property`, `agent`).
- Prices: integer amount + `currency` (`UAH` | `USD` | `EUR`). Format only through `formatPrice` (locale `uk-UA`).
- Synced rows keep Plektan's original payload (`raw`) and ids (`external_id` = `adid`).
- Slugs are stable once published (they're in Google's index).
- Rules for staff edits (validation, source of truth, publish checks, price recompute) live in collection hooks and field access, not in UI components.
- Postgres changes only through migrations: `pnpm payload migrate:create <name>`, then `pnpm payload migrate` (`pnpm build` applies pending ones first). Never edit an applied one. The one edit allowed in a new file is dropping the unused `payload` / `req` arguments, for `noUnusedParameters`. SQLite has no migrations: its schema is pushed on start.
- Run `pnpm payload:types` after a schema change, and `pnpm payload:importmap` after adding an admin component.
- Files the Payload CLI loads use relative imports and never import `server-only`.
- Uploads go to R2 when every `R2_*` value is set, else to local files under `.data/media`.

### Data layer
- Callers import the facade `src/lib/db/<domain>.ts`, never `src/lib/db/payload/`. Shared pure logic (zod schemas, types, constants, derive helpers) stays in the facade or a `<domain>-query.ts` / `-values.ts` file next to it, never inside the driver.
- There is one driver, `payload`. Only the database adapter differs between the demo and Postgres, so features never branch on it (`isDemoMode()` is for infrastructure and demo-only affordances).
- The facade owns caching (`unstable_cache`, tags) and puts `getCacheScope()` into the cache key. It loads the driver with a dynamic `import()`, so importing a facade doesn't start the CMS.
- Env is read lazily (inside functions), never at import time.
- A new data function adds: its type in `driver-types.ts`, the implementation in `src/lib/db/payload/`, and a case in the contract tests (`src/lib/db/*-contract.test.ts`). They always run on a temporary SQLite file, and on Postgres in CI (`PAYLOAD_CONTRACT_DB=postgres`).
- Demo data: change the typed seed in `src/lib/demo/seed/`. `src/payload/seed.ts` loads it (idempotent): the SQLite demo on start, Postgres only with `pnpm payload:seed`. A new collection with seed rows is added to the loader and to `src/payload/reset-demo.ts`.
- Production-build guard (`src/lib/build-guard.ts`, run from `next.config.ts`): on Postgres the build needs `PAYLOAD_SECRET` and `NEXT_PUBLIC_SITE_URL` (`SEO_ALLOW_LOCALHOST=1` for a local build); the SQLite demo builds with nothing and logs «demo mode».

## Integrations
- One client per service in `src/lib/<service>/`, typed, with a timeout and a **fixture mode** when the key is empty (fixtures in `src/lib/<service>/fixtures/`).
- Leads are written to the database before any external call. Each external delivery (Plektan, Telegram) has its own status column + error + attempts; failed ones are retried by the cron.
- Cron endpoints check `CRON_SECRET`.
- Never log secrets or full personal data.

## Security
- `/admin` and the Payload REST API (`/api/cms`, GraphQL off) are guarded by Payload sign-in plus collection `access`. There is no mail service: the forgot-password and reset-password endpoints answer 403, and an admin sets a staff member's new password.
- Our own routes and actions for staff check the session themselves with `getStaffUser(headers)` (`src/lib/auth/require-staff.ts`) before the first query. State-changing requests that rely on a cookie also check same origin (`isSameOriginRequest`), custom Payload endpoints included.
- Origin lock (`src/proxy.ts` runs on every request): with `ORIGIN_SECRET` set, a request without `X-Origin-Auth: <ORIGIN_SECRET>` (added by Cloudflare) gets 403, static files included, so the server can't be reached around Cloudflare. Exceptions: `/api/health`, and `/api/cron/*` with the right `CRON_SECRET` bearer. `ORIGIN_SECRET_PREVIOUS` is accepted only while rotating. Unset = off (development, Vercel).
- New exemptions from the lock go only in `src/lib/origin-lock/guard-request.ts`, with a test. A route called from outside Cloudflare (a scheduler, a webhook) lives under `/api/cron/` and checks `CRON_SECRET`; anything else is refused by the lock. Keep `experimental.proxyClientMaxBodySize` in `next.config.ts` above the CMS upload limit, or uploads are cut off in the proxy.
- Cloudflare Access: with `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` set, `/admin` and `/api/cms/*` also need a valid Access token (signature, `aud`, expiry), on top of Payload's sign-in. Reading photo files under `/api/cms/*/file/` stays public. Both unset = off; only one set = the admin is closed.
- `/api/health` runs `SELECT 1` and answers only up or down: 200 or 503, never cached.
- Secrets are read only in server code. `PAYLOAD_SECRET` is required with Postgres.
- Public endpoints read JSON through `readJsonBody(request, maxBytes)`, never `request.json()`.
- Response headers live in `src/constants/security-headers.ts`.
- `pnpm audit --prod` must be clean. Floors for transitive packages go to `overrides` in `pnpm-workspace.yaml`, with the reason.

## Diagrams
- A slice that changes a collection, the data layer, a service client or one of the flows drawn in `docs/diagrams.md` updates that diagram and its «Blocks» row, runs `pnpm diagrams` and commits both `docs/diagrams.md` and `docs/diagrams.html`.
- Every block has a `real` / `mock` / `seam` marker and a one-sentence «What it is» of at most 140 characters (it is the tooltip); the same block keeps the same name and sentence in every diagram.
- A test fails when `docs/diagrams.html` is out of step with `docs/diagrams.md`.

## Styling
- Only Tailwind utilities from the tokens in `src/app/globals.css`. No raw colors, px values or inline styles. New tokens go there first.
- `cn()` from `@/lib/utils`, `cva` for variants.
- Mobile-first. Prices use `tabular-nums`.
- **Palette:** monochrome blue. `primary` / `background` / `foreground` / `card` / `muted` carry the UI (dark `primary` = ivory). `brand` is the one royal-blue accent for details (links, eyebrows, small marks, focus), at most ~5% of a screen: `brand-text` for text, `brand` for fills, `brand-foreground` on a brand fill, `brand-on-ink` on `ink` sections and over photos. `ink` / `ink-muted` / `ink-border` are the dark sections; `veil-*` are the photo scrims and sit only behind text. No orange (`dawn`, `sky` are gone). Button variants: `default`, `inverse` (on ink and photos), `outline`, `secondary`, `ghost`, `destructive`, `link`; one filled button per first viewport.
- **Radii:** controls (buttons of every size, inputs, selects and their items, chips, badges, tabs, pagination, textarea, focus-ring links) use `rounded-control` (4px; `rounded-sm` is also 4px). `rounded-md` (8px) only for small admin details, never on the public site. CTA accent bars are square (`rounded-none`). Media and surfaces (cards, tiles, photos, panels, dialogs, popovers, sheets) are 12px: `--radius` is 0.75rem and `rounded-lg…4xl` all resolve to it, so nothing grows into a big blob. Round (`rounded-full`) only dots, avatars, slider thumbs and carousel arrows (`CarouselArrow`). No pills, the header CTA is a normal 4px button. Property and blog cards have no border or shadow: hover is only the photo zoom.
- **No shadows:** no drop shadows on any component, public site or admin, in any state (hover, scrolled, open). Separate a floating surface (popover, select, sheet, notice, chat launcher) from what is under it with a hairline `ring-1` / border or a different background. Focus rings (`focus-visible:ring-*`) are not shadows and stay.
- **Fonts:** Playfair Display (`font-display`) only for `text-display`, `text-h1`, `text-h2` via the utilities; Sofia Sans for everything else (h3, UI, admin, card titles); Cormorant SC only for the logo (`font-logo`). Numbers, prices and ₴ are Sofia Sans `tabular-nums`, never Playfair.
- **Motion:** CSS only (keyframes, `animation-timeline: view()`, View Transitions); animate `transform`, `opacity`, `clip-path` only; everything sits inside `@media (prefers-reduced-motion: no-preference)` so reduced motion shows the final state at once; content stays in the server HTML and is never left hidden without JS; the hero draws a traced blueprint (stroke-dashoffset) and develops the photo through it (clip-path), then drifts; motion must not delay LCP or add CLS. No animation library without asking.
- No `cursor-pointer` on native controls (it comes from the base layer); add it only to custom clickable elements.

## Copy and locale
- UI copy is Ukrainian, written for ordinary people, not for IT. Dates and numbers via `Intl` with `uk-UA`.
- Plektan is called with `lang=uk`.

## Accessibility
- WCAG 2.1 AA contrast, visible focus, labels on all inputs (`<Label htmlFor>` + `useId`).
- Touch targets ≥ 44px; icon-only buttons have `aria-label`; gallery works with keyboard and swipe.
- Form results and errors are announced (`role="status"` / `role="alert"`).

## Performance budget
Checked with `pnpm perf` (needs `pnpm build`; mobile 375px, 4x CPU throttle, fast 4G; median of 3 warm runs; fails on a non-localhost request). Routes: `/`, `/catalog`, a property page.
- LCP < 2.5 s, CLS < 0.1.
- First-load JS (script tags in the HTML, gzip) does not grow: now ~232 KB gz on `/`, ~229 KB on `/catalog`, ~239 KB on a property page. A change that adds more than ~5 KB gz to a route needs a reason in the spec.
- Client components import only light modules: no `zod`, no server-side data modules. Put constants / enums that forms and stores need in a `*-values.ts` file and keep the zod schemas in a separate file.
- The first-screen photo has `fetchPriority="high"` and the right `sizes`; photos below the fold are lazy; the assistant panel is loaded on demand; loading skeletons are at least one viewport tall so the footer does not jump.

## States (every screen)
Loading (skeleton) · empty (explanation + next action) · error (message + retry) · long values (truncate with title or wrap) · many items (pagination) · missing photo (placeholder).
