import "server-only";
import { z } from "zod";
import { CACHE_TAGS, propertyTag } from "@/lib/db/cache-tags";
import { DEALS, PROP_KINDS_BY_PROPERTY, PROPERTY_TYPES } from "@/lib/db/property-values";
import type { SyncDriver } from "@/lib/db/driver-types";
import { getSettings } from "@/lib/db/settings";
import type { ExchangeRates } from "@/lib/db/settings";
import {
  getSyncDriver,
  type ExistingSyncAgent,
  type ExistingSyncProperty,
  type SyncPropertyInsert,
  type SyncPropertyPatch,
} from "@/lib/db/sync";
import { geocode, isGeocodeError, resetGeocoder } from "@/lib/geocode";
import {
  getContactPersons,
  isPlektanError,
  searchAll,
  view,
  type PlektanContactPerson,
  type PlektanListItem,
  type PlektanSearchParams,
} from "@/lib/plektan";
import { syncAgentPhotos } from "./agent-photos";
import { createSlug, mapProperty, parseKyivDateTime } from "./map-property";
import { createPhotoStats, type PhotoStats } from "./photo-download";
import { createSyncCursor } from "./sync-cursor";

export type SyncMode = "full" | "incremental";

export type RunSyncOptions = {
  mode: SyncMode;
  /** Hide vanished properties even when the safety guard would refuse. */
  forceHide?: boolean;
  /** Injectable clock for tests and the local check. */
  now?: () => Date;
  /** Receives progress lines (never secrets or personal data). Defaults to `console.log`. */
  log?: (message: string) => void;
};

export type SyncSummary = {
  /** The mode that actually ran: an incremental run without a cursor becomes full. */
  mode: SyncMode;
  added: number;
  updated: number;
  hidden: number;
  unchanged: number;
  /** Items Plektan returned that we don't publish (`mls`, not actual, unsupported). */
  skipped: number;
  /** Items whose `view` / write failed; the run goes on, the cursor doesn't advance. */
  failed: number;
  agents: { added: number; updated: number; deactivated: number };
  /** Photo work of this run: a re-run with nothing changed has all zeros. */
  photos: PhotoStats;
  /** Geocoder lookups of this run: `calls` = addresses looked up, `found` = coordinates saved/confirmed, `failed` = no result or an error. */
  geocode: GeocodeStats;
  /** The guard refused to hide vanished properties (see `warnings`). */
  hideBlocked: boolean;
  warnings: string[];
};

export type GeocodeStats = { calls: number; found: number; failed: number };

export type SyncResult =
  | { status: "skipped"; reason: string }
  | { status: "done"; summary: SyncSummary; tags: string[] };

const CHUNK = 100;

