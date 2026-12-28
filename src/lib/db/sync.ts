import "server-only";
import { loadByDriver } from "@/lib/data-driver";
import type { MappedPropertyRow } from "@/lib/sync/map-property";
import type { PhotoStats } from "@/lib/sync/photo-download";
import type { SyncDriver } from "./driver-types";

/** Storage of the Plektan sync (spec 003). Server code only. The in-memory demo store is never synced. */

export type ExistingSyncProperty = {
  id: string;
  external_id: string | null;
  slug: string;
  status: "published" | "hidden";
  source_updated_at: string | null;
  published_at: string | null;
  agent_id: string | null;
  locality: string | null;
  district: string | null;
  street: string | null;
  house: string | null;
  lat: number | null;
  lng: number | null;
};

export type ExistingSyncAgent = {
  id: string;
  external_id: string | null;
  name: string;
  phones: string[];
  email: string | null;
  is_active: boolean;
};

export type SyncAgentWrite = { name: string; phones: string[]; email: string | null; is_active: boolean };

type SyncColumns = {
  status?: "published" | "hidden";
  published_at?: string;
  synced_at?: string;
  /** Omitted = the stored agent stays. */
  agent_id?: string | null;
  lat?: number | null;
  lng?: number | null;
};

/** A new synced property, without its slug. */
export type SyncPropertyInsert = MappedPropertyRow & SyncColumns;
/** Only the given columns are written. */
export type SyncPropertyPatch = Partial<MappedPropertyRow> & SyncColumns;

export type PropertyPhotosResult = {
  /** Rows were added, removed or reordered (the property page needs a cache refresh). */
  changed: boolean;
  /** Photos that failed this run; the caller marks the property for a retry. */
  failed: number;
};

export type SyncPhotoRequest = {
  propertyId: string;
  /** Plektan photo URLs in Plektan's order. */
  sources: readonly string[];
  stats: PhotoStats;
  log: (message: string) => void;
};

export const getSyncDriver = (): Promise<SyncDriver> =>
  loadByDriver<SyncDriver>({
    demo: () => Promise.reject(new Error("sync: the in-memory demo has nothing to sync")),
    supabase: async () => (await import("@/lib/db/supabase/sync")).supabaseSyncDriver,
    payload: async () => (await import("@/lib/db/payload/sync")).payloadSyncDriver,
  });
