import "server-only";

import { getPublishedPlaces } from "@/lib/db/properties";
import type { PublishedPlaces } from "@/lib/db/properties";

/** Location options for the filter form; the form still works (without the field) if they fail. */
export const loadPlaceOptions = async (): Promise<PublishedPlaces> => {
  try {
    return await getPublishedPlaces();
  } catch (error) {
    console.warn("catalog: places unavailable", error instanceof Error ? error.message : error);
    return { district: [], microdistrict: [], metro: [] };
  }
};
