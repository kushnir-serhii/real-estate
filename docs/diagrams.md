# UML diagrams

Diagrams of how the **Diplomat Hall** real estate project is built around Payload, Postgres and Plektan, and where the mock data lives. They are written in [Mermaid](https://mermaid.js.org/) (GitHub and the VS Code Markdown preview render it) and describe the code **as of spec 025**. Product context: [product.md](product.md).

This file is the single source. `docs/diagrams.html` is generated from it: a self-contained viewer (no network, opens by double-click) where hovering or focusing any block shows a small tooltip with its marker and a short description. Elsewhere, for example on GitHub, the same text is in the «Blocks» table under each diagram.

## Legend

Every block carries one marker, written as text in its label (never by colour alone) and in the «Data» column of its table.

| Marker | Meaning |
| --- | --- |
| `real` | The production path: Postgres, Payload, R2, Cloudflare and the live Plektan, Telegram, LLM, Turnstile and geocoder calls. Wired in code, **production is not set up yet**. |
| `mock` | Exists only for demo or fixture mode: the SQLite demo file, the typed seed and its loader, the demo sign-ins, local photo files, service fixtures and the agency constants. |
| `seam` | Code that serves both worlds and picks one by env: the `src/lib/db/*` facades, Payload itself, each service client's entry and `photo-url.ts`. |

A dash in the «Data» column means the block holds no data (a person or a trigger). In the diagrams a `mock` block has a dashed border and a dotted arrow leads to it.

## Blocks tables

Under every diagram there is a table with one row per block:

| Column | Content |
| --- | --- |
| `Block` | The key that matches the block in the Mermaid source: the node id in a flowchart, the class name in a class diagram, the participant or actor alias in a sequence diagram, the state id in a state diagram. |
| `Data` | `real`, `mock`, `seam` or a dash. |
| `What it is` | One plain sentence of at most 140 characters. It is the tooltip text. |
| `Code` | The path in the repo and the env variable that switches the block, if any. Shown in the table only. |

`pnpm diagrams` fails when a block has no row, when a row matches no block, or when a sentence is longer than 140 characters.

## Regenerating the viewer

```sh
pnpm diagrams
```

The generator reads this file, renders each diagram with Mermaid in the Playwright Chromium (offline, nothing is downloaded), checks the tables against the diagrams and writes `docs/diagrams.html`, which is committed. Edit this file, run the command, commit both files.

## 1. System context

Who uses the system, what it is made of, and, next to the `real` blocks, their `mock` twins; the env variable that picks each side is on the arrow or in the block. With no env at all the app runs on the mock side: that is the demo. Development runs on Vercel with Neon; production is a HostPro server with Cloudflare in front (spec 023, not set up yet).

```mermaid
flowchart LR
    visitor(["Visitor"])
    manager(["Manager"])
    admin(["Staff"])

    edge["Cloudflare proxy<br/>production only<br/>[real]"]
    cron["Scheduler<br/>/api/cron/*<br/>[real]"]

    app["Next.js app + Payload<br/>Node server<br/>[seam]"]
    consts["Agency constants<br/>src/constants<br/>[mock]"]

    facade["Data facades<br/>src/lib/db<br/>[seam]"]
    payload["Payload CMS<br/>/admin and /api/cms<br/>[seam]"]
    photourl["photo-url.ts<br/>[seam]"]
    clients["Service clients<br/>plektan, telegram, llm,<br/>turnstile, geocode<br/>[seam]"]

    subgraph data["Data"]
        pg["Postgres<br/>Neon or HostPro<br/>[real]"]
        sqlite["SQLite demo file<br/>[mock]"]
        r2["Cloudflare R2<br/>photo bucket<br/>[real]"]
        localmedia["Local photo files<br/>[mock]"]
    end

    subgraph ext["External services"]
        plektan["Plektan CRM API<br/>PLEKTAN_API_KEY<br/>[real]"]
        plektanfx["Plektan fixtures<br/>PLEKTAN_FIXTURE_SET<br/>PLEKTAN_LEADS_FIXTURE<br/>[mock]"]
        telegram["Telegram Bot API<br/>TELEGRAM_BOT_TOKEN<br/>[real]"]
        telegramfx["Telegram fixture<br/>TELEGRAM_FIXTURE<br/>[mock]"]
        llm["LLM API<br/>LLM_API_KEY<br/>[real]"]
        llmfx["Scripted assistant<br/>[mock]"]
        turnstile["Cloudflare Turnstile<br/>TURNSTILE_SECRET_KEY<br/>[real]"]
        turnstilefx["Turnstile pass-through<br/>[mock]"]
        geocoder["Nominatim geocoder<br/>GEOCODER_CONTACT_EMAIL<br/>[real]"]
        geocoderfx["Geocoder fixture<br/>[mock]"]
    end

    visitor --> edge
    admin --> edge
    edge -->|"X-Origin-Auth header"| app
    cron --> app
    app -.-> consts
    app --> facade
    app --> payload
    app --> photourl
    app --> clients
    facade --> payload

    payload -->|"DATABASE_URL set"| pg
    payload -.->|"DATABASE_URL empty"| sqlite
    payload -->|"R2 keys set"| r2
    payload -.->|"no R2 keys"| localmedia
    photourl --> r2
    photourl -.-> localmedia

    clients -->|"key set"| plektan
    clients -.->|"no key"| plektanfx
    clients -->|"token set"| telegram
    clients -.->|"fixture set"| telegramfx
    clients -->|"key set"| llm
    clients -.->|"no key"| llmfx
    clients -->|"secret set"| turnstile
    clients -.->|"no secret"| turnstilefx
    clients -->|"email set"| geocoder
    clients -.->|"no email"| geocoderfx
    telegram --> manager

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065
    classDef person fill:#f3f4f6,stroke:#4b5563,color:#111827

    class edge,cron,pg,r2,plektan,telegram,llm,turnstile,geocoder real
    class consts,sqlite,localmedia,plektanfx,telegramfx,llmfx,turnstilefx,geocoderfx mock
    class app,facade,payload,photourl,clients seam
    class visitor,manager,admin person
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `visitor` | — | A person browsing the catalog, using the favourites, the lead forms and the AI assistant. | `src/app/(app)/(site)` |
| `manager` | — | An agency manager who receives a Telegram message for every new lead. | — |
| `admin` | — | An agency staff member with an admin or realtor account who works in the admin. | `/admin` |
| `edge` | real | Cloudflare in front of the production server: DNS, TLS, WAF and Access for the admin. | `src/proxy.ts`, `ORIGIN_SECRET`, `CF_ACCESS_AUD`, spec 023 |
| `cron` | real | The scheduler that calls the cron routes: GitHub Actions in development, the server's cron in production. | `.github/workflows/sync.yml`, `CRON_SECRET`, `src/app/api/cron/*` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app`, `next.config.ts` |
| `consts` | mock | The demo agency's name, contacts, texts, navigation and city places, constants until a real agency's data replaces them. | `src/constants/*` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/*` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `photourl` | seam | Turns a stored photo key into a URL: R2, a file served by the CMS, or a placeholder. | `src/lib/photos/photo-url.ts`, `src/lib/photos/cloudflare-image.ts`, `src/lib/db/payload/media-key.ts`, `NEXT_PUBLIC_IMAGE_LOADER` |
| `clients` | seam | One small client per external service; each picks the live API or its fixture from env on every call. | `src/lib/{plektan,telegram,llm,turnstile,geocode}/` |
| `pg` | real | Postgres behind DATABASE_URL: Neon in development, the HostPro server in production. | `src/payload/database.ts`, `src/migrations/`, `DATABASE_URL` |
| `sqlite` | mock | A local SQLite file with the demo data, used when DATABASE_URL is empty. | `.data/cms-demo.db`, `PAYLOAD_DATA_DIR` |
| `r2` | real | Cloudflare R2 holds property, agent and post photos; the server writes them through the S3 API. | `src/payload/storage.ts`, `R2_*` |
| `localmedia` | mock | Photo files on the local disk, used when the R2 keys are empty. | `.data/media` |
| `plektan` | real | The Plektan CRM API: the source of synced properties and agents, and the target of the leads that we send back. | `src/lib/plektan/client.ts`, `PLEKTAN_API_KEY` |
| `plektanfx` | mock | Canned Plektan answers and canned lead results, so sync and lead delivery run locally without a key. | `src/lib/plektan/fixtures/*`, `PLEKTAN_FIXTURE_SET`, `PLEKTAN_LEADS_FIXTURE` |
| `telegram` | real | The Telegram bot that sends each new lead to the managers' chat. | `src/lib/telegram/client.ts`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MANAGER_CHAT_ID` |
| `telegramfx` | mock | A fixture that logs the message instead of sending it, or fails on purpose to test the retry. | `src/lib/telegram/client.ts`, `TELEGRAM_FIXTURE` |
| `llm` | real | The OpenAI chat API that powers the property assistant. | `src/lib/llm/client.ts`, `LLM_API_KEY`, `LLM_MODEL` |
| `llmfx` | mock | A scripted assistant that answers without any model, used when there is no API key. | `src/lib/llm/fixtures/*` |
| `turnstile` | real | Cloudflare Turnstile checks that a lead form was filled in by a person. | `src/lib/turnstile/verify.ts`, `TURNSTILE_SECRET_KEY` |
| `turnstilefx` | mock | With an empty secret every token passes, so forms work locally without the widget keys. | `src/lib/turnstile/verify.ts` |
| `geocoder` | real | The Nominatim geocoder that finds coordinates for properties that have none. | `src/lib/geocode/client.ts`, `GEOCODER_CONTACT_EMAIL` |
| `geocoderfx` | mock | A fixture that returns fixed coordinates for known addresses and never touches the network. | `src/lib/geocode/fixture.ts` |

## 2. Mock-data map

Every place where mock data lives and what reads it. All of it is `mock`; the blocks around it show who picks it. With no env at all everything on this page is what the app runs on. The seed loader adds only rows that are missing, so edits survive a restart; «Скинути демо-дані» empties the demo and loads it again (staff accounts stay). On Postgres the loader runs only by hand, with `pnpm payload:seed`.

```mermaid
flowchart LR
    app["Next.js app + Payload<br/>Node server<br/>[seam]"]
    facade["Data facades<br/>src/lib/db<br/>[seam]"]
    payload["Payload CMS<br/>/admin and /api/cms<br/>[seam]"]
    photourl["photo-url.ts<br/>[seam]"]
    clients["Service clients<br/>plektan, telegram, llm,<br/>turnstile, geocode<br/>[seam]"]

    subgraph repo["Committed in the repo"]
        consts["Agency constants<br/>src/constants<br/>[mock]"]
        seed["Typed demo seed<br/>src/lib/demo/seed<br/>[mock]"]
        placeholders["Placeholder photos<br/>public/placeholders<br/>[mock]"]
    end

    subgraph runtime["Created while the app runs"]
        loader["Seed loader<br/>src/payload/seed.ts<br/>[mock]"]
        sqlite["SQLite demo file<br/>[mock]"]
        localmedia["Local photo files<br/>[mock]"]
        demoadmin["Demo admin sign-in<br/>[mock]"]
        stub["Demo consent page<br/>[mock]"]
        visitorsession["Demo visitor cookie<br/>[mock]"]
    end

    subgraph fx["Service fixtures"]
        plektanfx["Plektan fixtures<br/>PLEKTAN_FIXTURE_SET<br/>PLEKTAN_LEADS_FIXTURE<br/>[mock]"]
        telegramfx["Telegram fixture<br/>TELEGRAM_FIXTURE<br/>[mock]"]
        llmfx["Scripted assistant<br/>[mock]"]
        turnstilefx["Turnstile pass-through<br/>[mock]"]
        geocoderfx["Geocoder fixture<br/>[mock]"]
    end

    app -.->|"imports"| consts
    app --> facade
    app --> photourl
    app --> clients
    facade --> payload

    payload -.->|"DATABASE_URL empty"| sqlite
    payload -.->|"on start"| loader
    loader -.-> seed
    loader -.-> sqlite
    loader -.->|"copies"| placeholders
    loader -.-> localmedia
    payload -.->|"no R2 keys"| localmedia
    photourl -.->|"placeholder keys"| placeholders
    payload -.->|"demo only"| demoadmin
    app -.->|"demo only"| stub
    stub -.-> visitorsession

    clients -.->|"no key"| plektanfx
    clients -.->|"fixture set"| telegramfx
    clients -.->|"no key"| llmfx
    clients -.->|"no secret"| turnstilefx
    clients -.->|"no email"| geocoderfx
    llmfx -.->|"catalog keywords"| consts

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065

    class consts,seed,placeholders,loader,sqlite,localmedia,demoadmin,stub,visitorsession,plektanfx,telegramfx,llmfx,turnstilefx,geocoderfx mock
    class app,facade,payload,photourl,clients seam
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app`, `next.config.ts` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/*` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `photourl` | seam | Turns a stored photo key into a URL: R2, a file served by the CMS, or a placeholder. | `src/lib/photos/photo-url.ts`, `src/lib/photos/cloudflare-image.ts`, `src/lib/db/payload/media-key.ts`, `NEXT_PUBLIC_IMAGE_LOADER` |
| `clients` | seam | One small client per external service; each picks the live API or its fixture from env on every call. | `src/lib/{plektan,telegram,llm,turnstile,geocode}/` |
| `consts` | mock | The demo agency's name, contacts, texts, navigation and city places, constants until a real agency's data replaces them. | `src/constants/*` |
| `seed` | mock | Builds the typed demo rows: listings, agents, pages, posts, leads, chats and one visitor. | `src/lib/demo/seed/*` |
| `placeholders` | mock | Stock photos that the seed's photo keys point to, committed so the demo shows pictures without any storage. | `public/placeholders/*` |
| `loader` | mock | Loads the typed seed through the Payload Local API in foreign-key order and leaves existing rows as they are. | `src/payload/seed.ts`, `src/payload/init-demo.ts`, `pnpm payload:seed` |
| `sqlite` | mock | A local SQLite file with the demo data, used when DATABASE_URL is empty. | `.data/cms-demo.db`, `PAYLOAD_DATA_DIR` |
| `localmedia` | mock | Photo files on the local disk, used when the R2 keys are empty. | `.data/media` |
| `demoadmin` | mock | The demo admin whose sign-in form is prefilled; its password is public and it exists only on SQLite. | `src/payload/init-demo.ts` |
| `stub` | mock | A stand-in for Google on the SQLite demo: a page with Continue and Cancel that sends a demo code back. | `src/app/(app)/demo/google/page.tsx` |
| `visitorsession` | mock | A signed httpOnly cookie with the demo visitor's id, name and session version. | `src/lib/demo/visitor-session.ts`, `DEMO_SESSION_SECRET` |
| `plektanfx` | mock | Canned Plektan answers and canned lead results, so sync and lead delivery run locally without a key. | `src/lib/plektan/fixtures/*`, `PLEKTAN_FIXTURE_SET`, `PLEKTAN_LEADS_FIXTURE` |
| `telegramfx` | mock | A fixture that logs the message instead of sending it, or fails on purpose to test the retry. | `src/lib/telegram/client.ts`, `TELEGRAM_FIXTURE` |
| `llmfx` | mock | A scripted assistant that answers without any model, used when there is no API key. | `src/lib/llm/fixtures/*` |
| `turnstilefx` | mock | With an empty secret every token passes, so forms work locally without the widget keys. | `src/lib/turnstile/verify.ts` |
| `geocoderfx` | mock | A fixture that returns fixed coordinates for known addresses and never touches the network. | `src/lib/geocode/fixture.ts` |

## 3. Data seam

How one call reaches the database. Pages, actions and route handlers import only the facade. The facade adds caching and loads the Payload driver on demand. The driver calls the Payload Local API: public reads run under the collection `access` rules, server-only work passes `overrideAccess`. Which database is behind Payload is decided by `DATABASE_URL` alone, so nothing above it branches. Next to it are the two other seams: who is signed in, and where a photo comes from.

```mermaid
classDiagram
    direction TB

    class Callers["Callers"]:::person {
        pages and layouts
        server actions
        route handlers
    }
    class Facade["Data facades [seam]"]:::seam {
        +getPublishedProperties() PropertyPage
        -loadDriver() PropertiesDriver
        unstable_cache and cache tags
    }
    class Contract["Driver contract [seam]"]:::seam {
        <<interface>>
        +fetchPublishedProperties()
        +fetchPropertyBySlug()
    }
    class PayloadDriver["Payload driver [real]"]:::real {
        src/lib/db/payload
    }
    class DataDriver["data-driver.ts [seam]"]:::seam {
        +isDemoMode() boolean
        +getCacheScope() string
    }
    class Payload["Payload CMS [seam]"]:::seam {
        Local API
        +access per collection
        +hooks revalidate the cache
    }
    class Postgres["Postgres [real]"]:::real
    class SQLite["SQLite demo file [mock]"]:::mock
    class StaffSession["getStaffUser() [real]"]:::real {
        Payload auth cookie
    }
    class PhotoUrl["photo-url.ts [seam]"]:::seam {
        +photoUrl(key) string
    }
    class R2["Cloudflare R2 [real]"]:::real
    class LocalMedia["Local photo files [mock]"]:::mock

    Callers --> Facade : imports only this
    Facade ..> DataDriver : cache scope
    Facade ..> Contract : returns
    PayloadDriver ..|> Contract
    Facade ..> PayloadDriver : loads on demand
    PayloadDriver --> Payload
    Payload --> Postgres : DATABASE_URL set
    Payload --> SQLite : DATABASE_URL empty

    Callers --> StaffSession : staff routes
    StaffSession --> Payload

    Callers --> PhotoUrl
    PhotoUrl --> R2 : public URL set
    PhotoUrl --> LocalMedia : served by the CMS

    note for Facade "Callers never see the driver. Contract tests run on SQLite always and on Postgres in CI."
    note for Payload "The database has no row rules. The access functions in src/payload/access.ts are the guard."

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065
    classDef person fill:#f3f4f6,stroke:#4b5563,color:#111827
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `Callers` | — | Pages, layouts, server actions and route handlers; they import the facade and never the driver. | `src/app`, `src/features` |
| `Facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/*` |
| `Contract` | seam | The TypeScript interfaces the driver implements, checked by contract tests. | `src/lib/db/driver-types.ts`, `src/lib/db/*-contract.test.ts` |
| `PayloadDriver` | real | The Payload Local API calls behind every data module. | `src/lib/db/payload/*` |
| `DataDriver` | seam | Says whether the app runs the SQLite demo or Postgres, and scopes the data cache to it. | `src/lib/data-driver.ts`, `DATABASE_URL` |
| `Payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `Postgres` | real | Postgres behind DATABASE_URL: Neon in development, the HostPro server in production. | `src/payload/database.ts`, `src/migrations/`, `DATABASE_URL` |
| `SQLite` | mock | A local SQLite file with the demo data, used when DATABASE_URL is empty. | `.data/cms-demo.db`, `PAYLOAD_DATA_DIR` |
| `StaffSession` | real | Returns the signed-in staff member of a request, or nobody, for the routes of the site itself. | `src/lib/auth/require-staff.ts` |
| `PhotoUrl` | seam | Turns a stored photo key into a URL: R2, a file served by the CMS, or a placeholder. | `src/lib/photos/photo-url.ts`, `src/lib/photos/cloudflare-image.ts`, `src/lib/db/payload/media-key.ts`, `NEXT_PUBLIC_IMAGE_LOADER` |
| `R2` | real | Cloudflare R2 holds property, agent and post photos; the server writes them through the S3 API. | `src/payload/storage.ts`, `R2_*` |
| `LocalMedia` | mock | Photo files on the local disk, used when the R2 keys are empty. | `.data/media` |

## 4. Domain model

The Payload collections and the `settings` global, with key fields only. Every one is `real`: on Postgres it is created by the committed migrations; the SQLite demo pushes the same schema. Ids are uuid strings. The note on each class is its access rule. Staff means a signed-in `users` account (`admin` or `realtor`); server code passes `overrideAccess` and is not bound by the rules. A field marked `PLEKTAN` is owned by the Plektan integration. On `properties` the three signs (`is_eoselya`, `has_shelter`, `has_backup_power`) and `microdistrict` are set by staff in either source mode and the sync never writes them; `metro` comes from Plektan for synced listings.

```mermaid
classDiagram
    direction TB

    class property_source["property_source [real]"]:::real {
        <<enumeration>>
        plektan
        admin
    }
    class property_status["property_status [real]"]:::real {
        <<enumeration>>
        published
        hidden
    }
    class deal["deal [real]"]:::real {
        <<enumeration>>
        sell
        rent_long
        rent_day
    }
    class property_type["property_type [real]"]:::real {
        <<enumeration>>
        flat
        house
        commercial
        plot
    }
    class currency["currency [real]"]:::real {
        <<enumeration>>
        UAH
        USD
        EUR
    }
    class lead_kind["lead_kind [real]"]:::real {
        <<enumeration>>
        property_request
        general
        ai
    }
    class delivery_status["delivery_status [real]"]:::real {
        <<enumeration>>
        pending
        sent
        failed
        skipped
    }
    class user_role["user_role [real]"]:::real {
        <<enumeration>>
        admin
        realtor
    }

    class users["users [real]"]:::real {
        +uuid id PK
        +text email
        +user_role role
    }
    class customers["customers [real]"]:::real {
        +uuid id PK
        +text email
        +int session_version
    }
    class favorites["favorites [real]"]:::real {
        +uuid customer FK
        +uuid property FK
    }
    class agents["agents [real]"]:::real {
        +uuid id PK
        +property_source source PLEKTAN
        +text external_id PLEKTAN
        +uuid photo FK
        +boolean is_active
    }
    class agent_photos["agent-photos [real]"]:::real {
        +uuid id PK
        +text source_url PLEKTAN
    }
    class properties["properties [real]"]:::real {
        +uuid id PK
        +property_source source PLEKTAN
        +text external_id PLEKTAN
        +property_status status
        +deal deal
        +property_type property_type
        +currency currency
        +int price_amount
        +int price_usd
        +text slug
        +uuid[] photos
        +uuid agent FK
        +json raw PLEKTAN
        +date source_updated_at PLEKTAN
        +date published_at
        +date hidden_at
        +boolean is_exclusive
        +boolean is_eoselya
        +boolean has_shelter
        +boolean has_backup_power
        +text district
        +text microdistrict
        +text metro
    }
    class property_photos["property-photos [real]"]:::real {
        +uuid id PK
        +uuid property FK
        +text source_url PLEKTAN
        +sizes w480 w960 w1600
    }
    class leads["leads [real]"]:::real {
        +uuid id PK
        +lead_kind kind
        +uuid property FK
        +text client_request_id
        +delivery_status plektan_status PLEKTAN
        +int plektan_attempts PLEKTAN
        +text plektan_item_id PLEKTAN
        +delivery_status telegram_status
        +int telegram_attempts
    }
    class posts["posts [real]"]:::real {
        +uuid id PK
        +text slug
        +text category
        +text status
        +uuid cover FK
        +uuid author FK
        +uuid[] related_properties
    }
    class post_covers["post-covers [real]"]:::real {
        +uuid id PK
        +uuid post FK
    }
    class pages["pages [real]"]:::real {
        +uuid id PK
        +text slug
        +boolean is_draft
        +boolean noindex
    }
    class settings["settings [real]"]:::real {
        +property_source properties_source PLEKTAN
        +json exchange_rates
        +text sync_cursor PLEKTAN
        +date last_sync_at
    }
    class ai_conversations["ai-conversations [real]"]:::real {
        +uuid id PK
        +uuid property FK
        +uuid lead FK
        +json proposal
        +int message_count
        +number cost_usd
        +text ip_hash
    }
    class ai_messages["ai-messages [real]"]:::real {
        +uuid id PK
        +uuid conversation FK
        +text role
        +text client_message_id
    }
    class ai_usage["ai-usage [real]"]:::real {
        +text month
        +int input_tokens
        +int output_tokens
        +number cost_usd
    }

    agents "1" --> "0..*" properties : agent
    agent_photos "0..1" <-- "0..*" agents : photo
    properties "1" --> "0..*" property_photos : photos
    properties "0..1" <-- "0..*" leads : property
    properties "0..1" <-- "0..*" ai_conversations : property
    leads "0..1" <-- "0..1" ai_conversations : lead
    ai_conversations "1" --> "0..*" ai_messages : conversation
    agents "0..1" <-- "0..*" posts : author
    posts "1" --> "0..1" post_covers : cover
    posts "0..*" --> "0..3" properties : related_properties
    customers "1" --> "0..100" favorites : customer
    properties "1" --> "0..*" favorites : property

    property_source <.. agents
    property_source <.. properties
    property_source <.. settings
    property_status <.. properties
    deal <.. properties
    property_type <.. properties
    currency <.. properties
    lead_kind <.. leads
    delivery_status <.. leads
    user_role <.. users

    note for users "Admin reads and writes all, a realtor reads and updates only their own account."
    note for customers "An admin or the visitor. Never the admin panel. Accounts are created by server code."
    note for favorites "Only the owner reads, adds and removes. At most 100, one row per pair."
    note for agents "Public reads active ones. Staff write, only an admin deletes."
    note for agent_photos "Public read. Staff write."
    note for properties "Public reads published. raw, house and agent are staff only. Writes depend on the source of truth."
    note for property_photos "Public reads photos of published properties and of ones hidden under 7 days ago."
    note for leads "Staff read, nobody creates or edits over REST, an admin deletes. The site writes in server code."
    note for posts "Public reads published. Staff write, an admin deletes."
    note for post_covers "Public reads covers of published posts. Staff write."
    note for pages "Public read. Staff write, an admin deletes."
    note for settings "Admin only. Server code reads it with overrideAccess."
    note for ai_conversations "Staff read. Written by server code."
    note for ai_messages "Staff read. Written by server code."
    note for ai_usage "Staff read. Written by server code."

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `property_source` | real | Says who owns a record, the Plektan sync or the admin; used by agents, properties and the settings switch. | `src/payload/fields.ts` |
| `property_status` | real | The public state of a property: published, or hidden (draft, sold or vanished from Plektan). | `src/payload/collections/properties.ts` |
| `deal` | real | The kind of deal: sale, long-term rent or daily rent. | `src/lib/db/property-values.ts` |
| `property_type` | real | The kind of property: flat, house, commercial or plot. | `src/lib/db/property-values.ts` |
| `currency` | real | The currency of a price: UAH, USD or EUR. | `src/lib/db/property-values.ts` |
| `lead_kind` | real | Where a lead came from: a property request, the general form or the AI assistant. | `src/payload/collections/leads.ts` |
| `delivery_status` | real | The state of sending a lead to Plektan or Telegram: pending, sent, failed or skipped. | `src/payload/collections/leads.ts` |
| `user_role` | real | The role of a staff account: admin does everything, realtor works with content and reads leads. | `src/payload/access.ts` |
| `users` | real | Staff accounts with email and password, the only ones that can open the admin. | `src/payload/collections/users.ts` |
| `customers` | real | Visitor accounts that keep saved properties and can never open the admin. | `src/payload/collections/customers.ts` |
| `favorites` | real | The properties a signed-in visitor saved, up to 100 each. | `src/payload/collections/favorites.ts` |
| `agents` | real | The people shown as contacts on a property; Plektan agents are synced, others are added in the admin. | `src/payload/collections/agents.ts` |
| `agent_photos` | real | Agent portraits, one small WebP each. | `src/payload/collections/agent-photos.ts` |
| `properties` | real | The listings with price, area, address, status, ordered photos and, for Plektan ones, the raw payload. | `src/payload/collections/properties.ts` |
| `property_photos` | real | The photo files of properties with their WebP sizes; the order is kept on the property. | `src/payload/collections/property-photos.ts` |
| `leads` | real | Every request a visitor sends, saved before any delivery, with the delivery state for Plektan and Telegram. | `src/payload/collections/leads.ts` |
| `posts` | real | Blog posts in Markdown with a category, tags, a cover, an author and related properties. | `src/payload/collections/posts.ts` |
| `post_covers` | real | Blog cover files with their WebP sizes. | `src/payload/collections/post-covers.ts` |
| `pages` | real | Static pages written in Markdown, with their search-engine settings and draft flag. | `src/payload/collections/pages.ts` |
| `settings` | real | The single settings record: which source owns properties, the sync cursor and the exchange rates. | `src/payload/globals/settings.ts` |
| `ai_conversations` | real | One assistant chat with its page, property, lead, proposal, spend and a salted hash of the visitor IP. | `src/payload/collections/assistant.ts` |
| `ai_messages` | real | The transcript of an assistant chat, deleted with the conversation. | `src/payload/collections/assistant.ts` |
| `ai_usage` | real | One row per month with the tokens and cost spent on the assistant, used for the monthly cap. | `src/payload/collections/assistant.ts` |

## 5. Public read

A catalog request goes through the facade and the Next.js data cache. A cache hit never reaches the database. On a miss the driver asks Payload as an anonymous caller, so the collection `access` limits it to published rows. Collection hooks expire the cache tags when something is edited in the admin. The options of the location filter (districts, neighbourhoods and metro stations of published properties) come the same way through `getPublishedPlaces()`.

```mermaid
sequenceDiagram
    actor visitor as Visitor
    participant app as Next.js app [seam]
    participant facade as Data facades [seam]
    participant cache as Next.js data cache [seam]
    participant driver as Payload driver [real]
    participant payload as Payload CMS [seam]
    participant pg as Postgres [real]
    participant sqlite as SQLite demo file [mock]

    visitor->>app: GET /catalog with filters
    app->>facade: getPublishedProperties(filters)
    facade->>cache: unstable_cache with key and tag properties
    Note over visitor,app: Filters include the signs (all must hold) and places (any may match)
    Note over facade,cache: Key includes getCacheScope()
    alt cache hit
        cache-->>facade: cached PropertyPage
    else cache miss
        cache->>facade: run the loader
        facade->>driver: fetchPublishedProperties(filters)
        driver->>payload: find properties, overrideAccess false, no user
        Note over payload: Access allows published rows only, staff-only fields are dropped
        alt DATABASE_URL set
            payload->>pg: select
            pg-->>payload: rows and total
        else DATABASE_URL empty
            payload->>sqlite: select
            sqlite-->>payload: rows and total
        end
        payload-->>driver: documents
        driver-->>facade: PropertyPage
        facade->>cache: keep the result under tag properties
    end
    facade-->>app: PropertyPage
    app-->>visitor: catalog HTML
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `visitor` | — | A person browsing the catalog, using the favourites, the lead forms and the AI assistant. | `src/app/(app)/(site)` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app`, `next.config.ts` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/*` |
| `cache` | seam | The Next.js data cache around every public read; CMS edits and the sync expire it by tag. | `unstable_cache` in `src/lib/db/*`, `src/payload/hooks/revalidate.ts` |
| `driver` | real | The Payload Local API calls behind every data module. | `src/lib/db/payload/properties.ts` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `pg` | real | Postgres behind DATABASE_URL: Neon in development, the HostPro server in production. | `src/payload/database.ts`, `src/migrations/`, `DATABASE_URL` |
| `sqlite` | mock | A local SQLite file with the demo data, used when DATABASE_URL is empty. | `.data/cms-demo.db`, `PAYLOAD_DATA_DIR` |

## 6. Plektan API and our model

The six methods that `src/lib/plektan/index.ts` exports, next to the live API and its fixture twin, and the collections that each one feeds or reads. `search` and `view` feed `properties` and their photos (`subway_station` of the list fills `metro`; the API has no field for the signs or the neighbourhood), `getContactPersons` feeds `agents`, and `addAdvert` is the only call that sends data out: it carries a lead, and its result goes back into the `plektan_` fields of `leads`. The sync also reads and writes `settings` for the source switch and the cursor. Lead delivery to Plektan has three modes: `off`, `live` and fixture.

```mermaid
classDiagram
    direction TB

    class Sync["Plektan sync [seam]"]:::seam {
        +runSync(options) SyncResult
    }
    class DeliverLead["Lead delivery [seam]"]:::seam {
        +deliverLead(id) DeliveryResult
    }
    class Client["Plektan client [seam]"]:::seam {
        +search(params) PlektanSearchPage
        +searchAll(params) PlektanSearchPage
        +view(params) PlektanViewItem
        +getContactPersons() PlektanContactPerson[]
        +getDistricts(params) PlektanDistrict[]
        +addAdvert(params) PlektanAddAdvertResult
        +resolvePlektanLeadsMode() PlektanLeadsMode
        +createPlektanClient(config) PlektanClient
    }
    class LeadsMode["Plektan leads mode [seam]"]:::seam {
        <<enumeration>>
        off
        live
        fixture ok
        fixture fail
    }
    class PlektanApi["Plektan CRM API [real]"]:::real {
        POST API_serp/search
        POST API_view/view
        POST API_user/getContactPersons
        POST API_geo/getDistricts
        POST API_view/addAdvert
    }
    class Fixtures["Plektan fixtures [mock]"]:::mock {
        +fixtureResponse(set, section, command) raw JSON
        +addAdvertFixtureResponse(mode) ADDED or error
        sets base and next
    }
    class properties["properties [real]"]:::real
    class property_photos["property-photos [real]"]:::real
    class agents["agents [real]"]:::real
    class leads["leads [real]"]:::real
    class settings["settings [real]"]:::real
    class R2["Cloudflare R2 [real]"]:::real

    Sync ..> Client : searchAll, view, getContactPersons
    DeliverLead ..> LeadsMode : asks the mode first
    DeliverLead ..> Client : addAdvert
    Client --> PlektanApi : key set
    Client ..> Fixtures : no key
    LeadsMode --> PlektanApi : live
    LeadsMode ..> Fixtures : fixture flag

    Sync --> properties : rows from search and view
    Sync --> agents : rows from getContactPersons
    Sync --> property_photos : photos from view media
    property_photos --> R2 : copied as WebP
    Sync --> settings : reads source, writes cursor
    DeliverLead --> leads : result into plektan columns

    note for Client "Env is read on every call. Without PLEKTAN_API_KEY every method answers from the fixtures except addAdvert. getDistricts has no caller in the app yet."
    note for PlektanApi "POST form to re.plektan.com with header x-auth-token and version 1.1. 15 s timeout, 2 retries on network and 5xx errors, never for addAdvert."
    note for LeadsMode "PLEKTAN_LEADS_FIXTURE wins, then PLEKTAN_API_KEY means live, otherwise off: the lead is marked skipped and Plektan is not called."
    note for Fixtures "The transport answers search, view, getContactPersons and getDistricts. addAdvert has its own flag and, with neither flag nor key, throws."

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `Sync` | seam | The Plektan import: reads listings through the Plektan client and writes properties and photos through the sync driver. | `src/lib/sync/run-sync.ts` |
| `DeliverLead` | seam | Sends a saved lead to Plektan and Telegram, each channel on its own, and writes the result back on the lead. | `src/features/leads/deliver-lead.ts` |
| `Client` | seam | The Plektan client: six methods that call the live API with a key and the fixtures without one. | `src/lib/plektan/index.ts`, `src/lib/plektan/client.ts`, `PLEKTAN_API_KEY`, `PLEKTAN_LANG` |
| `LeadsMode` | seam | How lead delivery to Plektan runs now: a fixture flag wins, then a key means live, else the channel is skipped. | `src/lib/plektan/client.ts`, `PLEKTAN_LEADS_FIXTURE`, `PLEKTAN_API_KEY` |
| `PlektanApi` | real | The Plektan CRM API: the source of synced properties and agents, and the target of the leads that we send back. | `src/lib/plektan/client.ts`, `PLEKTAN_API_KEY` |
| `Fixtures` | mock | Canned Plektan answers and canned lead results, so sync and lead delivery run locally without a key. | `src/lib/plektan/fixtures/*`, `PLEKTAN_FIXTURE_SET`, `PLEKTAN_LEADS_FIXTURE` |
| `properties` | real | The listings with price, area, address, status, ordered photos and, for Plektan ones, the raw payload. | `src/payload/collections/properties.ts` |
| `property_photos` | real | The photo files of properties with their WebP sizes; the order is kept on the property. | `src/payload/collections/property-photos.ts` |
| `agents` | real | The people shown as contacts on a property; Plektan agents are synced, others are added in the admin. | `src/payload/collections/agents.ts` |
| `leads` | real | Every request a visitor sends, saved before any delivery, with the delivery state for Plektan and Telegram. | `src/payload/collections/leads.ts` |
| `settings` | real | The single settings record: which source owns properties, the sync cursor and the exchange rates. | `src/payload/globals/settings.ts` |
| `R2` | real | Cloudflare R2 holds property, agent and post photos; the server writes them through the S3 API. | `src/payload/storage.ts`, `R2_*` |

## 7. Plektan sync

One run of `runSync` (`src/lib/sync/run-sync.ts`). It is started by the scheduler through `POST /api/cron/sync` (incremental every 30 minutes by day, full at night), or by hand with `pnpm sync`. It writes through the sync driver (`src/lib/db/sync.ts`) with the Payload Local API. Everything is read from Plektan before the first property is written, so a failing search leaves the data untouched. Without `PLEKTAN_API_KEY` the route answers `skipped` and `pnpm sync` stops; fixtures are written only with `pnpm sync --fixtures`, into a development database.

```mermaid
sequenceDiagram
    participant cron as Scheduler [real]
    participant app as Next.js app [seam]
    participant runsync as Plektan sync [seam]
    participant syncdb as Sync driver [seam]
    participant client as Plektan client [seam]
    participant plektan as Plektan CRM API [real]
    participant plektanfx as Plektan fixtures [mock]
    participant mapper as mapProperty [real]
    participant geo as Geocoder client [seam]
    participant payload as Payload CMS [seam]
    participant r2 as Cloudflare R2 [real]

    cron->>app: POST /api/cron/sync, with full=1 at night
    alt wrong secret
        app-->>cron: 401
    else no PLEKTAN_API_KEY
        app-->>cron: skipped, nothing is written
    else a run is already going
        app-->>cron: 409
    else run
        app->>runsync: runSync(mode)
        runsync->>syncdb: settings
        alt properties_source is admin
            runsync-->>app: skipped, nothing is read or written
        else properties_source is plektan
            Note over runsync: Incremental without a cursor runs as full
            runsync->>client: getContactPersons() and searchAll(deal, type, after_date)
            alt PLEKTAN_API_KEY set
                client->>plektan: POST API_user and API_serp
                plektan-->>client: agents and listing pages
            else pnpm sync --fixtures
                client->>plektanfx: fixtureResponse(PLEKTAN_FIXTURE_SET)
                plektanfx-->>client: canned agents and listings
            end
            client-->>runsync: persons and items, deduplicated by adid
            runsync->>syncdb: save agents and their photos, deactivate those that are gone
            runsync->>syncdb: load the existing plektan properties
            loop each item
                alt is_mls or state is not actual
                    runsync->>syncdb: skip, hide it if it was published
                else date_mod equals source_updated_at and published
                    Note over runsync: Unchanged, nothing is fetched or written
                else new or modified
                    runsync->>client: view(adid)
                    client-->>runsync: card with photos and agent
                    runsync->>mapper: mapProperty(item, card, rates)
                    mapper-->>runsync: row with parsed price, or skip
                    runsync->>geo: geocode(address) if it changed or lat is empty
                    geo-->>runsync: lat and lng, or none
                    runsync->>syncdb: insert as published with a new slug, or update keeping slug, SEO, signs and neighbourhood
                    runsync->>syncdb: syncPropertyPhotos(photo urls)
                    syncdb->>payload: create new photos, delete removed ones, set the order
                    payload->>r2: WebP at 480, 960 and 1600 px
                    Note over payload,r2: Without R2 keys the files stay on the local disk
                    opt a photo failed, or geocoding failed for a passing reason
                        runsync->>syncdb: source_updated_at null, revisited next run
                    end
                end
            end
            Note over runsync: One failing item is logged and counted, the run goes on
            opt full mode
                runsync->>syncdb: hide published properties that vanished from Plektan
                Note over runsync,syncdb: Refused when over half would vanish or Plektan sent nothing, unless forced
            end
            runsync->>client: view(adid) again for rows with incomplete photos
            alt no item failed
                runsync->>syncdb: sync_cursor is run start minus 10 min, last_sync_at is set
            else some item failed
                Note over runsync,syncdb: The cursor does not advance, the next run repeats
            end
            runsync-->>app: summary and cache tags
            app->>app: revalidateTag for each tag
            app-->>cron: 200, or 500 when an item failed or hiding was refused
        end
    end
    Note over app,runsync: pnpm sync runs the same code and then calls POST /api/cron/revalidate with the tags
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `cron` | real | The scheduler that calls the cron routes: GitHub Actions in development, the server's cron in production. | `.github/workflows/sync.yml`, `CRON_SECRET`, `src/app/api/cron/*` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app`, `next.config.ts` |
| `runsync` | seam | The Plektan import: reads listings through the Plektan client and writes properties and photos through the sync driver. | `src/lib/sync/run-sync.ts`, `src/app/api/cron/sync/route.ts`, `scripts/sync.ts` |
| `syncdb` | seam | The reads and writes of the sync, made with the Payload Local API. | `src/lib/db/sync.ts`, `src/lib/db/payload/sync.ts` |
| `client` | seam | The Plektan client: six methods that call the live API with a key and the fixtures without one. | `src/lib/plektan/index.ts`, `PLEKTAN_API_KEY`, `PLEKTAN_LANG` |
| `plektan` | real | The Plektan CRM API: the source of synced properties and agents, and the target of the leads that we send back. | `src/lib/plektan/client.ts`, `PLEKTAN_API_KEY` |
| `plektanfx` | mock | Canned Plektan answers and canned lead results, so sync and lead delivery run locally without a key. | `src/lib/plektan/fixtures/*`, `PLEKTAN_FIXTURE_SET`, `PLEKTAN_LEADS_FIXTURE` |
| `mapper` | real | A pure function that turns a Plektan item and card into a property, parsing the price text and skipping partner items. | `src/lib/sync/map-property.ts`, `src/lib/sync/parse-price.ts` |
| `geo` | seam | Finds coordinates for an address with Nominatim, or from fixed answers when the contact email is empty. | `src/lib/geocode/client.ts`, `GEOCODER_CONTACT_EMAIL` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `r2` | real | Cloudflare R2 holds property, agent and post photos; the server writes them through the S3 API. | `src/payload/storage.ts`, `R2_*` |

## 8. Lead delivery

A lead from the site form or from a confirmed AI assistant card. The order is fixed: checks, then the lead is saved, then the visitor gets the answer, and only after that Plektan and Telegram are called, in the background, each channel on its own. The save goes through the facade to the database. Each channel has its own mode: Plektan is `live` with a key, a fixture with `PLEKTAN_LEADS_FIXTURE`, or `off`; Telegram is `live` with a token and a chat id, a fixture with `TELEGRAM_FIXTURE`, or `off`. An `off` channel is marked `skipped` and nothing is called, so the site and the lead work with Plektan switched off. Later, when the channel is on, the cron requeues a recent `skipped` channel ([diagram 9](#9-lead-retry-cron)), and in the admin «Надіслати» on the lead card sends it once by hand, at any age. A failed call is written on the lead with a retry time and is picked up by the cron of [diagram 9](#9-lead-retry-cron).

```mermaid
sequenceDiagram
    actor visitor as Visitor
    participant app as Next.js app [seam]
    participant turnstile as Cloudflare Turnstile [real]
    participant facade as Data facades [seam]
    participant payload as Payload CMS [seam]
    participant deliver as Lead delivery [seam]
    participant plektan as Plektan CRM API [real]
    participant plektanfx as Plektan fixtures [mock]
    participant telegram as Telegram Bot API [real]
    participant telegramfx as Telegram fixture [mock]

    visitor->>app: send the lead form, or confirm the AI card
    alt site form
        app->>app: honeypot and validation
        alt TURNSTILE_SECRET_KEY set
            app->>turnstile: siteverify(token, ip)
            turnstile-->>app: success or failure
        else secret empty
            Note over app,turnstile: Turnstile pass-through [mock], every token passes
        end
        opt token rejected
            app-->>visitor: error, nothing saved, the form can be sent again
        end
        app->>facade: isPropertyPublished, getPropertyBrief
    else AI assistant card
        app->>facade: getConversation, turnstile_ok and the stored proposal must match
        Note over app,facade: No new token, Turnstile ran when the chat started (diagram 11)
    end
    app->>facade: createLead(input), idempotent on client_request_id
    facade->>payload: create lead, plektan and telegram status pending
    payload-->>facade: id
    facade-->>app: id and created
    app-->>visitor: ok, the lead is saved
    Note over app,deliver: Below runs after the response in after(), a repeated request id is not delivered again
    app->>deliver: deliverLead(id)
    deliver->>facade: getLeadForDelivery(id)
    facade-->>deliver: lead with its property
    par Plektan channel
        alt PLEKTAN_LEADS_FIXTURE set
            deliver->>plektanfx: addAdvert(request)
            plektanfx-->>deliver: ADDED (ok) or an error (fail)
        else PLEKTAN_API_KEY set
            deliver->>plektan: addAdvert(request), one try, 15 s
            plektan-->>deliver: ADDED, or an error or timeout
        else neither
            Note over deliver: Mode off, Plektan is not called
        end
        deliver->>facade: plektan_status sent with item id, failed with a retry time, or skipped
    and Telegram channel
        alt TELEGRAM_FIXTURE set
            deliver->>telegramfx: sendMessage(text)
            telegramfx-->>deliver: logged (ok) or an error (fail)
        else bot token and chat id set
            deliver->>telegram: sendMessage(text), one try, 10 s
            telegram-->>deliver: ok, or an error or timeout
            Note over telegram: The message reaches the managers' chat
        else neither
            Note over deliver: Mode off, Telegram is not called
        end
        deliver->>facade: telegram_status sent, failed with a retry time, or skipped
    end
    Note over deliver,facade: A failed call never loses the lead, it is stored with its status and attempts, and the cron retries
    Note over deliver,facade: A skipped channel is sent later by the cron, or by the admin button «Надіслати» once the channel is on
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `visitor` | — | A person browsing the catalog, using the favourites, the lead forms and the AI assistant. | `src/app/(app)/(site)` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/features/leads/submit-lead.ts`, `src/features/assistant/submit-assistant-lead.ts` |
| `turnstile` | real | Cloudflare Turnstile checks that a lead form was filled in by a person. | `src/lib/turnstile/verify.ts`, `TURNSTILE_SECRET_KEY` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/leads.ts` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `deliver` | seam | Sends a saved lead to Plektan and Telegram, each channel on its own, and writes the result back on the lead. | `src/features/leads/deliver-lead.ts` |
| `plektan` | real | The Plektan CRM API: the source of synced properties and agents, and the target of the leads that we send back. | `src/lib/plektan/client.ts`, `PLEKTAN_API_KEY` |
| `plektanfx` | mock | Canned Plektan answers and canned lead results, so sync and lead delivery run locally without a key. | `src/lib/plektan/fixtures/*`, `PLEKTAN_FIXTURE_SET`, `PLEKTAN_LEADS_FIXTURE` |
| `telegram` | real | The Telegram bot that sends each new lead to the managers' chat. | `src/lib/telegram/client.ts`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MANAGER_CHAT_ID` |
| `telegramfx` | mock | A fixture that logs the message instead of sending it, or fails on purpose to test the retry. | `src/lib/telegram/client.ts`, `TELEGRAM_FIXTURE` |

## 9. Lead retry cron

What picks up a lead whose Plektan or Telegram call failed, or whose background delivery was lost. The scheduler calls the route every 30 minutes by day with the shared secret. A lead is due when a channel is `failed`, has attempts left (5 in total, waits of 5 minutes, 15 minutes, 1 hour and 3 hours) and its retry time has come, or when a channel is still `pending` 10 minutes after the lead was saved. `deliverLead` is the same code as in [diagram 8](#8-lead-delivery), so the two channels again run on their own and the mode of each decides what is called. Before that query the run moves a channel that is now on from `skipped` back to `pending`, for leads younger than 7 days (`SKIPPED_REQUEUE_DAYS`); the stale-pending rule then delivers them in the same run. A channel still off is never touched, and a `sent` channel never goes again. A lead that ran out of Plektan or Telegram attempts also sends one Telegram alert (one message even when both ran out), so the manager can call the visitor; each channel is alerted once. Nothing here needs Plektan: with Plektan off the channel is `skipped` and is not due until it is switched on. The leads stay in the admin whatever happens.

```mermaid
sequenceDiagram
    participant cron as Scheduler [real]
    participant app as Next.js app [seam]
    participant retry as Lead retry [seam]
    participant facade as Data facades [seam]
    participant deliver as Lead delivery [seam]
    participant telegram as Telegram Bot API [real]
    participant telegramfx as Telegram fixture [mock]

    cron->>app: POST /api/cron/leads with the CRON_SECRET bearer
    Note over cron,app: The step is skipped when CRON_SECRET or CRON_SITE_URL is empty
    alt secret missing, empty or wrong
        app-->>cron: 401 unauthorized
    else secret matches
        app->>retry: retryLeads()
        retry->>facade: requeueSkippedLeads(channel, created after now minus 7 days) for each channel that is on
        Note over retry,facade: Only skipped becomes pending, attempts stay, a channel that is off is not touched
        retry->>facade: getDueLeadIds(now, stale before, max 5, limit 50)
        Note over retry,facade: Failed with attempts left and retry time reached, or pending for over 10 minutes
        facade-->>retry: lead ids, oldest first
        loop each lead id
            retry->>deliver: deliverLead(id)
            Note over retry,deliver: Only due channels run, sent and skipped ones are left alone
            deliver-->>retry: plektan and telegram outcome
            Note over retry: A database error is counted for that lead, the run goes on
        end
        opt Telegram mode is not off
            retry->>facade: getLeadsToAlert(a channel failed, 5 attempts, not alerted)
            facade-->>retry: leads with the channels that never worked
            loop each such lead
                alt TELEGRAM_FIXTURE set
                    retry->>telegramfx: one alert with name and phone
                    telegramfx-->>retry: logged (ok) or an error (fail)
                else bot token and chat id set
                    retry->>telegram: one alert with name and phone
                    telegram-->>retry: ok, or an error
                end
                retry->>facade: markLeadAlerted(id, channels) only after a successful send
            end
        end
        app-->>cron: 200 with processed, sent, failed and alerts
    end
    Note over cron,app: Any other failure gives 500, the leads stay saved and the next run tries again
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `cron` | real | The scheduler that calls the cron routes: GitHub Actions in development, the server's cron in production. | `.github/workflows/sync.yml`, `CRON_SECRET`, `src/app/api/cron/*` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app/api/cron/leads/route.ts`, `src/lib/cron/check-cron-secret.ts` |
| `retry` | seam | One cron run: requeues skipped channels that are on, delivers due leads, then alerts on exhausted ones. | `src/features/leads/retry-leads.ts`, `src/features/leads/retry-schedule.ts` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/leads.ts` |
| `deliver` | seam | Sends a saved lead to Plektan and Telegram, each channel on its own, and writes the result back on the lead. | `src/features/leads/deliver-lead.ts` |
| `telegram` | real | The Telegram bot that sends each new lead to the managers' chat. | `src/lib/telegram/client.ts`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_MANAGER_CHAT_ID` |
| `telegramfx` | mock | A fixture that logs the message instead of sending it, or fails on purpose to test the retry. | `src/lib/telegram/client.ts`, `TELEGRAM_FIXTURE` |

## 10. Properties source

The one switch that decides who writes properties: `settings.properties_source`, either `plektan` or `admin`. A property keeps its own `source` as its origin, but the switch decides what staff may do (collection access and hooks, so REST calls obey it too), and the sync obeys it. Only an `admin` changes it, after a dialog that lists the consequences. It rewrites no property row. Switching to `admin` stops the sync and opens editing, photos and creating by hand. Switching back to `plektan` means the next sync overwrites hand edits of Plektan listings and deletes the photos added to them; listings created on the site stay and can be published and hidden, and otherwise only the staff-owned fields change: the search texts, the exclusive flag, the three signs and the neighbourhood. The default is `plektan`; the demo seed sets `admin`.

```mermaid
stateDiagram-v2
    direction LR
    state "Source is plektan<br/>[seam]" as plektan
    state "Source is admin<br/>[seam]" as admin
    state "Sync job writes synced fields<br/>[real]" as syncwrites
    state "Staff edit SEO, signs, neighbourhood<br/>[seam]" as adminlimited
    state "Staff edit everything<br/>[seam]" as adminfull
    state "Sync job skips its run<br/>[real]" as syncoff

    [*] --> plektan : migration default
    plektan --> admin : to admin
    admin --> plektan : to plektan
    plektan --> syncwrites : sync runs
    plektan --> adminlimited : staff may
    admin --> adminfull : staff may
    admin --> syncoff : sync stops

    classDef real fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef mock fill:#fef3c7,stroke:#b45309,color:#3b2300,stroke-dasharray:5 4
    classDef seam fill:#ede9fe,stroke:#6d28d9,color:#2a1065

    class syncwrites,syncoff real
    class plektan,admin,adminlimited,adminfull seam
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `plektan` | seam | Plektan owns the catalog: the sync writes listings and staff edit only search texts, the signs and the neighbourhood. | `src/payload/globals/settings.ts`, `src/payload/source-mode.ts` |
| `admin` | seam | The site owns the catalog: every listing can be edited, photographed, published and created by hand. | `src/payload/globals/settings.ts`, `src/features/cms/settings/` |
| `syncwrites` | real | The sync adds, updates and hides Plektan listings and overwrites hand edits on its next run. | `src/lib/sync/run-sync.ts` |
| `adminlimited` | seam | Only search texts, the exclusive flag, the signs and the neighbourhood change; other fields, photos and creating are off. | `src/payload/source-mode.ts`, `src/lib/db/property-permissions.ts` |
| `adminfull` | seam | Every field, photo, publish and hide action is open on every listing, and new ones can be created. | `src/payload/source-mode.ts`, `src/payload/hooks/staff-property.ts` |
| `syncoff` | real | The sync reads the setting first and logs a skip, so nothing is fetched and no property row is written. | `src/lib/sync/run-sync.ts` |

## 11. AI assistant turn

One visitor message to the property assistant, then the confirmed request card. The model sits behind one `Llm` interface: with `LLM_API_KEY` it is the OpenAI chat API, without a key it is the scripted assistant that costs nothing, and the turn code is the same on both. Every limit is checked before the model is called and before anything is stored: message length, requests per visitor address, messages per chat and the monthly spend cap. The visitor's message is saved before the model runs, so it survives a model failure. The model can only search the published catalog through the facade (by district, neighbourhood, metro station and the signs too) and propose a request card; it never creates a lead. Only the visitor's confirmation creates an `ai` lead, and from there it follows [diagram 8](#8-lead-delivery).

```mermaid
sequenceDiagram
    actor visitor as Visitor
    participant app as Next.js app [seam]
    participant turn as Assistant turn [seam]
    participant limits as Assistant limits [seam]
    participant facade as Data facades [seam]
    participant turnstile as Cloudflare Turnstile [real]
    participant llm as LLM client [seam]
    participant llmapi as LLM API [real]
    participant llmfx as Scripted assistant [mock]
    participant tools as Assistant tools [seam]
    participant deliver as Lead delivery [seam]

    visitor->>app: POST /api/assistant with message, chat id and token
    app->>app: parse the body, 400 when invalid
    app->>turn: runAssistantTurn(input), answered as an NDJSON stream
    turn->>facade: getPropertyBySlug, getConversation, find a retried message
    Note over turn,facade: Stored through Payload, in Postgres or the SQLite demo file
    turn->>limits: checkLimits(message, hashed ip, chat id)
    limits->>facade: count by ip, count in chat, month cost
    limits-->>turn: ok, or message_too_long, rate_limit, conversation_limit, budget
    opt a limit is hit
        turn-->>visitor: limit event, then done, the model is never called
    end
    opt first message of the chat
        turn->>turnstile: verify(token, ip), pass-through when the secret is empty
        turnstile-->>turn: success or failure
        Note over turn,turnstile: Failure ends the turn with a turnstile limit event
    end
    turn->>facade: create or update the chat, save the visitor message
    turn-->>visitor: conversation event with the chat id
    loop model rounds, tools offered in the first 3
        turn->>llm: stream(messages, tools)
        alt LLM_API_KEY set
            llm->>llmapi: chat completions stream, 45 s timeout
            llmapi-->>llm: text, tool calls and token usage
        else no key
            llm->>llmfx: planFixtureReply(messages)
            llmfx-->>llm: scripted text or tool call, zero tokens
        end
        llm-->>turn: text, tool_call, usage and finish events
        turn-->>visitor: text events as they stream
        opt the model called tools
            turn->>tools: runAssistantTool(call)
            alt search_properties
                tools->>facade: getPublishedProperties(filters), rates, places
                facade-->>tools: up to 5 published properties and the total
                tools-->>turn: result for the model and a properties event
            else propose_lead
                tools->>facade: setConversationProposal, kept on the server
                tools-->>turn: result for the model and a lead_card event
            end
            turn-->>visitor: properties or lead_card event
        end
    end
    turn->>facade: save replies, tool rows, chat usage and monthly usage
    Note over turn,facade: Saved also when the visitor closes the stream, a model failure sends a fixed error event
    turn-->>visitor: done
    visitor->>app: submitAssistantLead(name, phone, consent), no token
    app->>facade: getConversation, turnstile_ok and the proposal id must match
    app->>facade: createLead(kind ai, wishes from the stored proposal)
    facade-->>app: id and created
    app->>facade: setConversationLead(chat, lead)
    app-->>visitor: ok, the request is saved
    app->>deliver: after the response, deliverLead(id)
    Note over app,deliver: From here the lead follows diagram 8, Plektan and Telegram each on their own
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `visitor` | — | A person browsing the catalog, using the favourites, the lead forms and the AI assistant. | `src/app/(app)/(site)` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/app/api/assistant/route.ts`, `src/features/assistant/actions.ts` |
| `turn` | seam | Runs one visitor message: loads the chat, calls the model for up to three tool rounds, streams and saves the reply. | `src/features/assistant/run-assistant-turn.ts` |
| `limits` | seam | Checks message length, the visitor's request rate, the chat size and the monthly spend cap before any model call. | `src/features/assistant/assistant-limits.ts`, `ASSISTANT_RATE_LIMIT`, `LLM_MONTHLY_BUDGET_USD` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/assistant.ts` |
| `turnstile` | real | Cloudflare Turnstile checks that a lead form was filled in by a person. | `src/lib/turnstile/verify.ts`, `TURNSTILE_SECRET_KEY` |
| `llm` | seam | One streaming interface for the model: the OpenAI API with a key, the scripted assistant without one. | `src/lib/llm/index.ts`, `LLM_API_KEY`, `LLM_MODEL` |
| `llmapi` | real | The OpenAI chat API that powers the property assistant. | `src/lib/llm/client.ts`, `LLM_API_KEY`, `LLM_MODEL` |
| `llmfx` | mock | A scripted assistant that answers without any model, used when there is no API key. | `src/lib/llm/fixtures/*` |
| `tools` | seam | The two tools the model may call: one searches the published catalog, the other stores a request card to confirm. | `src/features/assistant/assistant-tools.ts`, `search-properties-tool.ts`, `propose-lead-tool.ts` |
| `deliver` | seam | Sends a saved lead to Plektan and Telegram, each channel on its own, and writes the result back on the lead. | `src/features/leads/deliver-lead.ts` |

## 12. Staff sign-in and photo upload

Staff sign in to the admin with Payload auth: email and password of a `users` account. There is no mail service, so forgot and reset password answer 403 and an admin sets a new password. On the SQLite demo the form is prefilled with the demo admin. In production two more gates sit in front, both off without their env: the origin secret added by Cloudflare and the Cloudflare Access token. `/api/health` and the cron routes with their secret pass both; photo files served by the CMS skip only Access. With `APP_ENV=development` (previews and the stable site share one bucket) the admin asks once more before any step that deletes photo files. Photos are uploaded through the Payload REST API; `sharp` makes the WebP sizes once, and the storage adapter writes them to R2 or to local files.

```mermaid
sequenceDiagram
    actor admin as Staff
    participant edge as Cloudflare proxy [real]
    participant proxy as Request proxy [seam]
    participant payload as Payload CMS [seam]
    participant db as Postgres [real]
    participant r2 as Cloudflare R2 [real]
    participant localmedia as Local photo files [mock]

    admin->>edge: GET /admin
    Note over admin,edge: Access asks for the allowed identity first
    edge->>proxy: request with X-Origin-Auth and the Access token
    alt ORIGIN_SECRET set and header wrong
        proxy-->>admin: 403
    else Access configured and token missing or wrong
        proxy-->>admin: 403
    else passed, or the checks are off
        proxy->>payload: the admin page
    end

    admin->>payload: POST /api/cms/users/login
    payload->>db: check the password
    payload-->>admin: httpOnly cookie payload-token

    admin->>payload: POST /api/cms/property-photos with a file
    Note over admin,payload: Staff only, and only while the source is admin
    payload->>payload: random file name, sharp makes WebP up to 1600 px and sizes 480, 960, 1600
    alt every R2 value set
        payload->>r2: put the files under properties
    else no R2 keys
        payload->>localmedia: write the files
    end
    payload->>db: insert the photo document
    opt APP_ENV is development and a saved photo is removed
        payload-->>admin: warning about the shared bucket, removed only after a confirm
    end
    admin->>payload: save the property with its photos in order
    payload->>db: check the rules, save, link the photos
    Note over payload,db: Removed photos are deleted with their files, the cache tags expire
    payload-->>admin: saved
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `admin` | — | An agency staff member with an admin or realtor account who works in the admin. | `/admin` |
| `edge` | real | Cloudflare in front of the production server: DNS, TLS, WAF and Access for the admin. | `src/proxy.ts`, `ORIGIN_SECRET`, `CF_ACCESS_AUD`, spec 023 |
| `proxy` | seam | Checks the origin secret and the Cloudflare Access token when their env is set, before anything else runs. | `src/proxy.ts`, `src/lib/origin-lock/guard-request.ts`, `src/lib/cloudflare-access/`, `ORIGIN_SECRET`, `ORIGIN_SECRET_PREVIOUS`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
| `db` | real | Postgres behind DATABASE_URL: Neon in development, the HostPro server in production. | `src/payload/database.ts`, `src/migrations/`, `DATABASE_URL` |
| `r2` | real | Cloudflare R2 holds property, agent and post photos; the server writes them through the S3 API. | `src/payload/storage.ts`, `R2_*` |
| `localmedia` | mock | Photo files on the local disk, used when the R2 keys are empty. | `.data/media` |

## 13. Visitor sign-in and saved properties

A visitor can sign in so that the saved properties («Обране») follow them to every device. The list always lives in the browser; with an account it is also kept in the `favorites` collection. Real Google sign-in is spec 024 and is not built: today only the SQLite demo has accounts, with a stub consent page in place of Google, and on Postgres they are off (`/sign-in` and `/account` are 404). A state nonce guards the callback against a forged request. Staff accounts are separate (diagram 12).

```mermaid
sequenceDiagram
    actor visitor as Visitor
    participant favstore as Favorites store [seam]
    participant app as Next.js app [seam]
    participant accountguard as Account proxy [seam]
    participant stub as Demo consent page [mock]
    participant visitorsession as Demo visitor cookie [mock]
    participant facade as Data facades [seam]
    participant payload as Payload CMS [seam]

    visitor->>favstore: saves properties, kept in localStorage
    visitor->>app: GET /sign-in
    app->>accountguard: proxy runs on account paths
    accountguard-->>visitor: a signed-in visitor goes on to next or /account
    visitor->>app: submit the form, next and the saved ids
    app->>app: next must be a same-origin path, ids go into the short-lived cookie dh_merge
    app->>stub: state nonce in a cookie and in the stub URL
    visitor->>stub: Continue as Demo Visitor, or Cancel
    stub-->>visitor: redirect to /auth/callback with the demo code and the state

    visitor->>app: GET /auth/callback
    app->>facade: find or create the demo customer
    facade->>payload: customers
    app->>visitorsession: check the state, sign the visitor cookie
    visitorsession-->>app: httpOnly cookie demo_visitor_session
    Note over app,visitor: A cancelled or forged callback goes to /sign-in with the error
    app->>facade: mergeUserFavorites(userId, ids from dh_merge)
    facade->>payload: add to favorites as the customer, the oldest dropped past 100
    Note over app,facade: A failed merge never fails the sign-in
    app-->>visitor: redirect to next, cookie dh_account as the signed-in hint

    visitor->>favstore: opens any page with the hint cookie
    favstore->>app: GET /api/account/favorites
    app->>visitorsession: read the session, 401 when anonymous
    app->>facade: listUserFavorites(userId)
    facade->>payload: favorites of this customer
    facade-->>app: ids newest first, or null when this database has no record
    app-->>favstore: ids, and the store replaces its list, or sends its own list back when null
    visitor->>favstore: taps a heart
    favstore->>favstore: the heart changes at once, calls go one after another
    favstore->>app: POST or DELETE /api/account/favorites/id, same origin only
    app-->>favstore: the saved list, or an error and the toggle is undone

    visitor->>app: sign out, or sign out on all devices
    app->>visitorsession: clear the cookie, everywhere also bumps session_version
    app-->>visitor: redirect to /, cookie dh_signed_out empties the local list
    visitor->>app: delete the account, after typing the confirmation word
    app->>facade: delete the customer
    facade->>payload: the favorites go with it, leads stay
```

| Block | Data | What it is | Code |
| --- | --- | --- | --- |
| `visitor` | — | A person browsing the catalog, using the favourites, the lead forms and the AI assistant. | `src/app/(app)/(site)/sign-in`, `src/app/(app)/(site)/account` |
| `favstore` | seam | The browser list in localStorage: the source when signed out, a cache when signed in. | `src/features/favorites/favorites-store.ts` |
| `app` | seam | The one Next.js app on a Node server with Payload inside: it serves the site, the admin and the API. | `src/features/account/actions.ts`, `src/app/(app)/auth/callback/route.ts`, `src/app/api/account/favorites/route.ts` |
| `accountguard` | seam | The proxy on account paths: it sends anonymous visitors to sign-in and keeps the hint cookie in step. | `src/proxy.ts`, `src/lib/auth/account-proxy.ts` |
| `stub` | mock | A stand-in for Google on the SQLite demo: a page with Continue and Cancel that sends a demo code back. | `src/app/(app)/demo/google/page.tsx`, `src/lib/auth/drivers/stub-google.ts` |
| `visitorsession` | mock | A signed httpOnly cookie with the demo visitor's id, name and session version. | `src/lib/demo/visitor-session.ts`, `DEMO_SESSION_SECRET` |
| `facade` | seam | The only data entry point for pages and actions: it adds caching and loads the Payload driver on demand. | `src/lib/db/user-favorites.ts`, `src/lib/db/payload/visitors.ts` |
| `payload` | seam | Payload CMS inside the app: collections, access rules, hooks and the admin, on Postgres or SQLite by env. | `src/payload.config.ts`, `src/payload/`, `DATABASE_URL` |
