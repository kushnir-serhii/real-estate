# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

`real-estate` is the website + admin for the real estate agency **Diplomat Hall** (a fictional demo agency in Ukraine; the repo doubles as a template for a real project). One Next.js app at the repo root (no monorepo) with Payload 3 CMS inside (admin at `/admin`), running as a Node server on Postgres. Development hosting is Vercel + Neon; production is a HostPro VPS with Cloudflare in front (spec 023). Product and architecture: `docs/product.md`. Stack and decisions (Ukrainian): `docs/reference/stack.md`, Plektan CRM API: `docs/reference/plektan-api.md`.

## Talking to the user

Talk to the user in Ukrainian: all replies, reports, summaries and questions (in chat and in `AskUserQuestion`: question, options, descriptions). Code, commits and docs stay in English.

## Commands

Use pnpm (Node 24.22+). **Docker isn't needed:** without `DATABASE_URL` a fresh clone runs on a local SQLite demo (seeded on start, prefilled demo admin) with no `.env.local`, no keys and no network.

```sh
pnpm install
pnpm dev          # next dev
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint
pnpm build        # next build (the SQLite demo build needs no env; with DATABASE_URL it runs migrations first)
pnpm start        # serve the production build (Node server)
pnpm test         # vitest: unit + driver contract tests (SQLite; Postgres in CI)
pnpm perf         # speed baseline on a local production build (LCP, CLS, JS), see docs/conventions.md
pnpm diagrams     # regenerate docs/diagrams.html from docs/diagrams.md (a test fails on drift)
pnpm smoke        # status codes of the main routes on a running `pnpm start` (CI runs it after `pnpm build`)
pnpm sync         # Plektan sync from the command line (`--fixtures` without a key)
pnpm payload migrate:create <name>  # new Postgres migration in src/migrations/ after a schema change
pnpm payload migrate                # apply migrations (Postgres only)
pnpm payload:types      # regenerate src/payload-types.ts after a collection change
pnpm payload:importmap  # regenerate the admin import map after adding a custom admin component
pnpm payload:seed       # load the demo seed into Postgres (never automatic)
pnpm ui-check     # Playwright UI check, see docs/process.md → step 8
```

Schema changes: edit `src/payload/`, create a migration in `src/migrations/`, regenerate types; never edit an applied migration. Agents may use the Neon development database (`.env.local`); they never run anything against production Postgres, Cloudflare, Plektan, Telegram or the LLM with real keys, and never deploy — applying migrations in production and deploying is the user's job.

## Architecture notes

- **One data layer, two databases:** `DATABASE_URL` set = Postgres, empty = SQLite demo (`.data/`, seeded from `src/lib/demo/seed/` via `src/payload/seed.ts`, prefilled one-click demo admin). Callers import the facades in `src/lib/db/` and never touch Payload directly; the only driver is `src/lib/db/payload/`. Leaving demo mode: `docs/setup.md`.
- **Two kinds of accounts:** `users` (staff, roles `admin` and `realtor`) open `/admin` with a password, which an admin resets (no mail service); `customers` (visitors, saved properties on every device) never open the admin. Not signed in → saved properties stay in the browser. Google sign-in on Payload is spec 024.
- **The site is the foundation, the CRM is optional.** Properties, photos, leads and clients live in Postgres + R2. Plektan is an external source and a channel to portals, never the store. Everything must keep working if Plektan is switched off.
- **One source of truth for properties at a time:** Plektan sync *or* the admin. Never both (duplicates).
- Flows: Plektan → cron sync (`after_date`) → Postgres + photos to R2 → site. Leads: form / AI → database **first** → Plektan `addAdvert` → Telegram to the manager. A failed Plektan or Telegram call never loses a lead.
- Secrets only on the server. Collection `access` (`src/payload/access.ts`) is the guard: the public sees only published properties; leads are staff-only.
- External services (Plektan, Telegram, LLM, geocoder) sit behind small clients in `src/lib/<service>/` with a fixture mode, so everything runs locally without keys.

## Specs and process

All process documents live in `docs/`:

- `docs/product.md`: what the product is, users, data flows, screens, design principles, technical frame.
- `docs/roadmap.md`: status of every spec and the build plan (waves, order). The single source of truth for what's next.
- `docs/process.md`: statuses, what a slice is, models and delegation, the loop, Definition of Done.
- `docs/conventions.md`: the rules every slice is checked against.
- `docs/diagrams.md`: UML diagrams of the Payload / Postgres / Plektan architecture with the mock data marked (`real` / `mock` / `seam`); viewer with tooltips: `docs/diagrams.html` (generated, `pnpm diagrams`).
- `docs/specs/`: one spec per task, split into slices (`_template.md` for new ones).

`/run-implement` (short: `/run-impl`) runs one step of the loop in `docs/process.md`. Key rules: before any code the agent reads the main docs, pins down the spec's purpose and aims, and asks all questions for the whole spec once, up front (a `draft` spec is moved to `ready` in that same round, after the user approves); then its slices run one after another without stopping (each verified and committed on the spec's branch, which is created from the previous spec's branch, not from `main`) and are reported once at the end; Opus orchestrates, Sonnet implements (`designer` for UI, `backend` for data/sync/integrations), Haiku takes mechanical work; the user merges branches into `main` (PRs).
