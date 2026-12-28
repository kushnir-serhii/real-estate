import type { PropertyRow } from "./rows";

/**
 * Signs of a property that staff mark by hand (spec 025). Pure and light: client components and the CMS config import
 * it. An unmarked sign means «not known», so the site never says a property lacks one.
 */
export const AMENITIES = ["eoselya", "shelter", "backup_power"] as const;
export type Amenity = (typeof AMENITIES)[number];

/** The column of each sign. */
export const AMENITY_COLUMNS = {
  eoselya: "is_eoselya",
  shelter: "has_shelter",
  backup_power: "has_backup_power",
} as const satisfies Record<Amenity, keyof PropertyRow>;

/** The types a state mortgage («єОселя») is given for; only when buying. */
export const EOSELYA_TYPES = ["flat", "house"] as const satisfies readonly PropertyRow["property_type"][];

type Kind = { deal?: PropertyRow["deal"] | null; property_type?: PropertyRow["property_type"] | null };

/** Whether a sign makes sense for this deal and type; an unset deal or type (an open filter, a new form) rules nothing out. */
export const amenityApplies = (amenity: Amenity, { deal, property_type }: Kind): boolean => {
  if (property_type === "plot") return false;
  if (amenity !== "eoselya") return true;
  return (!deal || deal === "sell") && (!property_type || EOSELYA_TYPES.some((type) => type === property_type));
};

type AmenityFields = Pick<PropertyRow, "deal" | "property_type" | (typeof AMENITY_COLUMNS)[Amenity]>;

/** The signs to show for a property. Checked against its deal and type: a sync may change them after the mark was set. */
export const amenitiesOf = (property: AmenityFields): Amenity[] =>
  AMENITIES.filter((amenity) => property[AMENITY_COLUMNS[amenity]] && amenityApplies(amenity, property));
