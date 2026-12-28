import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Payload, TypedUser } from "payload";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { buildDemoSeed } from "../lib/demo/seed";

/**
 * The CMS on a throwaway SQLite file: the demo seed loads into an empty database (`onInit`), and the access rules hold
 * for an anonymous request, a customer, a realtor and an admin.
 */

const dir = mkdtempSync(path.join(tmpdir(), "cms-test-"));
const seed = buildDemoSeed(Date.now());
const published = seed.properties.filter((property) => property.status === "published");
const hidden = seed.properties.find((property) => property.status === "hidden" && property.hidden_at !== null)!;
const draftPost = seed.posts.find((post) => post.status === "draft")!;

let payload: Payload;
let admin: TypedUser;
let realtor: TypedUser;
let customer: TypedUser;
let otherCustomer: TypedUser;

/** The Local API as REST runs it: access rules on. */
const as = (user: TypedUser | null) => ({ overrideAccess: false, user, depth: 0 }) as const;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("PAYLOAD_DATA_DIR", dir);
  vi.stubEnv("PAYLOAD_SECRET", "test-secret");
  for (const name of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) vi.stubEnv(name, "");

  const { getPayload } = await import("payload");
  const { default: config } = await import("../payload.config");
  payload = await getPayload({ config });

  const account = async (collection: "users" | "customers", email: string, role?: "admin" | "realtor") => {
    const doc = await payload.create({ collection, data: { email, password: "test-password", ...(role && { role }), session_version: 0 }, draft: false });
    return { ...doc, collection } as TypedUser;
  };
  admin = await account("users", "boss@example.com", "admin");
  realtor = await account("users", "realtor@example.com", "realtor");
  otherCustomer = await account("customers", "other@example.com");
  const seeded = await payload.findByID({ collection: "customers", id: seed.visitors[0].userId });
  customer = { ...seeded, collection: "customers" } as TypedUser;
}, 180_000);

afterAll(async () => {
  await payload?.destroy();
  // Windows can't delete an open file, and the adapter's `destroy` leaves the SQLite client open.
  (payload?.db as unknown as { client?: { close: () => void } } | undefined)?.client?.close();
  vi.unstubAllEnvs();
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    // libsql may hold the file a moment longer on Windows; it is a temp folder.
    console.warn("temp folder not removed:", error instanceof Error ? error.message : error);
  }
}, 30_000);

describe("demo seed in Payload", () => {
  const count = async (collection: Parameters<Payload["count"]>[0]["collection"]) =>
    (await payload.count({ collection })).totalDocs;

  it("loads every row of the seed", async () => {
    expect(await count("properties")).toBe(seed.properties.length);
    expect(await count("property-photos")).toBe(seed.property_photos.length);
    expect(await count("agents")).toBe(seed.agents.length);
    expect(await count("leads")).toBe(seed.leads.length);
    expect(await count("ai-conversations")).toBe(seed.ai_conversations.length);
    expect(await count("ai-messages")).toBe(seed.ai_messages.length);
    expect(await count("pages")).toBe(seed.pages.length);
    expect(await count("posts")).toBe(seed.posts.length);
    expect(await count("post-covers")).toBe(seed.posts.filter((post) => post.cover_key !== null).length);
    expect(await count("favorites")).toBe(seed.favorites.length);
    // The seeded demo visitor and the one made here.
    expect(await count("customers")).toBe(seed.visitors.length + 1);
    const settings = await payload.findGlobal({ slug: "settings" });
    expect(settings.properties_source).toBe(seed.settings.properties_source);
  });

  it("keeps ids, values, dates and the photo order", async () => {
    const source = seed.properties[0];
    const doc = await payload.findByID({ collection: "properties", id: source.id, depth: 0 });
    expect(doc).toMatchObject({
      slug: source.slug,
      price_amount: source.price_amount,
      currency: source.currency,
      price_usd: source.price_usd,
      agent: source.agent_id,
    });
    // The seed's dates are relative to its own «now»: the row keeps them, not the time of loading.
    expect(doc.createdAt).toBe(doc.published_at);
    expect(doc.updatedAt).toBe(doc.published_at);
    const order = seed.property_photos
      .filter((photo) => photo.property_id === source.id)
      .sort((a, b) => a.position - b.position)
      .map((photo) => photo.id);
    expect(doc.photos).toEqual(order);
    const sold = await payload.findByID({ collection: "properties", id: hidden.id, depth: 0 });
    expect(Date.now() - Date.parse(sold.hidden_at!)).toBeGreaterThan(24 * 60 * 60 * 1000);
  });

  it("makes WebP sizes named after their real width and writes them locally", async () => {
    const photo = await payload.findByID({ collection: "property-photos", id: seed.property_photos[0].id, depth: 0 });
    expect(photo.mimeType).toBe("image/webp");
    expect(photo.prefix).toBe(`properties/${seed.property_photos[0].property_id}`);
    expect(photo.sizes?.w480?.filename).toMatch(/^[0-9a-f]{10}-480\.webp$/);
    expect(photo.sizes?.w1600?.width).toBeLessThanOrEqual(1600);
    expect(readdirSync(path.join(dir, "media", "property-photos"))).toContain(photo.sizes?.w960?.filename);
  });

  it("refuses a photo row without a file", async () => {
    await expect(payload.create({ collection: "property-photos", data: { filename: "x.webp" }, ...as(admin) })).rejects.toThrow();
  });

  it("can run again without creating anything", async () => {
    const { seedDemoData } = await import("./seed");
    expect(await seedDemoData(payload)).toEqual({});
  });
});

