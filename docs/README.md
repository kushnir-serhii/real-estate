# Diplomat Hall real estate (demo template) — docs

Start with the root [README.md](../README.md) (quickstart) and [template.md](template.md) (turn the demo into a real project).

| Path | What it is |
| --- | --- |
| [product.md](product.md) | What the product is: users, data flows, screens, design principles, technical frame. |
| [roadmap.md](roadmap.md) | Status of every spec and the build plan. What's done, what's next. |
| [process.md](process.md) | How work moves from a spec to code: statuses, slices, models, the `/run-implement` loop, Definition of Done. |
| [conventions.md](conventions.md) | Next.js + TypeScript + Payload rules every slice is checked against. |
| [diagrams.md](diagrams.md) | UML diagrams of the Payload / Postgres / Plektan architecture with the mock data marked. `diagrams.html` is its generated viewer with a tooltip on every block (`pnpm diagrams`). |
| [template.md](template.md) | Starting a new project from this template: brand, colours, mock data, which services to connect in what order. |
| [setup.md](setup.md) | Leaving demo mode and connecting the real accounts (Postgres, hosting, Cloudflare, Plektan, Telegram): status, keys, migrations. |
| [specs/](specs/) | One spec per task, split into slices. New ones start from [specs/_template.md](specs/_template.md). |
| [reference/stack.md](reference/stack.md) | Target stack vs current code, features by stage, technical decisions, open questions (Ukrainian). Prices and client agreements are kept in the Claude project, not in the repo. |
| [reference/plektan-api.md](reference/plektan-api.md) | Plektan CRM API reference (Ukrainian). |
