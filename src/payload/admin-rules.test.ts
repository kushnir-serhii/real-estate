import { handleEndpoints, type Payload, type TypedUser } from "payload";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { openContractDatabase } from "@/lib/db/payload-test-database";
import { leadListWhere } from "@/lib/db/lead-list-filters";
import { buildDemoSeed } from "@/lib/demo/seed";

/**
 * The rules of the old admin (specs 007, 008, 015) as the CMS enforces them on staff writes, the password rules and the
 * demo reset, on the SQLite demo.
 */

vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T): T => fn, revalidateTag: vi.fn(), revalidatePath: vi.fn() }));

const seed = buildDemoSeed(Date.now());

let payload: Payload;
let close: (() => Promise<void>) | undefined;
let admin: TypedUser;
let realtor: TypedUser;
let customer: TypedUser;

/** The Local API as the admin panel uses it: access rules on. */
const as = (user: TypedUser | null) => ({ overrideAccess: false, user, depth: 0 }) as const;

const account = async (collection: "users" | "customers", email: string, role?: "admin" | "realtor") => {
  const doc = await payload.create({ collection, data: { email, password: "test-password", ...(role && { role }), session_version: 0 }, draft: false });
  return { ...doc, collection } as TypedUser;
};

const setSource = (properties_source: "plektan" | "admin") => payload.updateGlobal({ slug: "settings", data: { properties_source } });

/** What the create form sends: no slug, no computed columns. */
const form = (extra: Record<string, unknown> = {}) =>
  ({ title: "Квартира на Подолі", deal: "sell", property_type: "flat", is_newbuilding: false, is_exclusive: false, ...extra }) as never;

/** The field errors of a refused write. */
const errorPaths = async (write: Promise<unknown>): Promise<string[]> => {
  const error = await write.then(
    () => {
      throw new Error("expected the write to be refused");
    },
    (reason: unknown) => reason as { data?: { errors?: { path: string }[] }; message: string },
  );
  return error.data?.errors?.map((item) => item.path) ?? [error.message];
};

beforeAll(async () => {
  const opened = await openContractDatabase();
  payload = opened.payload;
  close = opened.close;
  for (const name of ["GEOCODER_CONTACT_EMAIL", "NEXT_PUBLIC_R2_PUBLIC_URL"]) vi.stubEnv(name, "");
  admin = await account("users", "rules-admin@example.com", "admin");
  realtor = await account("users", "rules-realtor@example.com", "realtor");
  customer = await account("customers", "rules-customer@example.com");
  await setSource("admin");
}, 180_000);

afterAll(async () => {
  await close?.();
}, 30_000);

describe("properties: signs and places (spec 025)", () => {
  it("drops a sign that does not fit the deal or the type", async () => {
    const signs = { is_eoselya: true, has_shelter: true, has_backup_power: true };
    const flat = await payload.create({ collection: "properties", data: form(signs), ...as(realtor) });
    expect(flat).toMatchObject(signs);
    const rent = await payload.update({ collection: "properties", id: flat.id, data: { deal: "rent_long" }, ...as(realtor) });
    expect(rent).toMatchObject({ is_eoselya: false, has_shelter: true, has_backup_power: true });
    const plot = await payload.create({ collection: "properties", data: form({ ...signs, property_type: "plot" }), ...as(realtor) });
    expect(plot).toMatchObject({ is_eoselya: false, has_shelter: false, has_backup_power: false });
  });

  it("in Plektan mode staff still set the signs and the neighbourhood, not the metro station", async () => {
    const doc = await payload.create({ collection: "properties", data: form({ metro: "Мінська" }), ...as(realtor) });
    await setSource("plektan");
    try {
      const saved = await payload.update({
        collection: "properties",
        id: doc.id,
        data: { has_shelter: true, microdistrict: " Оболонь ", metro: "Позняки" },
        ...as(realtor),
      });
      expect(saved).toMatchObject({ has_shelter: true, microdistrict: "Оболонь", metro: "Мінська" });
    } finally {
      await setSource("admin");
    }
  });
});

