// Relative and type-only imports: the Payload config loads this file too.
import type { Deal, PropertyCurrency, PropertyType } from "./rows";

// The select values of the CMS (source of truth: its generated types). Arrays feed zod and UI option lists.
export const DEALS = ["sell", "rent_long", "rent_day"] as const satisfies readonly Deal[];
export const PROPERTY_TYPES = ["flat", "house", "commercial", "plot"] as const satisfies readonly PropertyType[];
export const CURRENCIES = ["UAH", "USD", "EUR"] as const satisfies readonly PropertyCurrency[];
export type Currency = (typeof CURRENCIES)[number];

// Plektan value lists (docs/reference/plektan-api.md). Stored as text, so a new value needs no migration.
export const FLAT_PROP_KINDS = [
  "isolated", "apartments", "penthouse", "studio", "gostinka", "another_sleeping", "unfinished_new_build",
] as const;
export const HOUSE_PROP_KINDS = [
  "single", "part", "town_house", "palace", "holiday_home", "unfinished",
] as const;
export const PLOT_PROP_KINDS = [
  "dilapidated_house", "dacha", "construction_residential", "construction_non_residential",
  "private_house_building", "agricultural_purposes", "island",
] as const;
export const COMMERCIAL_PROP_KINDS = [
  "office_in_house", "office_center", "office_free", "office_premise", "pavilion", "pharmacy", "shop",
  "supermarket", "mart", "trade_premise", "restaurant", "cafe", "bar", "pizzeria", "restaurant-fastfood",
  "catering_object", "dry_cleaners", "beauty_parlor", "hairdressing_saloon", "dental_office", "clinic",
  "car_service", "fitness_center", "service_object", "club", "theatre", "cinema", "bowling", "night_club",
  "culture_object", "storehouse", "production_area", "industrial_complex", "garage", "hotel", "hostel",
  "agricultural object", "other_infrastructure", "unfinished_object",
] as const;

/** Plektan `prop_kind` values per property type (a sync `search` needs them all). */
export const PROP_KINDS_BY_PROPERTY = {
  flat: FLAT_PROP_KINDS,
  house: HOUSE_PROP_KINDS,
  commercial: COMMERCIAL_PROP_KINDS,
  plot: PLOT_PROP_KINDS,
} as const satisfies Record<(typeof PROPERTY_TYPES)[number], readonly string[]>;

export const PROP_KINDS = [
  ...FLAT_PROP_KINDS,
  ...HOUSE_PROP_KINDS,
  ...PLOT_PROP_KINDS,
  ...COMMERCIAL_PROP_KINDS,
] as const;
export const REPAIRS = [
  "without_repair", "no_internal_works", "without_finishing", "cosmetic", "partial", "major", "evro",
  "architectural_design",
] as const;
export const WALL_MATERIALS = [
  "panel", "brick", "gas_block", "cinder_block", "monolit_carcas", "foam_concrete", "keramzit_concrete",
  "poroterm", "rakushnik_brick", "wood_brick", "wood",
] as const;
export const HOUSING_CLASSES = ["econom", "business", "elit"] as const;

export type PropKind = (typeof PROP_KINDS)[number];

/** What a property entered in the admin may hold (the sync writes what Plektan sends). */
export const PROPERTY_LIMITS = {
  title: 200,
  address: 120,
  description: 10_000,
  seoTitle: 120,
  seoDescription: 300,
  maxPrice: 1_000_000_000_000,
  maxArea: 1_000_000,
  maxRooms: 100,
  minStorey: -5,
  maxStorey: 200,
  photos: 40,
} as const;
