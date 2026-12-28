# Diplomat Hall: real estate website + admin (demo template)

A complete real estate site for a fictional agency in Kyiv, **Diplomat Hall**: catalog with filters, property pages, lead forms, a scripted AI assistant, and an admin (leads, properties and photos, pages, blog, SEO). It runs on mock data, so you can clone it and use every feature with **no Docker, no accounts, no keys and no network**. The same code connects to the real stack (Postgres, Cloudflare R2, Plektan CRM, Telegram, an LLM) by configuration. UI language: Ukrainian.

Stack: Next.js (App Router, TypeScript) with Payload 3 CMS · Tailwind 4 · shadcn/ui · Postgres (SQLite for the offline demo) · runs as a Node server.

## Quickstart

Needs Node 24.22 or newer and pnpm.

```sh
pnpm install
pnpm dev
```

Open <http://localhost:3000>. There is no `.env.local` to create.

- **Admin:** open `/admin`, the demo sign-in is prefilled. One click.
- **Data:** mock data in a local SQLite file under `.data/`, filled on start. Edits are kept; «Скинути демо-дані» in the admin loads the seed again.
- **Photos:** uploads in the admin work and are saved as local files (30 MB per file).
- Forms, the AI assistant, Plektan, Telegram and Turnstile run in their fixture modes while their keys are empty.
- **Real database:** set `DATABASE_URL` (Postgres) and `PAYLOAD_SECRET`, see [docs/setup.md](docs/setup.md).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server (the SQLite demo unless `DATABASE_URL` is set) |
| `pnpm build` / `pnpm start` | Production build and server; the demo build needs no env, a Postgres build applies pending migrations first |
| `pnpm typecheck` / `pnpm lint` | TypeScript and ESLint |
| `pnpm test` | Vitest: unit and data-driver contract tests |
| `pnpm ui-check` | Playwright UI check at 375 and 1280 px, fails on console errors and non-localhost requests (see [docs/process.md](docs/process.md)) |
| `pnpm perf` | Speed baseline on a local production build: LCP, CLS, JS size |
| `pnpm smoke` | Status codes of the main routes on a running `pnpm start` |
| `pnpm payload` | Payload CLI (`migrate`, `migrate:create`); `payload:types` and `payload:importmap` regenerate its files |
| `pnpm payload:seed` | Loads the demo seed into Postgres (never on a client's data) |
| `pnpm sync` | Plektan sync; without a key it stops, `--fixtures` syncs fixtures into a development database |
| `pnpm diagrams` | Regenerates `docs/diagrams.html` from `docs/diagrams.md` |

## Make it yours

- Start a new project from this template: [docs/template.md](docs/template.md) (brand, colours, mock data, services).
- Leave demo mode and connect the real accounts: [docs/setup.md](docs/setup.md).
- Product, process and conventions: [docs/README.md](docs/README.md).
