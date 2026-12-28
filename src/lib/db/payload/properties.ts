import "server-only";
import type { Where } from "payload";
import type { Agent, AgentPhoto, Property, PropertyPhoto as PhotoDoc } from "@/payload-types";
import type { PropertiesDriver } from "../driver-types";
import { AMENITY_COLUMNS, EOSELYA_TYPES } from "../property-amenities";
import { PAGE_SIZE, SIMILAR_LIMIT, SIMILAR_PRICE_RANGE, SITEMAP_MAX_PROPERTIES, SOLD_PAGE_MS } from "../property-query";
import type {
  FavoriteProperty,
  PropertyAgent,
  PropertyFilters,
  PropertyPhoto,
  PublishedProperty,
  SORTS,
} from "../property-query";
import { isUuid } from "../user-favorites-values";
import { getCms, idOf, populated } from "./client";
import { mediaKey } from "./media-key";

/**
 * Public reads run with the access rules of an anonymous request (`overrideAccess: false`, no user), so the CMS is
 * the guard. Two things the site shows that those rules don't, done here explicitly: the agent of a property (a
 * staff-only field, only the active agent's public columns leave) and the «sold» window of a hidden property.
 */

/** The columns the public may see: never `raw`, `house` or `agent`. */
const PUBLIC_SELECT = {
  source: true,
  external_id: true,
  status: true,
  deal: true,
  property_type: true,
  prop_kind: true,
  price_amount: true,
  is_exclusive: true,
  is_eoselya: true,
  has_shelter: true,
  has_backup_power: true,
  currency: true,
  price_usd: true,
  price_per_m2: true,
  area_total: true,
  area_life: true,
  area_kitchen: true,
  area_lot: true,
  room_count: true,
  storey: true,
  storeys: true,
  repair: true,
  wall_material: true,
  housing_class: true,
  is_newbuilding: true,
  locality: true,
  district: true,
  microdistrict: true,
  metro: true,
  street: true,
  lat: true,
  lng: true,
  title: true,
  description: true,
  slug: true,
  seo_title: true,
  seo_description: true,
  source_updated_at: true,
  synced_at: true,
  published_at: true,
  createdAt: true,
  updatedAt: true,
  hidden_at: true,
  photos: true,
} as const;

const PHOTO_POPULATE = {
  "property-photos": { prefix: true, filename: true, url: true, width: true, height: true, sizes: true },
} as const;

type PublicDoc = Pick<Property, "id" | keyof typeof PUBLIC_SELECT>;

const toPhoto = (doc: PhotoDoc, position: number): PropertyPhoto | null => {
  const key = mediaKey(doc, doc.prefix);
  if (key === null) return null;
  const sizes: Record<string, string> = {};
  for (const size of Object.values(doc.sizes ?? {})) {
    const sizeKey = mediaKey(size, doc.prefix);
    if (sizeKey !== null && size.width) sizes[String(size.width)] = sizeKey;
  }
  return {
    id: doc.id,
    position,
    r2_key: key,
    width: doc.width ?? null,
    height: doc.height ?? null,
    sizes: Object.keys(sizes).length > 0 ? sizes : null,
  };
};