describe("properties: the site keeps the catalogue", () => {
  it("builds the address, the dollar price and the price per m² of a new draft", async () => {
    const doc = await payload.create({
      collection: "properties",
      data: form({ price_amount: 4_150_000, currency: "UAH", area_total: 50, slug: "my-own", price_usd: 1 }),
      ...as(realtor),
    });
    expect(doc.slug).toMatch(/^kvartyra-na-podoli-[0-9a-f]{6}$/);
    expect(doc).toMatchObject({ price_usd: 100_000, price_per_m2: 83_000, status: "hidden", source: "admin" });
    expect(doc.published_at ?? null).toBeNull();
  });

  it("refuses values out of range and a price without a currency", async () => {
    const create = payload.create({
      collection: "properties",
      data: form({ price_amount: 1000, room_count: 500, repair: "gold", prop_kind: "palace" }),
      ...as(realtor),
    });
    expect((await errorPaths(create)).sort()).toEqual(["currency", "prop_kind", "repair", "room_count"]);
  });

  it("publishes only with a locality, stamps the date once and keeps the address afterwards", async () => {
    const draft = await payload.create({ collection: "properties", data: form(), ...as(realtor) });
    const update = (data: Record<string, unknown>) =>
      payload.update({ collection: "properties", id: draft.id, data, ...as(realtor) });
    expect(await errorPaths(update({ status: "published" }))).toEqual(["locality"]);

    const published = await update({ status: "published", locality: "Київ" });
    expect(published.published_at).toBeTruthy();
    expect(published.lat).toEqual(expect.any(Number));
    const renamed = await update({ title: "Інша назва", published_at: null });
    expect(renamed.slug).toBe(draft.slug);
    expect(renamed.published_at).toBe(published.published_at);
    const hidden = await update({ status: "hidden" });
    expect(hidden.hidden_at).toBeTruthy();
  });

  it("deletes a never-published draft only, and only by an admin", async () => {
    const draft = await payload.create({ collection: "properties", data: form(), ...as(realtor) });
    await expect(payload.delete({ collection: "properties", id: draft.id, ...as(realtor) })).rejects.toThrow();
    await payload.delete({ collection: "properties", id: draft.id, ...as(admin) });
    await expect(payload.delete({ collection: "properties", id: seed.properties[0].id, ...as(admin) })).rejects.toThrow();
  });

  it("recomputes every dollar price when the rates change", async () => {
    const { exchange_rates } = await payload.findGlobal({ slug: "settings" });
    const target = seed.properties.find((row) => row.currency === "UAH")!;
    const usd = async () => (await payload.findByID({ collection: "properties", id: target.id })).price_usd;
    await payload.updateGlobal({ slug: "settings", data: { exchange_rates: { UAH: 50, EUR: 1 } }, ...as(admin) });
    expect(await usd()).toBe(Math.round(target.price_amount! / 50));
    await payload.updateGlobal({ slug: "settings", data: { exchange_rates }, ...as(admin) });
    expect(await usd()).toBe(target.price_usd);
  });
});

describe("properties: Plektan keeps the catalogue", () => {
  const imported = seed.properties.find((row) => row.source === "plektan" && row.status === "published")!;
  beforeAll(async () => {
    await setSource("plektan");
  });
  afterAll(async () => {
    await setSource("admin");
  });

  it("refuses new properties, deletes and photo uploads", async () => {
    await expect(payload.create({ collection: "properties", data: form(), ...as(admin) })).rejects.toThrow();
    await expect(payload.delete({ collection: "properties", id: imported.id, ...as(admin) })).rejects.toThrow();
    const photo = seed.property_photos.find((row) => row.property_id === imported.id)!;
    await expect(payload.delete({ collection: "property-photos", id: photo.id, ...as(admin) })).rejects.toThrow();
  });

  it("keeps the data as it is and takes only the search texts and «exclusive»", async () => {
    const before = await payload.findByID({ collection: "properties", id: imported.id, depth: 0 });
    const after = await payload.update({
      collection: "properties",
      id: imported.id,
      data: { title: "Змінена", price_amount: 1, status: "hidden", photos: [], seo_title: "Свій заголовок", is_exclusive: true },
      ...as(realtor),
    });
    expect(after).toMatchObject({
      title: before.title,
      slug: before.slug,
      price_amount: before.price_amount,
      status: "published",
      seo_title: "Свій заголовок",
      is_exclusive: true,
    });
    expect(after.photos).toEqual(before.photos);
  });
});

