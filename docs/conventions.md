# Conventions

Every slice is checked against these rules. If a rule gets in the way, raise it in the spec's open questions instead of breaking it quietly.

## Stack (don't add libraries without asking)
Next.js (App Router) · React · TypeScript (strict) · Tailwind 4 · shadcn/ui (Radix) · lucide-react · zod · `@supabase/supabase-js` + `@supabase/ssr` · Payload 3 (`payload`, `@payloadcms/next`, `@payloadcms/db-postgres`, `@payloadcms/db-sqlite`, `@payloadcms/translations`, all pinned to one version; `graphql`, `sharp`) · `@aws-sdk/client-s3` for R2 · Playwright (UI check only) · `mermaid` (dev-only, renders `pnpm diagrams`). Versions are fixed in spec 001.

## Files and folders
**Every file and folder name is `kebab-case`.** Next.js reserved files keep their names (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, `route.ts`, `sitemap.ts`, `robots.ts`).

| What | Where | Inside |
| --- | --- | --- |
| Route | `src/app/(app)/(site)/catalog/[slug]/page.tsx` | `const PropertyPage = async (…) => …` + `export default` |
| Admin route | `src/app/(app)/admin/…` | same; protected by the admin layout + `src/proxy.ts` |
| API / cron / webhooks | `src/app/api/<name>/route.ts` | |
| Server actions | `src/features/<domain>/actions.ts` | `'use server'` at the top |
| Component | `src/features/<domain>/property-card.tsx` | `export const PropertyCard = …` |
| Shared UI | `src/components/layout/`, `src/components/` | |
| shadcn primitive | `src/components/ui/button.tsx` | as the CLI generated it |
| Agency-specific data | `src/constants/<topic>.ts` (`contacts`, `brand`, `home`, `pages`, …) | `UPPER_SNAKE_CASE` consts `as const`; mock values until the real agency's data arrives |
| Data access (facade) | `src/lib/db/<domain>.ts` | `getPublishedProperties(…)`: the only thing `src/features/**` and `src/app/**` import; adds caching, picks the driver |
| Data drivers | `src/lib/db/supabase/<domain>.ts`, `src/lib/demo/db/<domain>.ts` | implement the types in `src/lib/db/driver-types.ts`; `DATA_DRIVER` is read in `src/lib/data-driver.ts` only |
| Demo data | `src/lib/demo/store.ts`, `src/lib/demo/seed/*` | rows typed from `database.types.ts`; the store mirrors RLS |
| External client | `src/lib/plektan/`, `src/lib/telegram/`, `src/lib/r2/`, `src/lib/turnstile/`, `src/lib/geocode/`, `src/lib/llm/` | |
| Supabase clients | `src/lib/supabase/public.ts`, `server.ts`, `admin.ts` | |
| DB types | `src/lib/supabase/database.types.ts` | generated, never hand-edited |
| Migrations | `supabase/migrations/<timestamp>_<name>.sql` | |
| Payload | `src/payload.config.ts`, `src/payload/` (collections, access), routes in `src/app/(payload)/` | CMS admin at `/cms`, REST at `/api/cms` (spec 022) |
| Payload generated | `src/payload-types.ts`, `src/app/(payload)/cms/importMap.js`, `src/migrations/` | from the Payload CLI, committed |

- The file name is the kebab-case form of its main export. One exported component per file; small private helpers may stay next to it.
- Our components are arrow functions with named exports; pages and layouts use default exports (Next.js). shadcn files keep their CLI style.
- Identifiers: components and types `PascalCase`; variables, functions, hooks `camelCase`; constants `UPPER_SNAKE_CASE`.
- Import through the `@/` alias. No deep relative paths.

## TypeScript
- No `any`. Use `unknown` and narrow (zod at every boundary: Plektan responses, form input, route handler bodies, LLM output). No `as` casts without a comment saying why.
- `import type` for type-only imports. No `enum` / `namespace`: use `as const` arrays plus a derived union.
- DB row types come from the generated `database.types.ts`; derive with `Pick` / `Omit`, don't redeclare.
- State as discriminated unions, not boolean flags. Exhaustive `switch` ends with a `never` check.
- Props types are `<Component>Props`, next to the component.

## Next.js
- Server Components by default. `'use client'` only where interactivity needs it, pushed to the leaves.
- Public pages are statically rendered / ISR where possible; revalidate by tag after sync or admin edits (`revalidateTag`). No `cache: 'no-store'` on public pages without a reason.
- Mutations go through server actions or route handlers, validated with zod, never trusting the client.
- Filters, sort, pagination and tabs live in the URL (`searchParams`).
- Every route segment that loads data has `loading.tsx` (skeleton) and `error.tsx` (message + retry) where it makes sense.
- Metadata via `generateMetadata`; canonical URLs always set.
- Images: `next/image` (or `<img>` with explicit `width`/`height`, `srcset` from the R2 sizes, `loading="lazy"` below the fold). Never layout shift.
- Runtime is a Node server (`next start`): Node APIs are fine in server code (Payload uses `sharp`). No host-specific packages or APIs (spec 022, portability rule).
- Two root layouts: `src/app/(app)/layout.tsx` (site and own admin) and `src/app/(payload)/layout.tsx` (CMS). Unmatched URLs render `src/app/global-not-found.tsx`.