const toPublished = (doc: PublicDoc, agent: PropertyAgent | null): PublishedProperty => ({
  id: doc.id,
  source: doc.source,
  external_id: doc.external_id ?? null,
  status: doc.status,
  deal: doc.deal,
  property_type: doc.property_type,
  prop_kind: doc.prop_kind ?? null,
  price_amount: doc.price_amount ?? null,
  is_exclusive: doc.is_exclusive,
  is_eoselya: doc.is_eoselya ?? false,
  has_shelter: doc.has_shelter ?? false,
  has_backup_power: doc.has_backup_power ?? false,
  currency: doc.currency ?? null,
  price_usd: doc.price_usd ?? null,
  price_per_m2: doc.price_per_m2 ?? null,
  area_total: doc.area_total ?? null,
  area_life: doc.area_life ?? null,
  area_kitchen: doc.area_kitchen ?? null,
  area_lot: doc.area_lot ?? null,
  room_count: doc.room_count ?? null,
  storey: doc.storey ?? null,
  storeys: doc.storeys ?? null,
  repair: doc.repair ?? null,
  wall_material: doc.wall_material ?? null,
  housing_class: doc.housing_class ?? null,
  is_newbuilding: doc.is_newbuilding,
  locality: doc.locality ?? null,
  district: doc.district ?? null,
  microdistrict: doc.microdistrict ?? null,
  metro: doc.metro ?? null,
  street: doc.street ?? null,
  lat: doc.lat ?? null,
  lng: doc.lng ?? null,
  title: doc.title,
  description: doc.description ?? null,
  slug: doc.slug,
  seo_title: doc.seo_title ?? null,
  seo_description: doc.seo_description ?? null,
  source_updated_at: doc.source_updated_at ?? null,
  synced_at: doc.synced_at ?? null,
  published_at: doc.published_at ?? null,
  created_at: doc.createdAt,
  updated_at: doc.updatedAt,
  hidden_at: doc.hidden_at ?? null,
  property_photos: (doc.photos ?? [])
    .map((photo) => populated<PhotoDoc>(photo))
    .flatMap((photo, index) => (photo ? (toPhoto(photo, index) ?? []) : [])),
  agent,
});

/** The active agent of each property: one staff-only column for the link, then the agents as the public reads them. */
const fetchAgents = async (propertyIds: string[]): Promise<Map<string, PropertyAgent>> => {
  const cms = await getCms();
  const links = await cms.find({
    collection: "properties",
    where: { id: { in: propertyIds } },
    select: { agent: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });
  const agentIds = [...new Set(links.docs.flatMap((doc) => idOf(doc.agent) ?? []))];
  if (agentIds.length === 0) return new Map();
  const agents = await cms.find({
    collection: "agents",
    where: { id: { in: agentIds } },
    select: { name: true, phones: true, email: true, photo: true },
    populate: { "agent-photos": { prefix: true, filename: true, url: true } },
    depth: 1,
    pagination: false,
    overrideAccess: false,
  });
  const byId = new Map(agents.docs.map((agent) => [agent.id, toPropertyAgent(agent)]));
  return new Map(
    links.docs.flatMap((doc) => {
      const agent = byId.get(idOf(doc.agent) ?? "");
      return agent ? [[doc.id, agent] as const] : [];
    }),
  );
};

export const toPropertyAgent = (agent: Pick<Agent, "id" | "name" | "phones" | "email" | "photo">): PropertyAgent => {
  // Populated with `depth` and `populate`; an id alone means no photo.
  const photo = populated<AgentPhoto>(agent.photo);
  return {
    id: agent.id,
    name: agent.name,
    phones: agent.phones ?? [],
    email: agent.email ?? null,
    photo_url: photo ? mediaKey(photo, photo.prefix) : null,
  };
};

/** The rows matching `where` with photos and agent. `overrideAccess` only for the sold window. */
const fetchRows = async (where: Where, overrideAccess: boolean): Promise<PublishedProperty[]> => {
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "properties",
    where,
    select: PUBLIC_SELECT,
    populate: PHOTO_POPULATE,
    depth: 1,
    pagination: false,
    overrideAccess,
  });
  if (docs.length === 0) return [];
  const agents = await fetchAgents(docs.map((doc) => doc.id));
  return docs.map((doc) => toPublished(doc, agents.get(doc.id) ?? null));
};

/** Published rows in the order of `ids`. */
const fetchPublishedByIds = async (ids: string[]): Promise<PublishedProperty[]> => {
  if (ids.length === 0) return [];
  const rows = await fetchRows({ and: [{ id: { in: ids } }, { status: { equals: "published" } }] }, false);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
};

