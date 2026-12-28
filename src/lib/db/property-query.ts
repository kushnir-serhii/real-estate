import { z } from "zod";
import { AMENITIES } from "./property-amenities";
import { DEALS, PROP_KINDS, PROPERTY_TYPES } from "./property-values";
import type { AgentRow, PropertyPhotoRow, PropertyRow } from "./rows";

/** Public property query: filters, result types and constants shared by the facade and the CMS reads. */

export const PAGE_SIZE = 12;

/**
 * How long a hidden property stays reachable at its URL as a «sold» page (product decision, spec 005).
 * The photo access rules of the CMS use the same window.
 */
export const SOLD_PAGE_DAYS = 7;
export const SOLD_PAGE_MS = SOLD_PAGE_DAYS * 24 * 60 * 60 * 1000;

export const ROOM_OPTIONS = ["1", "2", "3", "4", "5+"] as const;
export const SORTS = ["price_asc", "price_desc", "area_asc", "area_desc", "newest"] as const;

/** URL value to array: accepts `a`, `a,b` or repeated params (`string[]`). */
const listOf = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => {
      if (v === undefined || v === "") return undefined;
      const parts = Array.isArray(v) ? v : [v];
      return parts.flatMap((p) => (typeof p === "string" ? p.split(",") : [p])).filter((p) => p !== "");
    },
    z.array(item).optional(),
  );

const optionalNumber = z.preprocess(
  (v) => (v === undefined || v === "" ? undefined : v),
  z.coerce.number().nonnegative().optional(),
);

/**
 * Catalog filters, parsed from URL searchParams.
 * Price bounds are already normalized to USD (`price_usd`): the caller converts the visitor's
 * currency with the exchange rates, so this layer stays free of rates.
 */
export const propertyFiltersSchema = z.object({
  deal: z.enum(DEALS).optional(),
  property_type: z.enum(PROPERTY_TYPES).optional(),
  prop_kind: listOf(z.enum(PROP_KINDS)),
  rooms: listOf(z.enum(ROOM_OPTIONS)),
  price_usd_from: optionalNumber,
  price_usd_to: optionalNumber,
  area_from: optionalNumber,
  area_to: optionalNumber,
  // Places add up: a property matches when it is in any of the chosen districts, neighbourhoods or stations.
  district: listOf(z.string().min(1)),
  microdistrict: listOf(z.string().min(1)),
  metro: listOf(z.string().min(1)),
  /** Signs the property must have, all of them. */
  amenities: listOf(z.enum(AMENITIES)),
  sort: z.enum(SORTS).default("newest"),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});

export type PropertyFilters = z.infer<typeof propertyFiltersSchema>;
export type PropertyFiltersInput = z.input<typeof propertyFiltersSchema>;

export type PropertyPhoto = Pick<PropertyPhotoRow, "id" | "position" | "r2_key" | "width" | "height" | "sizes">;
export type PropertyAgent = Pick<AgentRow, "id" | "name" | "phones" | "email" | "photo_url">;
export type PublishedProperty = Omit<PropertyRow, "raw" | "house" | "agent_id"> & {
  property_photos: PropertyPhoto[];
  agent: PropertyAgent | null;
};

/** Places that published properties are in: the options of the location filter. */
export type PublishedPlaces = { district: string[]; microdistrict: string[]; metro: string[] };

export type PropertyPage = {
  items: PublishedProperty[];
  total: number;
  page: number;
  pageCount: number;
};

/** `published`: normal page. `sold`: hidden less than SOLD_PAGE_DAYS ago (page says it is sold, noindex). */
export type PropertyBySlug =
  | { kind: "published"; property: PublishedProperty }
  | { kind: "sold"; property: PublishedProperty };

export type FavoriteProperty = PropertyBySlug;

export type SimilarTo = Pick<PublishedProperty, "id" | "deal" | "property_type" | "price_usd">;

export type SitemapProperty = Pick<PublishedProperty, "slug" | "updated_at">;

/** How many properties the home «exclusive» collection shows. */
export const EXCLUSIVE_LIMIT = 6;

export const SIMILAR_LIMIT = 4;
export const SIMILAR_PRICE_RANGE = 0.3;

/** A sitemap file holds at most 50 000 URLs; beyond that it would need a sitemap index (not needed for one agency). */
export const SITEMAP_MAX_PROPERTIES = 45_000;