## Data (Supabase)
- Three clients: `public.ts` (anon key, no cookies, for public cached reads), `server.ts` (anon key + user session, for pages and actions), `admin.ts` (service role — server only, sync and admin actions; `import 'server-only'`).
- Every table has RLS in the migration that creates it. Public read only of published properties and their photos; leads have no public read; writes from the site only via server code.
- Prices: integer amount + `currency` (`UAH` | `USD` | `EUR`). Format only through `formatPrice` (locale `uk-UA`). Keep the Plektan raw text in `raw` for debugging.
- Keep Plektan's original payload (`raw jsonb`) and ids (`external_id` = `adid`) on synced rows; our own `id` is a uuid.
- Slugs are stable once published (they're in Google's index).

### Data drivers (spec 011)
- Drivers behind every data module: `supabase` (the queries), `demo` (in-memory store seeded from `src/lib/demo/seed/`) and `payload` (Local API, `src/lib/db/payload/`, spec 022). `DATA_DRIVER=demo|supabase|payload`; empty = `supabase` if the Supabase env is set, else `demo`. A facade picks one with `loadByDriver`; what `payload` can't do yet rejects with `notImplementedOnPayload`, never a fallback.
- `payload` public reads use `overrideAccess: false` without a user, so the collection `access` is the guard; `overrideAccess: true` only for what the old RLS showed more of (sold window, a property's agent link) and for server-only data, with a narrow `select`. Collections the site reads expire its cache tags from hooks (`src/payload/hooks/revalidate.ts`).
- Callers import the facade `src/lib/db/<domain>.ts` and never branch on the driver (`isDemoMode()` / `hasPublicData()` live in `src/lib/data-driver.ts`, used by infrastructure such as `proxy.ts`, not by features). Shared pure logic (zod schemas, types, constants, derive helpers) stays in the facade or a `<domain>-query.ts` / `-values.ts` file next to it, never inside a driver.
- The facade owns caching (`unstable_cache`, tags) and puts the driver into the cache key, so both drivers cache the same way. The facade loads a driver with a dynamic `import()`, so the other one never enters the request.
- A demo driver must behave like SQL + RLS: public reads see only published, non-hidden properties (plus the 7-day sold window on detail) and active agents; return copies, never store rows; private columns (`raw`, `house`, `agent_id`) stay out of public results.
- Env is read lazily (inside functions), never at import time. Nothing on the demo path may call a Supabase client.
- `supabase/seed.sql` is generated output: change `src/lib/demo/seed/`, run `pnpm seed:sql` and commit both (a test fails on drift). The generator (`src/lib/demo/seed/sql.ts`) writes dates relative to `now()` and inserts in foreign-key order; a new table with seed rows is added there.
- Production-build guard (`src/lib/build-guard.ts`, run from `next.config.ts`): `DATA_DRIVER=supabase` without the public Supabase env fails the build; the `demo` driver builds with nothing and logs «demo mode». `getSiteUrl()` without `NEXT_PUBLIC_SITE_URL` falls back to localhost with a warning on `demo`, and fails the build on `supabase`.
- A new data function adds: its type in `driver-types.ts`, both implementations, and a case in `src/lib/db/driver-contract.test.ts` (runs on `demo` and `payload` always (`payload` on a temporary SQLite file, on Postgres in CI with `PAYLOAD_CONTRACT_DB=postgres`), on Supabase when a local DB is reachable).

## Payload (spec 022)
- `DATABASE_URL` set = Postgres, empty = SQLite in `.data/` (demo). Postgres changes only through migrations: `pnpm payload migrate:create <name>`, then `pnpm payload migrate`; a production server applies them on start. Never edit an applied one (dropping the unused `payload` / `req` arguments of a new file, for `noUnusedParameters`, is the one edit).
- Every collection states its `access` with the helpers in `src/payload/access.ts`: Payload's default lets in any signed-in user of any auth collection.
- Files the Payload CLI loads use relative imports and never import `server-only`.
- Ids are uuid strings on both databases. Field names follow the old column names (`price_amount`), relations drop `_id`.
- Demo data: `src/payload/seed.ts` loads the typed seed (idempotent); SQLite loads it on start, Postgres only with `pnpm payload:seed`. Files go to R2 when every `R2_*` value is set, else to `.data/media`.

## Integrations
- One client per service in `src/lib/<service>/`, typed, with a timeout and a **fixture mode** when the key is empty (fixtures in `src/lib/<service>/fixtures/`).
- Leads are written to Supabase before any external call. Each external delivery (Plektan, Telegram) has its own status column + error + attempts; failed ones are retried by the cron.
- Cron endpoints check `CRON_SECRET`.
- Never log secrets or full personal data.

## Security
- Every admin page that loads data checks `requireAdmin()` itself before the first query (or in the cached loader it shares with `generateMetadata`). The panel layout is not enough: a layout does not stop its page from rendering. Server actions and route handlers do the same.
- Public endpoints read JSON through `readJsonBody(request, maxBytes)`, never `request.json()`.
- Response headers live in `src/constants/security-headers.ts`.
- `pnpm audit --prod` must be clean. Floors for transitive packages go to `overrides` in `pnpm-workspace.yaml`, with the reason.

## Diagrams
- A slice that changes a table, a data driver, a service client or one of the flows drawn in `docs/diagrams.md` updates that diagram and its «Blocks» row, runs `pnpm diagrams` and commits both `docs/diagrams.md` and `docs/diagrams.html`.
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
