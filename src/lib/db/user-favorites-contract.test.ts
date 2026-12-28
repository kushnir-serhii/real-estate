import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAX_FAVORITES } from "@/features/favorites/favorites-store";
import { demoUserFavoritesDriver } from "@/lib/demo/db/user-favorites";
import { buildDemoSeed } from "@/lib/demo/seed";
import { getDemoStore, resetDemoStore } from "@/lib/demo/store";
import { ensureVisitorRecord } from "@/lib/demo/visitors";
import type { UserFavoritesDriver } from "./driver-types";
import { openContractDatabase, PAYLOAD_SUITE } from "./payload-test-database";
import { newBrowserIds, USER_FAVORITES_MAX } from "./user-favorites-values";

/**
 * Contract tests for the saved properties of a signed-in visitor: the same cases run against the demo driver
 * (always), the `payload` driver (always; throwaway SQLite, or Postgres in CI) and the Supabase driver (only when a local database with the service role key is reachable; skipped
 * otherwise). The Supabase run creates throwaway users through the service role, signs them in with the anon key
 * and hands the driver that client, so every statement runs under RLS like a real visitor's. Cases assert on the
 * lists of users they create themselves.
 */

type Visitor = { userId: string; driver: UserFavoritesDriver };

type Harness = {
  /** A new signed-in visitor with an empty list. */
  newVisitor(): Promise<Visitor>;
  /** Throwaway properties (any status), removed again by `cleanup`. */
  createProperties(count: number): Promise<string[]>;
  deleteProperty(id: string): Promise<void>;
  cleanup(): Promise<void>;
};

const seed = buildDemoSeed(Date.now());
const seedIds = seed.properties.filter((row) => row.status === "published").slice(0, 6).map((row) => row.id);
const DRAFT_ID = seed.properties.find((row) => row.slug === "2-kimnatna-kvartyra-kyiv-d7a001")?.id ?? "";
const UNKNOWN_ID = "00000000-0000-4000-8000-00000000ffff";