const chunks = <T>(items: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

const sameInstant = (a: string | null, b: string | null): boolean =>
  a !== null && b !== null && new Date(a).getTime() === new Date(b).getTime();

const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

// ---- coordinates ---------------------------------------------------------------

type Address = { locality: string | null; district: string | null; street: string | null; house: string | null };

type CoordsOutcome = {
  /** Columns to write, or null when lat/lng stay as they are. */
  patch: { lat: number | null; lng: number | null } | null;
  /** The lookup failed for a reason that may pass (network, 5xx, rate limit): the row is revisited next run. */
  transient: boolean;
};

const sameAddress = (a: Address, b: Address): boolean =>
  a.locality === b.locality && a.district === b.district && a.street === b.street && a.house === b.house;

/**
 * Geocodes only when the address differs from the stored one or the stored coordinates are empty.
 * Never throws: a failure leaves the coordinates empty (or clears old ones when the address moved).
 * A "not found" is final until the address changes or Plektan modifies the property again.
 */
const resolveCoords = async (
  address: Address,
  stored: (Address & { lat: number | null; lng: number | null }) | null,
  stats: GeocodeStats,
  label: string,
  log: (message: string) => void,
): Promise<CoordsOutcome> => {
  const changed = stored === null || !sameAddress(address, stored);
  const missing = stored === null || stored.lat === null || stored.lng === null;
  if (!changed && !missing) return { patch: null, transient: false };

  // Old coordinates belong to the old address: when it moved and nothing is found, they are cleared.
  const clear = changed && stored !== null && (stored.lat !== null || stored.lng !== null);
  const miss = { lat: null, lng: null };
  if (address.locality === null) return { patch: clear ? miss : null, transient: false };

  stats.calls += 1;
  try {
    const found = await geocode(address);
    if (found === null) {
      stats.failed += 1;
      return { patch: clear ? miss : null, transient: false };
    }
    stats.found += 1;
    if (stored !== null && stored.lat === found.lat && stored.lng === found.lng) return { patch: null, transient: false };
    return { patch: { lat: found.lat, lng: found.lng }, transient: false };
  } catch (error) {
    stats.failed += 1;
    log(`sync: geocoding item ${label} failed: ${isGeocodeError(error) ? error.kind : "unknown error"}`);
    return { patch: clear ? miss : null, transient: true };
  }
};

// ---- agents ------------------------------------------------------------------

type AgentsOutcome = {
  idByExternalId: Map<string, string>;
  added: number;
  updated: number;
  deactivated: number;
};

const syncAgents = async (store: SyncDriver, persons: PlektanContactPerson[]): Promise<AgentsOutcome> => {
  const existing = new Map<string, ExistingSyncAgent>();
  for (const row of await store.fetchAgents()) if (row.external_id !== null) existing.set(row.external_id, row);

  const idByExternalId = new Map<string, string>();
  let added = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const person of persons) {
    seen.add(person.user_id);
    const name = person.name?.trim() || "Без імені";
    // The CMS refuses a malformed address, and one bad agent card must not stop the sync.
    const email = z.email().safeParse(person.email?.trim()).data ?? null;
    const current = existing.get(person.user_id);

    if (current === undefined) {
      idByExternalId.set(
        person.user_id,
        await store.insertAgent(person.user_id, { name, phones: person.phones, email, is_active: true }),
      );
      added += 1;
      continue;
    }

    idByExternalId.set(person.user_id, current.id);
    const changed =
      current.name !== name ||
      !sameList(current.phones, person.phones) ||
      current.email !== email ||
      !current.is_active;
    if (!changed) continue;
    // photo_url is left as is: photos are copied by the photo step.
    await store.updateAgent(current.id, { name, phones: person.phones, email, is_active: true });
    updated += 1;
  }

  const gone = [...existing.values()].filter((agent) => agent.is_active && !seen.has(agent.external_id ?? ""));
  for (const group of chunks(gone, CHUNK)) await store.deactivateAgents(group.map((agent) => agent.id));

  return { idByExternalId, added, updated, deactivated: gone.length };
};

// ---- search ------------------------------------------------------------------

const optionalEnv = (name: string): string | undefined => {
  const value = process.env[name]?.trim();
  return value === undefined || value === "" ? undefined : value;
};

const searchEverything = async (afterDate: string | null): Promise<Map<string, PlektanListItem>> => {
  const geo = {
    geo_search_by: "region" as const,
    country_id: optionalEnv("PLEKTAN_COUNTRY_ID"),
    region_id: optionalEnv("PLEKTAN_REGION_ID"),
    locality_id: optionalEnv("PLEKTAN_LOCALITY_ID"),
  };
  const items = new Map<string, PlektanListItem>();
  for (const deal of DEALS) {
    for (const property of PROPERTY_TYPES) {
      const params: Omit<PlektanSearchParams, "currentPage"> = {
        deal,
        property,
        prop_kind: PROP_KINDS_BY_PROPERTY[property],
        ...(geo.country_id === undefined ? {} : { country_id: geo.country_id }),
        ...(geo.region_id === undefined ? {} : { region_id: geo.region_id }),
        ...(geo.locality_id === undefined ? {} : { locality_id: geo.locality_id }),
        geo_search_by: geo.geo_search_by,
        ...(afterDate === null ? {} : { after_date: afterDate }),
      };
      const page = await searchAll(params);
      for (const item of page.items) items.set(item.adid, item);
    }
  }
  return items;
};

// ---- the run -----------------------------------------------------------------

const insertWithSlug = async (
  store: SyncDriver,
  row: SyncPropertyInsert,
): Promise<{ id: string; slug: string }> => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    // A taken slug is retried once with a new suffix.
    const result = await store.insertProperty(row, createSlug(row.title));
    if (result.ok) return result;
  }
  throw new Error("sync: inserting a property failed: the address is taken");
};