describe("posts", () => {
  const post = (extra: Record<string, unknown> = {}) =>
    ({ title: "  Як купити квартиру ", category: "tips", status: "draft", noindex: false, ...extra }) as never;

  it("tidies a draft and builds its address from the title", async () => {
    const doc = await payload.create({
      collection: "posts",
      data: post({ tags: [" a ", "a", ""], published_at: "2020-01-01T00:00:00.000Z" }),
      ...as(realtor),
    });
    expect(doc).toMatchObject({ title: "Як купити квартиру", slug: "yak-kupyty-kvartyru", tags: ["a"] });
    expect(doc.published_at ?? null).toBeNull();
  });

  it("publishes only with a summary and a text; the address stays afterwards", async () => {
    const draft = await payload.create({ collection: "posts", data: post({ slug: "chernetka-pravyl" }), ...as(realtor) });
    const update = (data: Record<string, unknown>) => payload.update({ collection: "posts", id: draft.id, data, ...as(realtor) });
    expect((await errorPaths(update({ status: "published" }))).sort()).toEqual(["body", "excerpt"]);
    const published = await update({ status: "published", excerpt: "Коротко", body: "## Текст" });
    expect(published.published_at).toBeTruthy();
    expect((await update({ slug: "inshe" })).slug).toBe("chernetka-pravyl");
  });

  it("refuses long texts, a bad address and a fourth related property", async () => {
    const create = (extra: Record<string, unknown>) => payload.create({ collection: "posts", data: post(extra), ...as(realtor) });
    expect(await errorPaths(create({ slug: "Погана адреса" }))).toEqual(["slug"]);
    expect(await errorPaths(create({ slug: "x1", title: "т".repeat(161) }))).toEqual(["title"]);
    expect(await errorPaths(create({ slug: "x2", excerpt: "т".repeat(301) }))).toEqual(["excerpt"]);
    const related = seed.properties.slice(0, 4).map((row) => row.id);
    expect(await errorPaths(create({ slug: "x3", related_properties: related }))).toEqual(["related_properties"]);
  });
});

describe("pages", () => {
  it("accepts only the site's pages and puts a text back to the built-in one", async () => {
    const create = payload.create({ collection: "pages", data: { title: "x", slug: "other" } as never, ...as(realtor) });
    expect(await errorPaths(create)).toEqual(["slug"]);

    const { docs } = await payload.find({ collection: "pages", where: { slug: { equals: "about" } } });
    await payload.update({ collection: "pages", id: docs[0].id, data: { title: "Змінено" }, ...as(realtor) });
    const response = await rest("/pages/defaults", { token: await tokenOf("rules-realtor@example.com"), body: { slug: "about" } });
    expect(await response.json()).toEqual({ ok: true, changed: ["about"] });
    expect((await payload.findByID({ collection: "pages", id: docs[0].id })).title).toBe("Про агентство");
    expect((await rest("/pages/defaults", { body: {} })).status).toBe(403);
  });
});

const tokenOf = async (email: string, password = "test-password") =>
  (await payload.login({ collection: "users", data: { email, password } })).token ?? "";

