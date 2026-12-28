import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TablesInsert, TablesUpdate } from "@/lib/supabase/database.types";
import type { SyncDriver } from "../driver-types";
import type { ExistingSyncProperty } from "../sync";
import { syncPropertyPhotos } from "./sync-photos";

const PAGE = 1000;
const UNIQUE_VIOLATION = "23505";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`sync: ${what} failed: ${error.message}`);
};

export const supabaseSyncDriver: SyncDriver = {
  fetchProperties: async () => {
    const admin = createAdminClient();
    const out: ExistingSyncProperty[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin
        .from("properties")
        .select("id, external_id, slug, status, source_updated_at, published_at, agent_id, locality, district, street, house, lat, lng")
        .eq("source", "plektan")
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) return fail("loading properties", error);
      out.push(...data);
      if (data.length < PAGE) return out;
    }
  },

  insertProperty: async (row, slug) => {
    const insert: TablesInsert<"properties"> = { ...row, slug };
    const { data, error } = await createAdminClient().from("properties").insert(insert).select("id, slug").single();
    if (!error) return { ok: true, ...data };
    if (error.code === UNIQUE_VIOLATION) return { ok: false, reason: "slug_taken" };
    return fail("inserting a property", error);
  },

  updateProperty: async (id, patch) => {
    const update: TablesUpdate<"properties"> = patch;
    const { error } = await createAdminClient().from("properties").update(update).eq("id", id);
    if (error) return fail("updating a property", error);
  },

  hideProperties: async (ids) => {
    const { error } = await createAdminClient().from("properties").update({ status: "hidden" }).in("id", [...ids]);
    if (error) return fail("hiding properties", error);
  },

  syncPropertyPhotos: (request) => syncPropertyPhotos(createAdminClient(), request),

  fetchAgents: async () => {
    const { data, error } = await createAdminClient()
      .from("agents")
      .select("id, external_id, name, phones, email, is_active")
      .eq("source", "plektan");
    if (error) return fail("loading agents", error);
    return data;
  },

  insertAgent: async (externalId, agent) => {
    const { data, error } = await createAdminClient()
      .from("agents")
      .insert({ ...agent, source: "plektan", external_id: externalId })
      .select("id")
      .single();
    if (error) return fail("inserting an agent", error);
    return data.id;
  },

  updateAgent: async (id, agent) => {
    const { error } = await createAdminClient().from("agents").update(agent).eq("id", id);
    if (error) return fail("updating an agent", error);
  },

  deactivateAgents: async (ids) => {
    const { error } = await createAdminClient().from("agents").update({ is_active: false }).in("id", [...ids]);
    if (error) return fail("deactivating agents", error);
  },

  fetchAgentPhotos: async (ids) => {
    const { data, error } = await createAdminClient().from("agents").select("id, photo_url").in("id", [...ids]);
    if (error) return fail("loading agent photos", error);
    return new Map(data.map((row) => [row.id, row.photo_url]));
  },

  setAgentPhoto: async (id, key) => {
    const { error } = await createAdminClient().from("agents").update({ photo_url: key }).eq("id", id);
    if (error) return fail("saving an agent photo", error);
  },

  saveSyncState: async (state) => {
    const { error } = await createAdminClient().from("settings").update(state).eq("id", true);
    if (error) return fail("writing the cursor", error);
  },
};
