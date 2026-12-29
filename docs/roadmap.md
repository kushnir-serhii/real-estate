# Roadmap

The single source of truth for what is done, what is next, and in which order. `/run-implement` (`/run-impl`) reads this file. The process behind it is in [process.md](process.md).

What belongs to each stage: [reference/stack.md](reference/stack.md) → «Функціонал за етапами».

## Status

| # | Spec | Status | Depends on |
| --- | --- | --- | --- |
| 001 | [Scaffold: Next.js app](specs/001-scaffold.md) | done | — |
| 002 | [Data model](specs/002-data-model.md) | done | 001 |
| 003 | [Plektan sync](specs/003-plektan-sync.md) | done | 002 |
| 004 | [Site shell + static pages](specs/004-site-shell.md) | done | 001 |
| 005 | [Catalog + property page](specs/005-catalog.md) | done | 002, 004 |
| 006 | [Leads: forms → database → Plektan → Telegram](specs/006-leads.md) | done | 002, 004 |
| 007 | [Admin: sign-in + leads](specs/007-admin-leads.md) | done | 002, 006 |
| 008 | [Admin: properties + photos](specs/008-admin-properties.md) | done | 003, 007 |
| 009 | [SEO](specs/009-seo.md) | done | 005, 007 |
| 010 | [AI assistant](specs/010-ai-assistant.md) | done | 005, 006 |
| 011 | [Demo mode: a local-first template](specs/011-demo-template.md) | done | 010 |
| 012 | [Premium redesign: Midnight Sky](specs/012-premium-redesign.md) | done | 011 |
| 013 | [Public pages render without JavaScript](specs/013-no-js-rendering.md) | done | 012 |
| 014 | [Styled selects and the team on «Про нас»](specs/014-selects-and-team.md) | done | 013 |
| 015 | [Blog](specs/015-blog.md) | done | 014 |
| 016 | [UML diagrams: database, Plektan and where the mock data is](specs/016-uml-diagrams.md) | done | 015 |
| 017 | [Launch hardening: leads that wait for keys, sync guard, cleanup](specs/017-launch-hardening.md) | done | 016 |
| 018 | [Redesign: Diplomat Hall brand, new type, wider layout](specs/018-diplomat-hall-redesign.md) | done | 017 |
| 019 | [Visitor accounts with Google: saved properties on every device](specs/019-user-accounts.md) | done | 018 |
| 020 | [Email + password accounts (optional, needs a mail service)](specs/020-email-accounts.md) | draft | 019 |
| 021 | [Premium home: blue palette, Playfair headings, sharp shapes, price histogram, motion](specs/021-premium-home.md) | done | 018 |
| 022 | [Stack move: Payload CMS + Postgres on a plain Node server](specs/022-railway-payload.md) | done | 021 |
| 023 | [Production on a HostPro VPS](specs/023-hostpro-vps.md) | draft | 022 |
| 024 | [Visitor sign-in with Google on Payload](specs/024-google-sign-in-payload.md) | draft | 022 |
| 025 | [Catalog: єОселя, shelter, backup power, neighbourhoods and metro](specs/025-amenities-and-places.md) | done | 022 |
| 026 | [3D map: catalog, property page and address picker in the admin](specs/026-map.md) | ready | 025 |

Statuses: `draft` → `ready` → `in-progress` → `done` (meaning in [process.md](process.md#statuses)). The status here and in the spec's header must match.

## Plan

Read top to bottom; the next spec is the first one that isn't `done`. Specs in one wave don't depend on each other and can run in parallel; otherwise they are built in the listed order.

| Wave | Specs (in order) |
| --- | --- |
| 1 | 001 |
| 2 | 002, 004 |
| 3 | 003, 005, 006 |
| 4 | 007 |
| 5 | 008, 009 |
| 6 | 010 |
| 7 | 011 |
| 8 | 012 |
| 9 | 013 |
| 10 | 014 |
| 11 | 015 |
| 12 | 016 |
| 13 | 017 |
| 14 | 018 |
| 15 | 021 |
| 16 | 019 |
| 17 | 022 |
| 18 | 025 |
| 19 | 026 |

- 020 is optional and not in a wave: add it when visitors without Google need accounts.
- 022 is approved (2026-12-28); 023 waits for the client to pay for the VPS. Real Google sign-in on Payload is spec 024 (draft; Google only, no mail service), built after 022.
- To change the order, edit this table.
- To make a spec buildable, review it and set it to `ready` here and in the spec.
- New spec: copy [specs/_template.md](specs/_template.md), take the next number, add a row to **Status** and put it in a wave.

## Later (stage 2+, not specced)
Reviews; saved searches + Telegram alerts, price-drop alerts, XML feed to LUN, simple lead pipeline in the admin. On top of the map (026): walking time to the metro with a filter; shelters, schools and shops nearby; drawing your own area; a saved area with Telegram alerts; price per m² by district. See [reference/stack.md](reference/stack.md) → «Можливий функціонал».