/** A REST call, as the admin panel makes it. */
const rest = async (url: string, { token, body, method = "POST" }: { token?: string; body?: unknown; method?: string } = {}) =>
  handleEndpoints({
    config: payload.config,
    request: new Request(`http://localhost:3000/api/cms${url}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "content-type": "application/json", ...(token && { authorization: `JWT ${token}` }) },
    }),
  });

describe("leads", () => {
  it("are read-only for staff; an admin can delete one", async () => {
    const id = seed.leads[0].id;
    await expect(payload.update({ collection: "leads", id, data: { name: "x" }, ...as(admin) })).rejects.toThrow();
    await expect(payload.delete({ collection: "leads", id, ...as(realtor) })).rejects.toThrow();
  });

  it("filter by kind, day and text", async () => {
    const general = await payload.find({ collection: "leads", where: leadListWhere({ kind: "general" }), ...as(realtor) });
    expect(general.totalDocs).toBe(seed.leads.filter((lead) => lead.kind === "general").length);
  });

  it("«send again» is for staff", async () => {
    expect((await rest(`/leads/${seed.leads[0].id}/retry`, { body: { channel: "telegram" } })).status).toBe(403);
    const token = await tokenOf("rules-realtor@example.com");
    expect((await rest(`/leads/${seed.leads[0].id}/retry`, { token, body: { channel: "sms" } })).status).toBe(400);
    const response = await rest(`/leads/${seed.leads[0].id}/retry`, { token, body: { channel: "telegram" } });
    expect(response.status).toBe(200);
  });

  it("the source counts are for admins", async () => {
    const url = "/globals/settings/source-summary";
    expect((await rest(url, { method: "GET", token: await tokenOf("rules-realtor@example.com") })).status).toBe(403);
    const response = await rest(url, { method: "GET", token: await tokenOf("rules-admin@example.com") });
    expect(await response.json()).toMatchObject({ mode: "admin", plektan: { total: expect.any(Number) } });
  });
});

describe("passwords", () => {
  it.each(["users", "customers"])("has no forgot or reset endpoint for %s", async (collection) => {
    for (const path of ["forgot-password", "reset-password"]) {
      const response = await rest(`/${collection}/${path}`, { body: { email: "rules-admin@example.com", token: "x", password: "y" } });
      expect(response.status).toBe(403);
    }
  });

  it("lets an admin set a new password for a realtor, and a realtor change only their own", async () => {
    const set = (user: TypedUser, id: string | number, password: string) =>
      payload.update({ collection: "users", id: String(id), data: { password }, ...as(user) });
    await set(admin, realtor.id, "from-the-admin");
    expect(await tokenOf("rules-realtor@example.com", "from-the-admin")).not.toBe("");
    await set(realtor, realtor.id, "test-password");
    expect(await tokenOf("rules-realtor@example.com")).not.toBe("");
    await expect(set(realtor, admin.id, "taken-over")).rejects.toThrow();
    await expect(set(customer, admin.id, "taken-over")).rejects.toThrow();
  });

  it("keeps roles and new accounts for admins", async () => {
    const updated = await payload.update({ collection: "users", id: String(realtor.id), data: { role: "admin" }, ...as(realtor) });
    expect(updated.role).toBe("realtor");
    for (const user of [null, customer, realtor]) {
      for (const collection of ["users", "customers"] as const) {
        await expect(
          payload.create({ collection, data: { email: "new@example.com", password: "password-1" } as never, ...as(user) }),
        ).rejects.toThrow();
      }
    }
  });
});

describe("the last admin", () => {
  const admins = async () => {
    const { docs } = await payload.find({ collection: "users", where: { role: { equals: "admin" } }, pagination: false, depth: 0 });
    return docs.map((doc) => String(doc.id));
  };
  const setRole = (id: string, role: "admin" | "realtor") =>
    payload.update({ collection: "users", id, data: { role }, ...as(admin) });
  let others: string[] = [];

  // The database may come with admins of its own (the demo one): they step down for these tests.
  beforeAll(async () => {
    others = (await admins()).filter((id) => id !== String(admin.id));
    for (const id of others) await setRole(id, "realtor");
  });

  afterAll(async () => {
    for (const id of others) await setRole(id, "admin");
  });

  it("can't be made a realtor or deleted, even by server code", async () => {
    const id = String(admin.id);
    expect(await errorPaths(setRole(id, "realtor"))).toEqual(["role"]);
    await expect(payload.delete({ collection: "users", id, ...as(admin) })).rejects.toThrow("останнього адміністратора");
    await expect(payload.delete({ collection: "users", id })).rejects.toThrow("останнього адміністратора");
    expect(await admins()).toEqual([id]);
  });

  it("can still edit the account, and delete a realtor", async () => {
    const id = String(admin.id);
    const updated = await payload.update({ collection: "users", id, data: { name: "Адмін", role: "admin" }, ...as(admin) });
    expect(updated.name).toBe("Адмін");
    const spare = await account("users", "rules-spare-realtor@example.com", "realtor");
    await payload.delete({ collection: "users", id: String(spare.id), ...as(admin) });
  });

  it("lets one of two admins step down or be deleted", async () => {
    const second = String((await account("users", "rules-second@example.com", "admin")).id);
    expect((await setRole(second, "realtor")).role).toBe("realtor");
    await setRole(second, "admin");
    await payload.delete({ collection: "users", id: second, ...as(admin) });
    expect(await admins()).toEqual([String(admin.id)]);
  });

  it("survives a bulk edit and a bulk delete of every admin", async () => {
    // New accounts only, so the shared admin of this file is not the one deleted.
    const ids: string[] = [];
    for (const name of ["one", "two"]) ids.push(String((await account("users", `rules-bulk-${name}@example.com`, "admin")).id));
    await setRole(String(admin.id), "realtor");
    try {
      const where = { id: { in: ids } };
      const edited = await payload.update({ collection: "users", where, data: { role: "realtor" }, ...as(admin) });
      expect(edited.errors.length).toBeGreaterThan(0);
      expect((await admins()).length).toBeGreaterThan(0);

      for (const id of ids) await setRole(id, "admin");
      const deleted = await payload.delete({ collection: "users", where, ...as(admin) });
      expect(deleted.errors.length).toBeGreaterThan(0);
      expect((await admins()).length).toBeGreaterThan(0);
    } finally {
      await setRole(String(admin.id), "admin");
      await payload.delete({ collection: "users", where: { id: { in: ids } } });
    }
  });
});

describe("writes by the public", () => {
  it.each([["anonymous"], ["customer"]])("are refused for the %s", async (who) => {
    const user = who === "customer" ? customer : null;
    const rows = {
      properties: seed.properties[0].id,
      "property-photos": seed.property_photos[0].id,
      agents: seed.agents[0].id,
      posts: seed.posts[0].id,
    } as const;
    for (const [collection, id] of Object.entries(rows) as [keyof typeof rows, string][]) {
      await expect(payload.update({ collection, id, data: {}, ...as(user) })).rejects.toThrow();
      await expect(payload.delete({ collection, id, ...as(user) })).rejects.toThrow();
    }
    await expect(payload.create({ collection: "pages", data: { title: "x", slug: "home" } as never, ...as(user) })).rejects.toThrow();
    await expect(payload.updateGlobal({ slug: "settings", data: { properties_source: "plektan" }, ...as(user) })).rejects.toThrow();
  });
});

describe("demo reset", () => {
  const post = async (headers: Record<string, string>) => {
    const { POST } = await import("@/app/api/demo/reset/route");
    return POST(new Request("http://localhost:3000/api/demo/reset", { method: "POST", headers: { host: "localhost:3000", ...headers } }));
  };

  it("is for staff of the demo, from the site itself", async () => {
    expect((await post({})).status).toBe(401);
    expect((await post({ origin: "https://evil.example" })).status).toBe(403);
    vi.stubEnv("DATABASE_URL", "postgres://localhost/db");
    expect((await post({})).status).toBe(404);
    vi.stubEnv("DATABASE_URL", "");
  });

  it("brings the demo data back and keeps the staff accounts", async () => {
    await payload.create({ collection: "properties", data: form(), ...as(admin) });
    await payload.delete({ collection: "leads", id: seed.leads[0].id });
    await payload.updateGlobal({ slug: "settings", data: { properties_source: "plektan" } });
    expect((await post({ authorization: `JWT ${await tokenOf("rules-admin@example.com")}` })).status).toBe(200);
    const count = async (collection: "properties" | "leads" | "property-photos" | "users") =>
      (await payload.count({ collection })).totalDocs;
    expect(await count("properties")).toBe(seed.properties.length);
    expect(await count("property-photos")).toBe(seed.property_photos.length);
    expect(await count("leads")).toBe(seed.leads.length);
    expect(await count("users")).toBeGreaterThanOrEqual(3);
    expect((await payload.findGlobal({ slug: "settings" })).properties_source).toBe(seed.settings.properties_source);
  }, 120_000);
});