const runContract = (name: string, getHarness: () => Harness | Promise<Harness>, skip: boolean) => {
  describe.skipIf(skip)(`user favorites driver contract: ${name}`, () => {
    let h: Harness;
    beforeAll(async () => {
      h = await getHarness();
    }, 180_000);
    afterAll(async () => {
      await h?.cleanup();
    }, 120_000);

    it("a new visitor has an empty list", async () => {
      const { userId, driver } = await h.newVisitor();
      expect(await driver.fetchUserFavorites(userId)).toEqual([]);
    });

    it("lists the newest first; saving a saved property changes nothing", async () => {
      const { userId, driver } = await h.newVisitor();
      const [a, b, c] = seedIds;
      await driver.addUserFavorite(userId, a);
      await driver.addUserFavorite(userId, b);
      expect(await driver.addUserFavorite(userId, c)).toEqual([c, b, a]);
      expect(await driver.addUserFavorite(userId, a)).toEqual([c, b, a]);
      expect(await driver.fetchUserFavorites(userId)).toEqual([c, b, a]);
    });

    it("removes a property; removing one that isn't saved is fine", async () => {
      const { userId, driver } = await h.newVisitor();
      const [a, b, c] = seedIds;
      for (const id of [a, b, c]) await driver.addUserFavorite(userId, id);
      expect(await driver.removeUserFavorite(userId, b)).toEqual([c, a]);
      expect(await driver.removeUserFavorite(userId, b)).toEqual([c, a]);
      expect(await driver.removeUserFavorite(userId, UNKNOWN_ID)).toEqual([c, a]);
    });

    it("skips a property that doesn't exist, and a malformed id, instead of failing", async () => {
      const { userId, driver } = await h.newVisitor();
      await driver.addUserFavorite(userId, seedIds[0]);
      expect(await driver.addUserFavorite(userId, UNKNOWN_ID)).toEqual([seedIds[0]]);
      expect(await driver.addUserFavorite(userId, "not-a-uuid")).toEqual([seedIds[0]]);
    });

    it("keeps ids as they are: a draft or hidden property isn't joined or filtered", async () => {
      expect(DRAFT_ID).not.toBe("");
      const { userId, driver } = await h.newVisitor();
      expect(await driver.addUserFavorite(userId, DRAFT_ID)).toEqual([DRAFT_ID]);
    });

    describe("merge", () => {
      it("is the union: the browser's new ids in front in the browser's order, the account's own after, no duplicates", async () => {
        const { userId, driver } = await h.newVisitor();
        const [a, b, c, d, e] = seedIds;
        await driver.addUserFavorite(userId, a);
        await driver.addUserFavorite(userId, b); // account: [b, a]
        const merged = await driver.mergeUserFavorites(userId, [c, a, d, c, "not-a-uuid", UNKNOWN_ID, e]);
        expect(merged).toEqual([c, d, e, b, a]);
        expect(await driver.fetchUserFavorites(userId)).toEqual([c, d, e, b, a]);
        // The same merge again changes nothing.
        expect(await driver.mergeUserFavorites(userId, [c, a, d, e])).toEqual([c, d, e, b, a]);
      });

      it("into an empty account keeps the browser's order; an empty browser list changes nothing", async () => {
        const { userId, driver } = await h.newVisitor();
        const [a, b, c] = seedIds;
        expect(await driver.mergeUserFavorites(userId, [])).toEqual([]);
        expect(await driver.mergeUserFavorites(userId, [b, c, a])).toEqual([b, c, a]);
        expect(await driver.mergeUserFavorites(userId, [])).toEqual([b, c, a]);
      });

      it("skips properties that don't exist without losing the rest", async () => {
        const { userId, driver } = await h.newVisitor();
        const [a, b] = seedIds;
        expect(await driver.mergeUserFavorites(userId, [UNKNOWN_ID, a, UNKNOWN_ID, b])).toEqual([a, b]);
      });
    });

    describe("the cap of 100", () => {
      it("a hundred and first save drops the oldest", async () => {
        const { userId, driver } = await h.newVisitor();
        const ids = await h.createProperties(USER_FAVORITES_MAX + 1);
        for (const id of ids.slice(0, USER_FAVORITES_MAX)) await driver.addUserFavorite(userId, id);
        const full = await driver.fetchUserFavorites(userId);
        expect(full).toHaveLength(USER_FAVORITES_MAX);
        expect(full?.[0]).toBe(ids[USER_FAVORITES_MAX - 1]);

        const after = await driver.addUserFavorite(userId, ids[USER_FAVORITES_MAX]);
        expect(after).toHaveLength(USER_FAVORITES_MAX);
        expect(after?.[0]).toBe(ids[USER_FAVORITES_MAX]);
        expect(after).not.toContain(ids[0]);
        expect(after).toContain(ids[1]);
      }, 60_000);

      it("a merge past it keeps the browser's ids and drops the account's oldest", async () => {
        const { userId, driver } = await h.newVisitor();
        const ids = await h.createProperties(USER_FAVORITES_MAX + 2);
        const account = ids.slice(0, USER_FAVORITES_MAX);
        for (const id of account) await driver.addUserFavorite(userId, id); // newest is account[99]
        const browser = ids.slice(USER_FAVORITES_MAX); // two new ones
        const merged = await driver.mergeUserFavorites(userId, browser);
        expect(merged).toHaveLength(USER_FAVORITES_MAX);
        expect(merged.slice(0, 2)).toEqual(browser);
        expect(merged[2]).toBe(account[USER_FAVORITES_MAX - 1]);
        expect(merged).not.toContain(account[0]);
        expect(merged).not.toContain(account[1]);
        expect(merged).toContain(account[2]);
      }, 60_000);

      it("a merge of more than a hundred browser ids keeps the first hundred", async () => {
        const { userId, driver } = await h.newVisitor();
        const ids = await h.createProperties(USER_FAVORITES_MAX + 5);
        const merged = await driver.mergeUserFavorites(userId, ids);
        expect(merged).toEqual(ids.slice(0, USER_FAVORITES_MAX));
      }, 60_000);
    });

    it("a deleted property drops out of the list (cascade)", async () => {
      const { userId, driver } = await h.newVisitor();
      const [doomed] = await h.createProperties(1);
      await driver.addUserFavorite(userId, seedIds[0]);
      await driver.addUserFavorite(userId, doomed);
      expect(await driver.fetchUserFavorites(userId)).toEqual([doomed, seedIds[0]]);
      await h.deleteProperty(doomed);
      expect(await driver.fetchUserFavorites(userId)).toEqual([seedIds[0]]);
      expect(await driver.addUserFavorite(userId, doomed)).toEqual([seedIds[0]]);
    });
  });
};

