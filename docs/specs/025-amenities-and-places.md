# 025 — Catalog: єОселя, shelter, backup power, neighbourhoods and metro

**Status:** done · **Depends on:** 022 · **Route(s):** `/catalog`, `/catalog/[slug]`, every list of property cards, `/admin/collections/properties`

## Goal
A buyer finds a home by what matters now: whether it fits the state mortgage programme «єОселя», has a shelter and keeps power during outages. They also search by the places people name: district, neighbourhood or metro station. The signs are visible on the cards, not only in the filter.

## Scope
- In:
  - Three signs of a property, set by staff: `is_eoselya`, `has_shelter` (in the building or on its grounds), `has_backup_power` (generator, batteries or inverter).
  - Two places: `microdistrict` and `metro` (the nearest station).
  - Catalog filters: the signs (all chosen ones must hold) and a location picker with tabs «Райони», «Мікрорайони», «Метро», several values each (a property matches when it is in **any** chosen place).
  - Icons with short labels on every property card; rows on the property page; the AI assistant searches by all of it.
  - Demo data, a Postgres migration, tests.
- Out:
  - Working out єОселя eligibility automatically: it depends on the buyer too and the rules change.
  - Details of the shelter or the power supply (what runs, for how long).
  - The quick search on the home page.

## Data
- `properties`: `is_eoselya`, `has_shelter`, `has_backup_power` (boolean, default false; an empty value reads as «not marked»), `microdistrict`, `metro` (text, indexed).
- Plektan: `subway_station` of the list fills `metro`. Its documented API has no field for the rest, so staff set them by hand in either mode and the sync never writes them.
- `fetchPublishedDistricts` becomes `fetchPublishedPlaces`: districts, neighbourhoods and stations of published properties, so the filter has no empty options.

## Slices

### [x] 1. Data, CMS and filters in the driver
- **Accept:**
  - [x] staff set the signs and the neighbourhood in both source modes; a sync leaves them alone and fills `metro`.
  - [x] єОселя is possible only for the sale of a flat or a house; no sign on a plot.
  - [x] driver contract tests cover each sign, their combination and the places.

### [x] 2. Catalog filter, cards and property page
- **Accept:**
  - [x] the filters live in the URL, work without JavaScript, and shape the price histogram.
  - [x] cards show the signs a property has and nothing for the ones it hasn't (unknown is not «no»).
  - [x] a property with єОселя says that the bank decides.
  - [x] UI check at 375 and 1280px.

### [x] 3. AI assistant
- **Accept:**
  - [x] the assistant's search takes the signs and a neighbourhood or a station; the catalog link repeats the search.

## External needs
- Apply the migration to the Neon development database (`pnpm payload migrate`; `pnpm build` with `DATABASE_URL` does it too). Until then the site on that database fails on the missing columns.
- The agency marks its real properties in the CMS.

## Open questions
- **Decided (2026-12-28):** the realtor marks єОселя; shelter and backup power are plain yes signs; icons on the cards in every list; location by neighbourhood and metro as in the client's reference (tabs, several values).

- The migration also closes a drift left by 022 (the order of the lead status enums, `pages.is_draft` nullable): the CLI found the committed snapshot behind the collections. It keeps the data.
- The quick search on the home page has no location field yet (the reference shows one there).

## Log
| Date | Slice | Result | Notes / files |
| --- | --- | --- | --- |
| 2026-12-28 | 1–3 | done | migration `20261228_165234_amenities_places` (not run on Postgres here: no Docker; CI does); `property-amenities.ts`, `constants/places.ts`, seed `places.ts`; `fetchPublishedPlaces`; CMS `place-select-field`; `location-picker.tsx`, `property-amenities.tsx`; assistant `matchPlace` + `amenities`; `e2e/catalog-filters.spec.ts`; the filter panel no longer shifts when a chip is clicked. UI check 58 passed, first-load JS of `/catalog` 229 KB |
