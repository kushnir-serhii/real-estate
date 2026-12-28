// Relative imports only: the Payload CLI loads this file too.
import { ValidationError, type CollectionBeforeChangeHook, type PayloadRequest } from "payload";

import { AMENITIES, AMENITY_COLUMNS, amenityApplies } from "../../lib/db/property-amenities";
import { derivePrice, planGeocode, type AddressState } from "../../lib/db/property-derive";
import {
  HOUSING_CLASSES,
  PROP_KINDS_BY_PROPERTY,
  PROPERTY_LIMITS,
  REPAIRS,
  WALL_MATERIALS,
} from "../../lib/db/property-values";
import { createSlug } from "../../lib/sync/slugify";
import type { Property } from "../../payload-types";
import { isStaffUser } from "../access";
import { getPropertiesMode } from "../source-mode";
import { trimmed, type FieldError } from "../staff-data";

/**
 * What a save by staff does on top of the fields (the sync and the seed are not bound): checks of the values, the
 * address of the page, the dollar prices, the coordinates and the publish rules of the old admin (spec 008).
 * Only values that change are checked: Plektan may hold codes the lists don't know yet.
 */

type Draft = Partial<Property>;

const TEXT_FIELDS = [
  ["title", PROPERTY_LIMITS.title],
  ["description", PROPERTY_LIMITS.description],
  ["locality", PROPERTY_LIMITS.address],
  ["district", PROPERTY_LIMITS.address],
  ["microdistrict", PROPERTY_LIMITS.address],
  ["metro", PROPERTY_LIMITS.address],
  ["street", PROPERTY_LIMITS.address],
  ["house", PROPERTY_LIMITS.address],
  ["seo_title", PROPERTY_LIMITS.seoTitle],
  ["seo_description", PROPERTY_LIMITS.seoDescription],
  ["prop_kind", 60],
  ["repair", 60],
  ["wall_material", 60],
  ["housing_class", 60],
] as const;

const NUMBER_RANGES = [
  ["price_amount", 0, PROPERTY_LIMITS.maxPrice],
  ["area_total", 0, PROPERTY_LIMITS.maxArea],
  ["area_life", 0, PROPERTY_LIMITS.maxArea],
  ["area_kitchen", 0, PROPERTY_LIMITS.maxArea],
  ["area_lot", 0, PROPERTY_LIMITS.maxArea],
  ["room_count", 0, PROPERTY_LIMITS.maxRooms],
  ["storey", PROPERTY_LIMITS.minStorey, PROPERTY_LIMITS.maxStorey],
  ["storeys", 1, PROPERTY_LIMITS.maxStorey],
] as const;

const CODE_LISTS = [
  ["repair", REPAIRS],
  ["wall_material", WALL_MATERIALS],
  ["housing_class", HOUSING_CLASSES],
] as const;

const idOf = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  return typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" ? value.id : null;
};

const addressOf = (doc: Draft): AddressState => ({
  locality: doc.locality ?? null,
  district: doc.district ?? null,
  street: doc.street ?? null,
  house: doc.house ?? null,
  lat: doc.lat ?? null,
  lng: doc.lng ?? null,
});