// Demo driver: the store is the oracle's stand-in for the table.
const demoHarness = (): Harness => {
  const created: string[] = [];
  const template = getDemoStore().properties[0];
  return {
    newVisitor: async () => {
      const userId = crypto.randomUUID();
      ensureVisitorRecord(userId);
      return { userId, driver: demoUserFavoritesDriver };
    },
    createProperties: async (count) => {
      const rows = Array.from({ length: count }, () => ({ ...template, id: crypto.randomUUID(), slug: `fav-test-${crypto.randomUUID()}` }));
      getDemoStore().properties.push(...rows);
      created.push(...rows.map((row) => row.id));
      return rows.map((row) => row.id);
    },
    deleteProperty: async (id) => {
      const store = getDemoStore();
      store.properties = store.properties.filter((row) => row.id !== id);
    },
    cleanup: async () => {
      resetDemoStore();
    },
  };
};

runContract("demo", demoHarness, false);

describe("user favorites driver contract: demo only", () => {
  it("answers «no record» (null) for a visitor this process has never seen, and merge creates the record", async () => {
    const userId = crypto.randomUUID();
    expect(await demoUserFavoritesDriver.fetchUserFavorites(userId)).toBeNull();
    expect(await demoUserFavoritesDriver.addUserFavorite(userId, seedIds[0])).toBeNull();
    expect(await demoUserFavoritesDriver.removeUserFavorite(userId, seedIds[0])).toBeNull();
    expect(await demoUserFavoritesDriver.mergeUserFavorites(userId, [seedIds[0]])).toEqual([seedIds[0]]);
    expect(await demoUserFavoritesDriver.fetchUserFavorites(userId)).toEqual([seedIds[0]]);
  });

  it("an emptied list is a list, not «no record»", async () => {
    const userId = crypto.randomUUID();
    await demoUserFavoritesDriver.mergeUserFavorites(userId, [seedIds[0]]);
    expect(await demoUserFavoritesDriver.removeUserFavorite(userId, seedIds[0])).toEqual([]);
    expect(await demoUserFavoritesDriver.fetchUserFavorites(userId)).toEqual([]);
  });

  it("the seeded demo visitor has a few saved properties, all of them real", async () => {
    const ids = await demoUserFavoritesDriver.fetchUserFavorites("00000000-0000-4000-8000-0000000000c1");
    expect(ids?.length).toBeGreaterThan(0);
    const known = new Set(seed.properties.map((row) => row.id));
    expect(ids?.every((id) => known.has(id))).toBe(true);
  });
});