export const runSync = async (options: RunSyncOptions): Promise<SyncResult> => {
  const log = options.log ?? ((message: string) => console.log(message));
  const now = options.now ?? (() => new Date());
  const runStart = now();

  const settings = await getSettings();
  if (settings.properties_source !== "plektan") {
    log(`sync skipped: properties_source is "${settings.properties_source}"`);
    return { status: "skipped", reason: `properties_source is ${settings.properties_source}` };
  }

  const store = await getSyncDriver();
  const rates: ExchangeRates = settings.exchange_rates;
  const warnings: string[] = [];
  const geoStats: GeocodeStats = { calls: 0, found: 0, failed: 0 };
  resetGeocoder();
  const mode: SyncMode = options.mode === "incremental" && settings.sync_cursor !== null ? "incremental" : "full";
  if (options.mode === "incremental" && mode === "full") log("sync: no cursor yet, running as full");

  // Everything is read before the first property write, so a failing search leaves the data untouched.
  const persons = await getContactPersons();
  const items = await searchEverything(mode === "incremental" ? settings.sync_cursor : null);
  log(`sync (${mode}): Plektan returned ${items.size} items`);

  const agents = await syncAgents(store, persons);
  const photoStats = createPhotoStats();
  const agentPhotosChanged = await syncAgentPhotos(
    store,
    persons.flatMap((person) => {
      const id = agents.idByExternalId.get(person.user_id);
      return id === undefined ? [] : [{ id, url: person.url_small }];
    }),
    photoStats,
    log,
  );
  const existing = new Map<string, ExistingSyncProperty>();
  for (const row of await store.fetchProperties()) if (row.external_id !== null) existing.set(row.external_id, row);
  const publishedBefore = [...existing.values()].filter((row) => row.status === "published").length;

  const nowIso = runStart.toISOString();
  const changedSlugs = new Set<string>();
  const hiddenIds = new Set<string>();
  const handled = new Set<string>();
  let added = 0;
  let updated = 0;
  let hidden = 0;
  let unchanged = 0;
  let skipped = 0;
  let failed = 0;

  const hideRows = async (rows: ExistingSyncProperty[]): Promise<void> => {
    for (const group of chunks(rows, CHUNK)) {
      await store.hideProperties(group.map((row) => row.id));
      for (const row of group) {
        changedSlugs.add(row.slug);
        hiddenIds.add(row.id);
      }
    }
    hidden += rows.length;
  };

  for (const item of items.values()) {
    const current = existing.get(item.adid);
    handled.add(item.adid);
    try {
      if (item.is_mls || item.state !== "actual") {
        skipped += 1;
        if (current !== undefined && current.status === "published") await hideRows([current]);
        continue;
      }

      // Same modification time as the last write and still published: nothing to fetch or write.
      if (
        current !== undefined &&
        current.status === "published" &&
        sameInstant(current.source_updated_at, parseKyivDateTime(item.date_mod))
      ) {
        unchanged += 1;
        continue;
      }

      const card = await view({ adid: item.adid });
      const mapped = mapProperty(item, card, rates);
      if (mapped.kind === "skip") {
        skipped += 1;
        if (current !== undefined && current.status === "published") await hideRows([current]);
        continue;
      }

      const agentId =
        mapped.agentExternalId === null ? null : (agents.idByExternalId.get(mapped.agentExternalId) ?? null);

      const photoSources = card.media.map((media) => media.src);

      const address: Address = {
        locality: mapped.row.locality ?? null,
        district: mapped.row.district ?? null,
        street: mapped.row.street ?? null,
        house: mapped.row.house ?? null,
      };
      const coords = await resolveCoords(address, current ?? null, geoStats, item.adid, log);

      if (current === undefined) {
        const created = await insertWithSlug(store, {
          ...mapped.row,
          ...(coords.patch ?? {}),
          status: "published",
          published_at: nowIso,
          synced_at: nowIso,
          agent_id: agentId,
        });
        added += 1;
        changedSlugs.add(created.slug);
        const photos = await store.syncPropertyPhotos({ propertyId: created.id, sources: photoSources, stats: photoStats, log });
        if (photos.failed > 0 || coords.transient) {
          // No source_updated_at = "photos / coordinates incomplete": the next run views it again and retries.
          await store.updateProperty(created.id, { source_updated_at: null });
        }
        continue;
      }

      // Photos first, so a failure can withhold source_updated_at in the same write.
      const photos = await store.syncPropertyPhotos({ propertyId: current.id, sources: photoSources, stats: photoStats, log });

      // Existing row: slug, published_at (when set) and seo_* are never overwritten; lat/lng only by the geocoder above.
      const patch: SyncPropertyPatch = {
        ...mapped.row,
        ...(coords.patch ?? {}),
        ...(photos.failed > 0 || coords.transient ? { source_updated_at: null } : {}),
        status: "published",
        synced_at: nowIso,
        ...(current.published_at === null ? { published_at: nowIso } : {}),
        ...(agentId === null ? {} : { agent_id: agentId }),
      };
      await store.updateProperty(current.id, patch);
      updated += 1;
      changedSlugs.add(current.slug);
    } catch (error) {
      // One bad item doesn't stop the run; its adid is enough to find it (no payload in the log).
      failed += 1;
      const reason = isPlektanError(error) ? `Plektan ${error.kind}` : error instanceof Error ? error.message : "unknown error";
      log(`sync: item ${item.adid} failed: ${reason}`);
    }
  }

  // Full sync: published Plektan properties that vanished from the result get hidden.
  let hideBlocked = false;
  if (mode === "full") {
    const vanished = [...existing.values()].filter(
      (row) => row.status === "published" && row.external_id !== null && !items.has(row.external_id),
    );
    if (vanished.length > 0) {
      const remaining = publishedBefore - vanished.length;
      const suspicious = items.size === 0 || remaining * 2 < publishedBefore;
      if (suspicious && options.forceHide !== true) {
        hideBlocked = true;
        const warning = `refused to hide ${vanished.length} of ${publishedBefore} published properties (pass --force-hide to confirm)`;
        warnings.push(warning);
        log(`sync WARNING: ${warning}`);
      } else {
        await hideRows(vanished);
      }
    }
  }

  // Properties whose photos were incomplete earlier (source_updated_at null) and that this run didn't
  // revisit (an incremental run only lists recently modified items): fetch their photos (and coordinates) again.
  for (const row of existing.values()) {
    if (row.external_id === null || row.source_updated_at !== null || row.status !== "published") continue;
    if (handled.has(row.external_id) || hiddenIds.has(row.id)) continue;
    try {
      const card = await view({ adid: row.external_id });
      const sources = card.media.map((media) => media.src);
      const photos = await store.syncPropertyPhotos({ propertyId: row.id, sources, stats: photoStats, log });
      if (photos.changed) changedSlugs.add(row.slug);
      const coords = await resolveCoords(row, row, geoStats, row.external_id, log);
      if (coords.patch !== null) {
        await store.updateProperty(row.id, coords.patch);
        changedSlugs.add(row.slug);
      }
      if (photos.failed === 0 && !coords.transient) {
        await store.updateProperty(row.id, { source_updated_at: parseKyivDateTime(card.date_mod) });
      }
    } catch (error) {
      // Not counted as a failed item: a property gone from Plektan would otherwise block the cursor forever.
      const reason = isPlektanError(error) ? `Plektan ${error.kind}` : error instanceof Error ? error.message : "unknown error";
      log(`sync: photo retry for item ${row.external_id} failed: ${reason}`);
    }
  }

  const agentsChanged = agents.added + agents.updated + agents.deactivated > 0 || agentPhotosChanged;
  const tags: string[] = [];
  if (changedSlugs.size > 0) tags.push(CACHE_TAGS.properties, ...[...changedSlugs].map(propertyTag));
  if (agentsChanged) tags.push(CACHE_TAGS.agents);

  if (failed > 0) {
    warnings.push(`${failed} item(s) failed; the cursor was not advanced`);
  } else {
    await store.saveSyncState({ last_sync_at: now().toISOString(), sync_cursor: createSyncCursor(runStart) });
  }

  const summary: SyncSummary = {
    mode,
    added,
    updated,
    hidden,
    unchanged,
    skipped,
    failed,
    agents: { added: agents.added, updated: agents.updated, deactivated: agents.deactivated },
    photos: photoStats,
    geocode: geoStats,
    hideBlocked,
    warnings,
  };
  return { status: "done", summary, tags };
};