type Sort = (typeof SORTS)[number];

const SORT_KEY = {
  price_asc: { column: "price_usd", ascending: true },
  price_desc: { column: "price_usd", ascending: false },
  area_asc: { column: "area_total", ascending: true },
  area_desc: { column: "area_total", ascending: false },
  newest: { column: "published_at", ascending: false },
} as const satisfies Record<Sort, { column: string; ascending: boolean }>;

/**
 * Ids of the published rows matching `where`, ordered `<column> [asc|desc] NULLS LAST, id`. Sorted here because the
 * CMS can't say «nulls last» (Postgres and SQLite disagree on where they go); only the id and the sort column are read.
 */
const sortedIds = async (where: Where[], sort: Sort): Promise<string[]> => {
  const { column, ascending } = SORT_KEY[sort];
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "properties",
    where: { and: [{ status: { equals: "published" } }, ...where] },
    select: { [column]: true },
    depth: 0,
    pagination: false,
    overrideAccess: false,
  });
  const rows = docs.map((doc) => {
    const value = column === "published_at" ? (doc.published_at ? Date.parse(doc.published_at) : null) : (doc[column] ?? null);
    return { id: doc.id, value };
  });
  rows.sort((a, b) => {
    if (a.value === null && b.value !== null) return 1;
    if (a.value !== null && b.value === null) return -1;
    if (a.value !== null && b.value !== null && a.value !== b.value) return ascending ? a.value - b.value : b.value - a.value;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return rows.map((row) => row.id);
};

const PLACE_COLUMNS = ["district", "microdistrict", "metro"] as const;

/** The catalog filters: shared by the catalog page and the price histogram, so they never drift. */
const filterClauses = (filters: PropertyFilters): Where[] => {
  const where: Where[] = [];
  if (filters.deal) where.push({ deal: { equals: filters.deal } });
  if (filters.property_type) where.push({ property_type: { equals: filters.property_type } });
  if (filters.prop_kind?.length) where.push({ prop_kind: { in: filters.prop_kind } });
  const places = PLACE_COLUMNS.flatMap((column): Where[] => {
    const names = filters[column];
    return names?.length ? [{ [column]: { in: names } }] : [];
  });
  if (places.length) where.push({ or: places });
  for (const amenity of filters.amenities ?? []) {
    where.push({ [AMENITY_COLUMNS[amenity]]: { equals: true } }, { property_type: { not_equals: "plot" } });
    if (amenity === "eoselya") where.push({ deal: { equals: "sell" } }, { property_type: { in: [...EOSELYA_TYPES] } });
  }
  if (filters.price_usd_from !== undefined) where.push({ price_usd: { greater_than_equal: filters.price_usd_from } });
  if (filters.price_usd_to !== undefined) where.push({ price_usd: { less_than_equal: filters.price_usd_to } });
  if (filters.area_from !== undefined) where.push({ area_total: { greater_than_equal: filters.area_from } });
  if (filters.area_to !== undefined) where.push({ area_total: { less_than_equal: filters.area_to } });
  if (filters.rooms?.length) {
    const exact = filters.rooms.filter((room) => room !== "5+").map(Number);
    const any: Where[] = [];
    if (exact.length) any.push({ room_count: { in: exact } });
    if (filters.rooms.includes("5+")) any.push({ room_count: { greater_than_equal: 5 } });
    where.push({ or: any });
  }
  return where;
};

const soldWhere = (where: Where): Where => ({
  and: [
    where,
    { status: { equals: "hidden" } },
    { hidden_at: { greater_than: new Date(Date.now() - SOLD_PAGE_MS).toISOString() } },
  ],
});

/** Published properties and the recently sold ones among `where`; the second read bypasses access, narrowed to the window. */
const fetchVisible = async (where: Where): Promise<FavoriteProperty[]> => {
  const [published, sold] = await Promise.all([
    fetchRows({ and: [where, { status: { equals: "published" } }] }, false),
    fetchRows(soldWhere(where), true),
  ]);
  return [
    ...published.map((property): FavoriteProperty => ({ kind: "published", property })),
    ...sold.map((property): FavoriteProperty => ({ kind: "sold", property })),
  ];
};

const ukCollator = new Intl.Collator("uk");

export const payloadPropertiesDriver: PropertiesDriver = {
  fetchPublishedProperties: async (filters) => {
    const ids = await sortedIds(filterClauses(filters), filters.sort);
    const from = (filters.page - 1) * PAGE_SIZE;
    return {
      // A page past the last row is not an error: empty page + the real total.
      items: await fetchPublishedByIds(ids.slice(from, from + PAGE_SIZE)),
      total: ids.length,
      page: filters.page,
      pageCount: Math.max(1, Math.ceil(ids.length / PAGE_SIZE)),
    };
  },

  fetchPublishedPrices: async (filters) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "properties",
      where: { and: [{ status: { equals: "published" } }, { price_usd: { exists: true } }, ...filterClauses(filters)] },
      select: { price_usd: true },
      depth: 0,
      pagination: false,
      overrideAccess: false,
    });
    return docs.flatMap((doc) => doc.price_usd ?? []);
  },

  fetchPropertyBySlug: async (slug) => {
    const [found] = await fetchVisible({ slug: { equals: slug } });
    return found ?? null;
  },

  fetchPropertiesByIds: async (ids) => {
    const valid = ids.filter(isUuid);
    if (valid.length === 0) return [];
    const byId = new Map((await fetchVisible({ id: { in: valid } })).map((item) => [item.property.id, item]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  },

  fetchSimilarProperties: async (target) => {
    const where: Where[] = [
      { deal: { equals: target.deal } },
      { property_type: { equals: target.property_type } },
      { id: { not_equals: target.id } },
    ];
    // Unknown price: same deal + type only (newest first).
    if (target.price_usd !== null) {
      where.push(
        { price_usd: { greater_than_equal: Math.floor(target.price_usd * (1 - SIMILAR_PRICE_RANGE)) } },
        { price_usd: { less_than_equal: Math.ceil(target.price_usd * (1 + SIMILAR_PRICE_RANGE)) } },
      );
    }
    return fetchPublishedByIds((await sortedIds(where, "newest")).slice(0, SIMILAR_LIMIT));
  },

  fetchExclusiveProperties: async (limit) => {
    const flagged = (await sortedIds([{ is_exclusive: { equals: true } }], "newest")).slice(0, limit);
    const rest = limit - flagged.length;
    // Top up with the most expensive published sale properties that are not flagged.
    const topUp =
      rest > 0
        ? (
            await sortedIds(
              [{ deal: { equals: "sell" } }, { is_exclusive: { equals: false } }, { price_usd: { exists: true } }],
              "price_desc",
            )
          ).slice(0, rest)
        : [];
    return fetchPublishedByIds([...flagged, ...topUp]);
  },

  fetchPublishedPlaces: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "properties",
      where: { status: { equals: "published" } },
      select: { district: true, microdistrict: true, metro: true },
      depth: 0,
      pagination: false,
      overrideAccess: false,
    });
    const namesOf = (column: (typeof PLACE_COLUMNS)[number]) =>
      [...new Set(docs.flatMap((doc) => doc[column]?.trim() || []))].sort(ukCollator.compare);
    return { district: namesOf("district"), microdistrict: namesOf("microdistrict"), metro: namesOf("metro") };
  },

  fetchSitemapProperties: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "properties",
      where: { status: { equals: "published" } },
      select: { slug: true, updatedAt: true },
      sort: ["-updatedAt", "id"],
      limit: SITEMAP_MAX_PROPERTIES,
      depth: 0,
      overrideAccess: false,
    });
    return docs.map((doc) => ({ slug: doc.slug, updated_at: doc.updatedAt }));
  },
};
