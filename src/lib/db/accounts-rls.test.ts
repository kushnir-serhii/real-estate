import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDemoSeed } from "@/lib/demo/seed";
import type { Database } from "@/lib/supabase/database.types";
import { USER_FAVORITES_MAX } from "./user-favorites-values";

/**
 * RLS test for visitor accounts (spec 019), Supabase only: it needs the local stack and the service role key and
 * is skipped without them (CI runs it against a real database and fails if it was skipped). Sign-ups are open
 * since the accounts migration, so any signed-in user is an «authenticated» non-admin: every table must keep
 * them out except their own favorites. Sign-ins are few on purpose (auth allows ~30 per 5 minutes per IP).
 */

type Client = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const probe = async (): Promise<boolean> => {
  if (!url || !anonKey || !serviceKey) return false;
  try {
    const response = await fetch(`${url}/rest/v1/favorites?select=user_id&limit=1`, {
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
};

const reachable = await probe();

const seed = buildDemoSeed(Date.now());
const publishedIds = seed.properties.filter((row) => row.status === "published").map((row) => row.id);
const DRAFT_SLUG = "2-kimnatna-kvartyra-kyiv-d7a001";
const DEMO_VISITOR_ID = "00000000-0000-4000-8000-0000000000c1";

describe.skipIf(!reachable)("accounts: RLS for a signed-in non-admin", () => {
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  let service: Client;
  let anon: Client;
  let alice: Client;
  let bob: Client;
  let aliceId = "";
  let bobId = "";
  const throwawayUsers: string[] = [];
  const throwawayProperties: string[] = [];

  const newSignedInUser = async (): Promise<{ client: Client; id: string }> => {
    const { createClient } = await import("@supabase/supabase-js");
    const email = `rls-${crypto.randomUUID()}@example.com`;
    const password = `pw-${crypto.randomUUID()}`;
    const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error || !created.data.user) throw new Error(`createUser failed: ${created.error?.message}`);
    throwawayUsers.push(created.data.user.id);
    const client = createClient<Database>(url ?? "", anonKey ?? "", options);
    const signedIn = await client.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw new Error(`signIn failed: ${signedIn.error.message}`);
    return { client, id: created.data.user.id };
  };

  beforeAll(async () => {
    const { createClient } = await import("@supabase/supabase-js");
    service = createClient<Database>(url ?? "", serviceKey ?? "", options);
    anon = createClient<Database>(url ?? "", anonKey ?? "", options);
    ({ client: alice, id: aliceId } = await newSignedInUser());
    ({ client: bob, id: bobId } = await newSignedInUser());
  });

  afterAll(async () => {
    if (!service) return;
    await service.from("properties").delete().like("slug", "rls-test-%");
    for (const id of throwawayUsers) await service.auth.admin.deleteUser(id);
  });

  const newProperties = async (count: number): Promise<string[]> => {
    const rows = Array.from({ length: count }, () => ({
      slug: `rls-test-${crypto.randomUUID()}`,
      title: "Тест RLS",
      deal: "sell" as const,
      property_type: "flat" as const,
      source: "admin" as const,
      status: "hidden" as const,
    }));
    const { data, error } = await service.from("properties").insert(rows).select("id");
    if (error) throw new Error(`insert properties failed: ${error.message}`);
    const ids = data.map((row) => row.id);
    throwawayProperties.push(...ids);
    return ids;
  };

  describe("admin-only data stays closed", () => {
    it("is not an admin", async () => {
      expect((await alice.rpc("is_admin")).data).toBe(false);
    });

    it.each(["leads", "admins", "ai_conversations", "ai_messages", "ai_usage", "settings"] as const)("reads no rows of %s", async (table) => {
      const { data } = await alice.from(table).select("*");
      expect(data ?? []).toEqual([]);
      // The test means something only when the table has rows for an admin to read.
      if (table !== "ai_usage") {
        const { count } = await service.from(table).select("*", { count: "exact", head: true });
        expect(count).toBeGreaterThan(0);
      }
    });

    it("reads what the public reads: published or sold in the last 7 days, never a draft", async () => {
      const { data, error } = await alice.from("properties").select("id, slug, status, hidden_at");
      expect(error).toBeNull();
      expect(data?.length).toBeGreaterThan(0);
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      expect((data ?? []).every((row) => row.status === "published" || Date.parse(row.hidden_at ?? "") > weekAgo)).toBe(true);
      expect((data ?? []).some((row) => row.slug === DRAFT_SLUG)).toBe(false);
      const photos = await alice.from("property_photos").select("property_id");
      const visible = new Set((data ?? []).map((row) => row.id));
      expect((photos.data ?? []).every((row) => visible.has(row.property_id))).toBe(true);
    });

    it("reads only published posts", async () => {
      const posts = await alice.from("posts").select("status");
      expect(posts.error).toBeNull();
      expect((posts.data ?? []).every((row) => row.status === "published")).toBe(true);
      const draftPosts = await service.from("posts").select("id", { count: "exact", head: true }).neq("status", "published");
      expect(draftPosts.count).toBeGreaterThan(0);
    });

    it("can't write properties, posts or pages", async () => {
      const slug = `rls-test-${crypto.randomUUID()}`;
      const insertProperty = await alice
        .from("properties")
        .insert({ slug, title: "x", deal: "sell", property_type: "flat", source: "admin" });
      expect(insertProperty.error).not.toBeNull();
      const insertPost = await alice.from("posts").insert({ slug, title: "x", category: "tips" });
      expect(insertPost.error).not.toBeNull();
      const insertPage = await alice.from("pages").insert({ slug, title: "x" });
      expect(insertPage.error).not.toBeNull();
      for (const table of ["properties", "posts", "pages"] as const) {
        const { count } = await service.from(table).select("*", { count: "exact", head: true }).eq("slug", slug);
        expect(count).toBe(0);
      }

      const publishedId = publishedIds[0];
      const updated = await alice.from("properties").update({ title: "Змінено" }).eq("id", publishedId).select("id");
      expect(updated.data ?? []).toEqual([]);
      const deleted = await alice.from("properties").delete().eq("id", publishedId).select("id");
      expect(deleted.data ?? []).toEqual([]);
      const { data } = await service.from("properties").select("title").eq("id", publishedId).single();
      expect(data?.title).not.toBe("Змінено");
    });
  });

  describe("favorites are the caller's own", () => {
    it("saves, reads and removes its own", async () => {
      const [property] = publishedIds;
      expect((await alice.from("favorites").insert({ user_id: aliceId, property_id: property })).error).toBeNull();
      const { data } = await alice.from("favorites").select("user_id, property_id");
      expect(data).toEqual([{ user_id: aliceId, property_id: property }]);
      expect((await alice.from("favorites").delete().eq("property_id", property)).error).toBeNull();
      expect((await alice.from("favorites").select("property_id")).data).toEqual([]);
    });

    it("never reads another user's favorites, the seeded visitor's included", async () => {
      expect((await service.from("favorites").select("property_id").eq("user_id", DEMO_VISITOR_ID)).data?.length).toBeGreaterThan(0);
      await service.from("favorites").upsert({ user_id: bobId, property_id: publishedIds[1] });
      const seen = await alice.from("favorites").select("user_id").eq("user_id", bobId);
      expect(seen.data ?? []).toEqual([]);
      const all = await alice.from("favorites").select("user_id");
      expect((all.data ?? []).every((row) => row.user_id === aliceId)).toBe(true);
      const visitorRows = await alice.from("favorites").select("user_id").eq("user_id", DEMO_VISITOR_ID);
      expect(visitorRows.data ?? []).toEqual([]);
    });

    it("can't save for someone else, remove someone else's or edit a row", async () => {
      await service.from("favorites").upsert({ user_id: bobId, property_id: publishedIds[1] });
      const forBob = await alice.from("favorites").insert({ user_id: bobId, property_id: publishedIds[2] });
      expect(forBob.error).not.toBeNull();
      expect(
        (await service.from("favorites").select("property_id").eq("user_id", bobId).eq("property_id", publishedIds[2])).data,
      ).toEqual([]);

      await alice.from("favorites").delete().eq("user_id", bobId);
      expect((await service.from("favorites").select("property_id").eq("user_id", bobId).eq("property_id", publishedIds[1])).data).toHaveLength(1);

      const edited = await bob.from("favorites").update({ created_at: "2001-01-01T00:00:00Z" }).eq("user_id", bobId).select("user_id");
      expect(edited.data ?? []).toEqual([]);
      const { data } = await service.from("favorites").select("created_at").eq("user_id", bobId).eq("property_id", publishedIds[1]).single();
      expect(new Date(data?.created_at ?? 0).getFullYear()).not.toBe(2001);
    });

    it("is closed to an anonymous caller", async () => {
      const read = await anon.from("favorites").select("user_id");
      expect(read.data ?? []).toEqual([]);
      const insert = await anon.from("favorites").insert({ user_id: DEMO_VISITOR_ID, property_id: publishedIds[0] });
      expect(insert.error).not.toBeNull();
      const remove = await anon.from("favorites").delete().eq("user_id", DEMO_VISITOR_ID).select("user_id");
      expect(remove.data ?? []).toEqual([]);
      expect((await service.from("favorites").select("property_id").eq("user_id", DEMO_VISITOR_ID)).data?.length).toBeGreaterThan(0);
    });

    it("refuses the 101st favorite of a user (the trigger)", async () => {
      const ids = await newProperties(USER_FAVORITES_MAX + 1);
      await service.from("favorites").delete().eq("user_id", bobId);
      const first = await bob.from("favorites").insert(ids.slice(0, USER_FAVORITES_MAX).map((property_id) => ({ user_id: bobId, property_id })));
      expect(first.error).toBeNull();
      const over = await bob.from("favorites").insert({ user_id: bobId, property_id: ids[USER_FAVORITES_MAX] });
      expect(over.error?.code).toBe("23514");
      const { count } = await service.from("favorites").select("*", { count: "exact", head: true }).eq("user_id", bobId);
      expect(count).toBe(USER_FAVORITES_MAX);
    }, 60_000);
  });

  describe("sign-up and admin sign-in", () => {
    it("an email sign-up through the public API can't sign in (confirmation required)", async () => {
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient<Database>(url ?? "", anonKey ?? "", options);
      const email = `signup-${crypto.randomUUID()}@example.com`;
      const password = `pw-${crypto.randomUUID()}`;
      const signUp = await client.auth.signUp({ email, password });
      if (signUp.data.user) throwawayUsers.push(signUp.data.user.id);
      // Either refused outright (no mail service to send the confirmation) or created unconfirmed: never a session.
      expect(signUp.data.session).toBeNull();
      const signIn = await client.auth.signInWithPassword({ email, password });
      expect(signIn.error).not.toBeNull();
      expect(signIn.data.session).toBeNull();
    });

    it("the seeded admin still signs in and is an admin", async () => {
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient<Database>(url ?? "", anonKey ?? "", options);
      const signedIn = await client.auth.signInWithPassword({ email: "demo@example.com", password: "admin12345" });
      expect(signedIn.error).toBeNull();
      expect(signedIn.data.session).not.toBeNull();
      expect((await client.rpc("is_admin")).data).toBe(true);
      expect((await client.from("leads").select("id").limit(1)).data?.length).toBe(1);
    });
  });
});