/** Coordinates for a moved or unplaced address; a geocoder failure never fails the save. */
const coordinates = async (data: Draft, original: Draft | undefined, next: Draft) => {
  // Coordinates typed by hand win.
  const typed = (key: "lat" | "lng") => data[key] !== undefined && data[key] !== null && data[key] !== original?.[key];
  if (typed("lat") || typed("lng")) return null;
  const stored = original ? addressOf(original) : null;
  const plan = planGeocode(addressOf(next), stored);
  if (plan.kind === "skip") return null;
  if (plan.kind === "clear") return { lat: null, lng: null };
  try {
    const { geocode } = await import("../../lib/geocode");
    const { locality, district, street, house } = addressOf(next);
    const found = await geocode({ locality, district, street, house });
    return { lat: found?.lat ?? null, lng: found?.lng ?? null };
  } catch (error) {
    console.warn(`[cms] geocoding failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return { lat: null, lng: null };
  }
};

const usdRates = async (req: PayloadRequest) =>
  (await req.payload.findGlobal({ slug: "settings", depth: 0, overrideAccess: true, req })).exchange_rates;

export const applyStaffPropertyRules: CollectionBeforeChangeHook<Property> = async ({ data, originalDoc, req }) => {
  if (!isStaffUser(req.user)) return data;
  const input = data as Draft;
  for (const [field] of TEXT_FIELDS) {
    if (input[field] !== undefined) Object.assign(input, { [field]: trimmed(input[field]) });
  }
  const original = originalDoc as Draft | undefined;
  const next: Draft = { ...original, ...input };
  const changed = (field: keyof Draft) => input[field] !== undefined && input[field] !== original?.[field];
  const errors: FieldError[] = [];

  for (const [field, max] of TEXT_FIELDS) {
    const value = input[field];
    if (changed(field) && typeof value === "string" && value.length > max) {
      errors.push({ path: field, message: `Не більше ${max} символів` });
    }
  }
  for (const [field, min, max] of NUMBER_RANGES) {
    const value = input[field];
    if (changed(field) && typeof value === "number" && (value < min || value > max)) {
      errors.push({ path: field, message: `Від ${min} до ${max.toLocaleString("uk-UA")}` });
    }
  }
  for (const [field, list] of CODE_LISTS) {
    const value = input[field];
    if (changed(field) && typeof value === "string" && !(list as readonly string[]).includes(value)) {
      errors.push({ path: field, message: "Оберіть значення зі списку" });
    }
  }
  if (next.property_type && next.prop_kind && (changed("prop_kind") || changed("property_type"))) {
    const kinds: readonly string[] = PROP_KINDS_BY_PROPERTY[next.property_type];
    if (!kinds.includes(next.prop_kind)) errors.push({ path: "prop_kind", message: "Вид не підходить до цього типу об’єкта" });
  }
  const priceChanged = changed("price_amount") || changed("currency") || changed("area_total");
  if (priceChanged && typeof next.price_amount === "number" && !next.currency) {
    errors.push({ path: "currency", message: "Оберіть валюту, якщо вказана ціна" });
  }
  if (next.status === "published" && original?.status !== "published" && !next.locality?.trim()) {
    errors.push({ path: "locality", message: "Щоб опублікувати, вкажіть населений пункт" });
  }
  if ((input.photos?.length ?? 0) > PROPERTY_LIMITS.photos) {
    errors.push({ path: "photos", message: `Не більше ${PROPERTY_LIMITS.photos} фото` });
  }
  const agent = idOf(input.agent);
  if (agent !== null && agent !== idOf(original?.agent)) {
    const { totalDocs } = await req.payload.count({
      collection: "agents",
      where: { and: [{ id: { equals: agent } }, { is_active: { equals: true } }] },
      overrideAccess: true,
      req,
    });
    if (totalDocs === 0) errors.push({ path: "agent", message: "Агента не знайдено. Оберіть іншого." });
  }
  if (errors.length > 0) throw new ValidationError({ collection: "properties", errors, req });

  // A sign that doesn't fit the deal or the type is hidden in the form: it must not stay on unseen.
  for (const amenity of AMENITIES) {
    const column = AMENITY_COLUMNS[amenity];
    if (next[column] && !amenityApplies(amenity, next)) input[column] = false;
  }

  // The address of the page follows the title until the first publish, then never changes (it is in Google's index).
  if (!original?.published_at && next.title && (!original?.slug || changed("title"))) input.slug = createSlug(next.title);
  if (next.status === "published" && !original?.published_at) input.published_at = new Date().toISOString();

  if (priceChanged) {
    const price = derivePrice(
      { price_amount: next.price_amount ?? null, currency: next.currency ?? null, area_total: next.area_total ?? null },
      await usdRates(req),
    );
    Object.assign(input, price);
  }
  // In Plektan mode the address comes from Plektan, coordinates and all.
  if ((await getPropertiesMode(req)) === "admin") Object.assign(input, await coordinates(input, original, next));
  return data;
};