describe("user favorites values", () => {
  it("the server cap equals the browser store's", () => {
    expect(USER_FAVORITES_MAX).toBe(MAX_FAVORITES);
  });

  it("newBrowserIds: valid, unique, not in the account, in order, at most the cap", () => {
    const [a, b, c] = seedIds;
    expect(newBrowserIds([a], [b, a, b, "x", c])).toEqual([b, c]);
    const many = Array.from({ length: 150 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(newBrowserIds([], many)).toEqual(many.slice(0, USER_FAVORITES_MAX));
  });
});

const payloadHarness = async (): Promise<Harness> => {
  const { payload, close } = await openContractDatabase();
  const { payloadUserFavoritesDriver } = await import("./payload/user-favorites");
  const { ensureVisitorRecord: ensureCustomer } = await import("./payload/visitors");
  const properties: string[] = [];
  const visitors: string[] = [];
  return {
    newVisitor: async () => {
      const userId = crypto.randomUUID();
      await ensureCustomer(userId);
      visitors.push(userId);
      return { userId, driver: payloadUserFavoritesDriver };
    },
    createProperties: async (count) => {
      // Hidden drafts: invisible to the public reads other contract tests count, but a valid target for a favorite.
      const ids: string[] = [];
      for (let index = 0; index < count; index += 1) {
        const doc = await payload.create({
          collection: "properties",
          data: {
            slug: `fav-test-${crypto.randomUUID()}`,
            title: "Тест обраного",
            deal: "sell",
            property_type: "flat",
            source: "admin",
            status: "hidden",
            is_newbuilding: false,
            is_exclusive: false,
          },
          depth: 0,
        });
        ids.push(doc.id);
      }
      properties.push(...ids);
      return ids;
    },
    deleteProperty: async (id) => {
      await payload.delete({ collection: "properties", id });
    },
    cleanup: async () => {
      if (visitors.length > 0) await payload.delete({ collection: "customers", where: { id: { in: visitors } } });
      if (properties.length > 0) await payload.delete({ collection: "properties", where: { id: { in: properties } } });
      await close();
    },
  };
};

runContract(PAYLOAD_SUITE, payloadHarness, false);

// Supabase run: needs the local stack and the service role key. Probed with a short timeout; skipped when absent.
const probeSupabase = async (): Promise<boolean> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !key) return false;
  try {
    const response = await fetch(`${url}/rest/v1/favorites?select=user_id&limit=1`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
};

const supabaseReachable = await probeSupabase();

const supabaseHarness = async (): Promise<Harness> => {
  const { createClient } = await import("@supabase/supabase-js");
  const { createSupabaseUserFavoritesDriver } = await import("./supabase/user-favorites");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", options);
  const propertyIds: string[] = [];
  // One throwaway user, signed in once (auth allows ~30 sign-ins per 5 minutes per IP); every case starts with its list emptied.
  let visitor: Visitor | null = null;
  let userId = "";

  return {
    newVisitor: async () => {
      if (visitor === null) {
        const email = `favorites-${crypto.randomUUID()}@example.com`;
        const password = crypto.randomUUID();
        const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (created.error || !created.data.user) throw new Error(`createUser failed: ${created.error?.message}`);
        userId = created.data.user.id;
        const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", options);
        const signedIn = await client.auth.signInWithPassword({ email, password });
        if (signedIn.error) throw new Error(`signIn failed: ${signedIn.error.message}`);
        visitor = { userId, driver: createSupabaseUserFavoritesDriver(async () => client) };
      }
      const { error } = await admin.from("favorites").delete().eq("user_id", userId);
      if (error) throw new Error(`clear favorites failed: ${error.message}`);
      return visitor;
    },
    createProperties: async (count) => {
      // Hidden drafts: invisible to the public reads other contract tests count, but a valid target for a favorite.
      const rows = Array.from({ length: count }, () => ({
        slug: `fav-test-${crypto.randomUUID()}`,
        title: "Тест обраного",
        deal: "sell" as const,
        property_type: "flat" as const,
        source: "admin" as const,
        status: "hidden" as const,
      }));
      const { data, error } = await admin.from("properties").insert(rows).select("id");
      if (error) throw new Error(`insert properties failed: ${error.message}`);
      const ids = data.map((row) => row.id);
      propertyIds.push(...ids);
      return ids;
    },
    deleteProperty: async (id) => {
      const { error } = await admin.from("properties").delete().eq("id", id);
      if (error) throw new Error(`delete property failed: ${error.message}`);
    },
    cleanup: async () => {
      // By slug prefix: a short URL, and it also sweeps up leftovers of an interrupted run.
      if (propertyIds.length > 0) await admin.from("properties").delete().like("slug", "fav-test-%");
      if (userId) await admin.auth.admin.deleteUser(userId);
    },
  };
};

runContract("supabase (local database)", supabaseHarness, !supabaseReachable);