describe("access", () => {
  it.each([["anonymous"], ["customer"]])("shows the %s only published properties and posts, and active agents", async (who) => {
    const user = who === "customer" ? customer : null;
    const properties = await payload.find({ collection: "properties", ...as(user), pagination: false });
    expect(properties.docs.map((doc) => doc.id).sort()).toEqual(published.map((property) => property.id).sort());
    const posts = await payload.find({ collection: "posts", ...as(user), pagination: false });
    expect(posts.docs.every((doc) => doc.status === "published")).toBe(true);
    expect(posts.totalDocs).toBe(seed.posts.filter((post) => post.status === "published").length);
    const agents = await payload.find({ collection: "agents", ...as(user) });
    expect(agents.totalDocs).toBe(seed.agents.filter((agent) => agent.is_active).length);
    await expect(payload.findByID({ collection: "properties", id: hidden.id, ...as(user) })).rejects.toThrow();
    await expect(payload.findByID({ collection: "posts", id: draftPost.id, ...as(user) })).rejects.toThrow();
  });

  it("hides photos of unpublished properties and private fields from the public", async () => {
    // Published, plus the «sold» window (hidden less than 7 days ago).
    const sold = seed.properties.filter(
      (property) => property.status === "hidden" && property.hidden_at !== null && Date.now() - Date.parse(property.hidden_at) < 7 * 24 * 60 * 60 * 1000,
    );
    const visible = new Set([...published, ...sold].map((property) => property.id));
    const photos = await payload.find({ collection: "property-photos", ...as(null), pagination: false });
    expect(photos.totalDocs).toBe(seed.property_photos.filter((photo) => visible.has(photo.property_id)).length);
    expect(photos.docs[0].source_url).toBeUndefined();

    await payload.update({ collection: "properties", id: published[0].id, data: { raw: { secret: true } } });
    const doc = await payload.findByID({ collection: "properties", id: published[0].id, ...as(null) });
    expect(doc.title).toBe(published[0].title);
    for (const field of ["raw", "house", "agent"] as const) expect(doc[field]).toBeUndefined();
    await expect(
      payload.find({ collection: "properties", where: { house: { equals: published[0].house } }, ...as(null) }),
    ).rejects.toThrow();
    const forStaff = await payload.findByID({ collection: "properties", id: published[0].id, ...as(realtor) });
    expect(forStaff.house).toBe(published[0].house);
  });

  it("keeps leads, the assistant, settings and accounts away from the public", async () => {
    for (const user of [null, customer]) {
      for (const collection of ["leads", "ai-conversations", "ai-messages", "ai-usage", "users"] as const) {
        await expect(payload.find({ collection, ...as(user) })).rejects.toThrow();
      }
      await expect(payload.findGlobal({ slug: "settings", ...as(user) })).rejects.toThrow();
      await expect(
        payload.create({
          draft: false,
          collection: "leads",
          data: {
            kind: "general",
            name: "x",
            phone: "1",
            consent_at: new Date().toISOString(),
            client_request_id: "x",
            plektan_status: "pending",
            plektan_attempts: 0,
            telegram_status: "pending",
            telegram_attempts: 0,
          },
          ...as(user),
        }),
      ).rejects.toThrow();
      await expect(
        payload.delete({ collection: "leads", id: seed.leads[0].id, ...as(user) }),
      ).rejects.toThrow();
    }
  });

  it("gives a realtor the listings and leads, not the staff accounts or settings", async () => {
    expect((await payload.find({ collection: "leads", ...as(realtor) })).totalDocs).toBe(seed.leads.length);
    expect((await payload.find({ collection: "properties", ...as(realtor) })).totalDocs).toBe(seed.properties.length);
    expect((await payload.find({ collection: "users", ...as(realtor) })).totalDocs).toBe(1);
    await expect(payload.findGlobal({ slug: "settings", ...as(realtor) })).rejects.toThrow();
    await expect(payload.find({ collection: "customers", ...as(realtor) })).rejects.toThrow();
    expect((await payload.findGlobal({ slug: "settings", ...as(admin) })).properties_source).toBeDefined();
  });

  it("never lets a customer into the admin panel", async () => {
    const access = payload.collections.customers.config.access.admin!;
    const req = { user: customer, payload } as unknown as Parameters<typeof access>[0]["req"];
    expect(await access({ req })).toBe(false);
    expect(payload.config.admin.user).toBe("users");
    const { canAccessAdmin } = await import("payload");
    await expect(canAccessAdmin({ req })).rejects.toThrow();
  });

  it("lets a customer read and change only their own account and saved properties", async () => {
    const own = await payload.find({ collection: "favorites", ...as(customer) });
    expect(own.totalDocs).toBe(seed.favorites.length);
    expect((await payload.find({ collection: "favorites", ...as(otherCustomer) })).totalDocs).toBe(0);
    await expect(payload.findByID({ collection: "favorites", id: own.docs[0].id, ...as(otherCustomer) })).rejects.toThrow();
    await expect(payload.delete({ collection: "favorites", id: own.docs[0].id, ...as(otherCustomer) })).rejects.toThrow();
    for (const user of [null, realtor, admin]) await expect(payload.find({ collection: "favorites", ...as(user) })).rejects.toThrow();

    const accounts = await payload.find({ collection: "customers", ...as(customer) });
    expect(accounts.docs.map((doc) => doc.id)).toEqual([customer.id]);
    await expect(
      payload.update({ collection: "customers", id: otherCustomer.id, data: { name: "x" }, ...as(customer) }),
    ).rejects.toThrow();

    // Whatever the request says, the row is saved for the signed-in customer, and only once.
    const data = { customer: String(customer.id), property: published[0].id };
    const saved = await payload.create({ collection: "favorites", data, ...as(otherCustomer) });
    expect(saved.customer).toBe(otherCustomer.id);
    await expect(payload.create({ collection: "favorites", data, ...as(otherCustomer) })).rejects.toThrow();
  });

  it("stops at 100 saved properties", async () => {
    const owner = await payload.create({
      collection: "customers",
      data: { email: "full@example.com", password: "test-password", session_version: 0 },
      draft: false,
    });
    const save = async (index: number) => {
      const property = await payload.create({
        collection: "properties",
        data: { title: `t${index}`, slug: `limit-${index}`, deal: "sell", property_type: "flat", source: "admin", status: "hidden", is_newbuilding: false, is_exclusive: false },
        depth: 0,
      });
      return payload.create({ collection: "favorites", data: { customer: owner.id, property: property.id } });
    };
    for (let index = 0; index < 100; index += 1) await save(index);
    await expect(save(100)).rejects.toThrow("100");
  }, 60_000);

  it("links a photo to the property that lists it, and hides one that no property lists", async () => {
    const photo = seed.property_photos.find((row) => row.property_id === published[2].id)!;
    const owner = async () => (await payload.findByID({ collection: "property-photos", id: photo.id, depth: 0 })).property;
    expect(await owner()).toBe(published[2].id);
    await payload.update({ collection: "properties", id: published[2].id, data: { photos: [] } });
    expect(await owner()).toBeNull();
    await expect(payload.findByID({ collection: "property-photos", id: photo.id, ...as(null) })).rejects.toThrow();
  });

  it("removes what belongs to a deleted property and follows the sold-page dates", async () => {
    const target = published[1];
    const hiddenNow = await payload.update({ collection: "properties", id: target.id, data: { status: "hidden" } });
    expect(hiddenNow.hidden_at).toBeTruthy();
    expect((await payload.update({ collection: "properties", id: target.id, data: { status: "published" } })).hidden_at).toBeNull();
    await payload.delete({ collection: "properties", id: seed.favorites[0].property_id });
    for (const collection of ["favorites", "property-photos"] as const) {
      const rest = await payload.count({ collection, where: { property: { equals: seed.favorites[0].property_id } } });
      expect(rest.totalDocs).toBe(0);
    }
  });
});
