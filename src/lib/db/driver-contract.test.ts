import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDemoSeed } from "@/lib/demo/seed";
import type { AgentsDriver, PagesDriver, PostsDriver, PropertiesDriver, SettingsDriver } from "./driver-types";
import { openContractDatabase, PAYLOAD_SUITE } from "./payload-test-database";
import { BLOG_PAGE_SIZE, BLOG_RELATED_MAX } from "@/constants/blog";
import { buildPriceHistogram } from "./property-histogram";
import { PAGE_SIZE, propertyFiltersSchema } from "./property-query";
import type { PropertyFiltersInput } from "./property-query";
import type { PropertyRow } from "./rows";

/**
 * Contract tests for the public reads: throwaway SQLite, or Postgres in CI.
 * The oracle is the demo seed itself, filtered here with plain predicates.
 */

type Drivers = {
  properties: PropertiesDriver;
  pages: PagesDriver;
  agents: AgentsDriver;
  settings: SettingsDriver;
  posts: PostsDriver;
};

const filters = (input: PropertyFiltersInput = {}) => propertyFiltersSchema.parse(input);

const seedRows = buildDemoSeed(Date.now()).properties;
const published = seedRows.filter((row) => row.status === "published");
const slugsOf = (rows: { slug: string }[]) => rows.map((row) => row.slug).sort();

const allPages = async (driver: PropertiesDriver, input: PropertyFiltersInput) => {
  const first = await driver.fetchPublishedProperties(filters(input));
  const items = [...first.items];
  for (let page = 2; page <= first.pageCount; page++) {
    items.push(...(await driver.fetchPublishedProperties(filters({ ...input, page }))).items);
  }
  return { total: first.total, items };
};

const nullsLast = (values: (number | null)[], ascending: boolean) => {
  const firstNull = values.indexOf(null);
  const present = firstNull === -1 ? values : values.slice(0, firstNull);
  const rest = firstNull === -1 ? [] : values.slice(firstNull);
  expect(rest.every((v) => v === null)).toBe(true);
  for (let i = 1; i < present.length; i++) {
    const prev = present[i - 1] as number;
    const next = present[i] as number;
    expect(ascending ? prev <= next : prev >= next).toBe(true);
  }
};

const runContract = (name: string, getDrivers: () => Drivers | Promise<Drivers>, skip: boolean) => {
  describe.skipIf(skip)(`public data driver contract: ${name}`, () => {
    let d: Drivers;
    beforeAll(async () => {
      d = await getDrivers();
    }, 180_000);

    describe("published only", () => {
      it("lists exactly the published properties and never exposes private columns", async () => {
        const { total, items } = await allPages(d.properties, {});
        expect(total).toBe(published.length);
        expect(slugsOf(items)).toEqual(slugsOf(published));
        for (const item of items) {
          expect(item.status).toBe("published");
          expect(item).not.toHaveProperty("raw");
          expect(item).not.toHaveProperty("house");
          expect(item).not.toHaveProperty("agent_id");
        }
      });

      it("returns a published property by slug, with photos ordered by position", async () => {
        const slug = "pentkhaus-z-terasoiu-holosiiv-7d02ef";
        const found = await d.properties.fetchPropertyBySlug(slug);
        expect(found?.kind).toBe("published");
        const positions = found?.property.property_photos.map((p) => p.position) ?? [];
        expect(positions.length).toBeGreaterThan(1);
        expect(positions).toEqual([...positions].sort((a, b) => a - b));
      });

      it("never returns a draft, and an unknown slug is null", async () => {
        expect(await d.properties.fetchPropertyBySlug("2-kimnatna-kvartyra-kyiv-d7a001")).toBeNull();
        expect(await d.properties.fetchPropertyBySlug("no-such-property")).toBeNull();
      });

      it("shows a recently hidden property as sold, outside the list", async () => {
        const found = await d.properties.fetchPropertyBySlug("ofis-na-oboloni-biznes-tsentr-2c49e5");
        expect(found?.kind).toBe("sold");
        const { items } = await allPages(d.properties, {});
        expect(items.map((i) => i.slug)).not.toContain("ofis-na-oboloni-biznes-tsentr-2c49e5");
      });

      it("favourites: published and sold in the given order, unknown ids absent", async () => {
        const byId = (slug: string) => seedRows.find((row) => row.slug === slug)?.id ?? "";
        const ids = [
          byId("ofis-na-oboloni-biznes-tsentr-2c49e5"),
          "00000000-0000-4000-8000-00000000ffff",
          byId("pentkhaus-z-terasoiu-holosiiv-7d02ef"),
          byId("2-kimnatna-kvartyra-kyiv-d7a001"),
        ];
        const result = await d.properties.fetchPropertiesByIds(ids);
        expect(result.map((r) => [r.kind, r.property.slug])).toEqual([
          ["sold", "ofis-na-oboloni-biznes-tsentr-2c49e5"],
          ["published", "pentkhaus-z-terasoiu-holosiiv-7d02ef"],
        ]);
      });

      it("places: distinct, published only", async () => {
        const places = await d.properties.fetchPublishedPlaces();
        for (const column of ["district", "microdistrict", "metro"] as const) {
          const expected = [...new Set(published.map((r) => r[column]?.trim()).filter((x): x is string => Boolean(x)))];
          expect(expected.length).toBeGreaterThan(0);
          expect([...places[column]].sort()).toEqual([...expected].sort());
        }
      });

      it("sitemap: slugs of the published properties only", async () => {
        const rows = await d.properties.fetchSitemapProperties();
        expect(slugsOf(rows)).toEqual(slugsOf(published));
      });
    });

    describe("filters", () => {
      const cases: { name: string; input: PropertyFiltersInput; predicate: (row: PropertyRow) => boolean }[] = [
        { name: "deal", input: { deal: "rent_long" }, predicate: (r) => r.deal === "rent_long" },
        { name: "property type", input: { property_type: "house" }, predicate: (r) => r.property_type === "house" },
        {
          name: "prop kind (several)",
          input: { prop_kind: ["studio", "single"] },
          predicate: (r) => r.prop_kind === "studio" || r.prop_kind === "single",
        },
        {
          name: "rooms exact",
          input: { rooms: ["2", "3"] },
          predicate: (r) => r.room_count === 2 || r.room_count === 3,
        },
        { name: "rooms 5+", input: { rooms: ["5+"] }, predicate: (r) => r.room_count !== null && r.room_count >= 5 },
        {
          name: "rooms exact and 5+",
          input: { rooms: ["1", "5+"] },
          predicate: (r) => r.room_count === 1 || (r.room_count !== null && r.room_count >= 5),
        },
        {
          name: "price range in USD",
          input: { price_usd_from: 50_000, price_usd_to: 150_000 },
          predicate: (r) => r.price_usd !== null && r.price_usd >= 50_000 && r.price_usd <= 150_000,
        },
        {
          name: "price lower bound only",
          input: { price_usd_from: 300_000 },
          predicate: (r) => r.price_usd !== null && r.price_usd >= 300_000,
        },
        {
          name: "area range",
          input: { area_from: 50, area_to: 120 },
          predicate: (r) => r.area_total !== null && r.area_total >= 50 && r.area_total <= 120,
        },
        {
          name: "district (several)",
          input: { district: ["Подільський", "Печерський"] },
          predicate: (r) => r.district === "Подільський" || r.district === "Печерський",
        },
        {
          name: "places of different kinds add up",
          input: { district: ["Печерський"], microdistrict: ["Поділ"], metro: ["Мінська", "Позняки"] },
          predicate: (r) =>
            r.district === "Печерський" || r.microdistrict === "Поділ" || r.metro === "Мінська" || r.metro === "Позняки",
        },
        { name: "єОселя", input: { amenities: ["eoselya"] }, predicate: (r) => r.is_eoselya },
        { name: "shelter", input: { amenities: ["shelter"] }, predicate: (r) => r.has_shelter },
        { name: "backup power", input: { amenities: ["backup_power"] }, predicate: (r) => r.has_backup_power },
        {
          name: "all signs and a place together",
          input: { amenities: ["eoselya", "shelter", "backup_power"], microdistrict: ["Позняки", "Печерськ"] },
          predicate: (r) =>
            r.is_eoselya &&
            r.has_shelter &&
            r.has_backup_power &&
            (r.microdistrict === "Позняки" || r.microdistrict === "Печерськ"),
        },
        {
          name: "combined",
          input: { deal: "sell", property_type: "flat", rooms: ["2"], price_usd_to: 100_000 },
          predicate: (r) =>
            r.deal === "sell" &&
            r.property_type === "flat" &&
            r.room_count === 2 &&
            r.price_usd !== null &&
            r.price_usd <= 100_000,
        },
      ];

      it.each(cases)("$name", async ({ input, predicate }) => {
        const expected = published.filter(predicate);
        expect(expected.length).toBeGreaterThan(0);
        const { total, items } = await allPages(d.properties, input);
        expect(total).toBe(expected.length);
        expect(slugsOf(items)).toEqual(slugsOf(expected));
      });

      it("returns nothing for filters that match nothing", async () => {
        const page = await d.properties.fetchPublishedProperties(filters({ deal: "sell", price_usd_to: 1 }));
        expect(page).toMatchObject({ items: [], total: 0, pageCount: 1 });
      });
    });

    describe("sort", () => {
      it("price ascending / descending, unknown prices last", async () => {
        const asc = await allPages(d.properties, { sort: "price_asc" });
        nullsLast(asc.items.map((i) => i.price_usd), true);
        const desc = await allPages(d.properties, { sort: "price_desc" });
        nullsLast(desc.items.map((i) => i.price_usd), false);
        expect(asc.items.some((i) => i.price_usd === null)).toBe(true);
      });

      it("area ascending / descending, unknown areas last", async () => {
        const asc = await allPages(d.properties, { sort: "area_asc" });
        nullsLast(asc.items.map((i) => i.area_total), true);
        const desc = await allPages(d.properties, { sort: "area_desc" });
        nullsLast(desc.items.map((i) => i.area_total), false);
        expect(asc.items.some((i) => i.area_total === null)).toBe(true);
      });

      it("newest first by published_at", async () => {
        const { items } = await allPages(d.properties, { sort: "newest" });
        nullsLast(items.map((i) => (i.published_at === null ? null : Date.parse(i.published_at))), false);
      });

      it("is a stable total order: no duplicates across pages", async () => {
        const { items } = await allPages(d.properties, { sort: "area_asc" });
        expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      });
    });

    describe("pagination", () => {
      it("pages of PAGE_SIZE that add up to the total", async () => {
        const first = await d.properties.fetchPublishedProperties(filters());
        expect(first.items).toHaveLength(PAGE_SIZE);
        expect(first.pageCount).toBe(Math.ceil(published.length / PAGE_SIZE));
        const last = await d.properties.fetchPublishedProperties(filters({ page: first.pageCount }));
        expect(last.items).toHaveLength(published.length - PAGE_SIZE * (first.pageCount - 1));
        expect(last.page).toBe(first.pageCount);
      });

      it("a page past the end is empty but keeps the real total", async () => {
        const beyond = await d.properties.fetchPublishedProperties(filters({ page: 99 }));
        expect(beyond.items).toEqual([]);
        expect(beyond.total).toBe(published.length);
        expect(beyond.page).toBe(99);
      });
    });

    describe("price histogram", () => {
      const prices = (input: PropertyFiltersInput) => d.properties.fetchPublishedPrices(filters(input));
      const expectedPrices = (predicate: (row: PropertyRow) => boolean) =>
        published.filter(predicate).flatMap((r) => (r.price_usd === null ? [] : [r.price_usd])).sort((a, b) => a - b);

      it.each(["sell", "rent_long", "rent_day"] as const)("%s: the price list of the deal, published rows only", async (deal) => {
        const list = (await prices({ deal })).sort((a, b) => a - b);
        expect(list.length).toBeGreaterThan(0);
        expect(list).toEqual(expectedPrices((r) => r.deal === deal));
        const h = buildPriceHistogram(list);
        expect(h.bins.reduce((n, b) => n + b.count, 0)).toBe(h.total);
        expect(h.total).toBe(list.length);
      });

      it("follows the other filters, and an empty context has no prices", async () => {
        const list = (await prices({ deal: "sell", property_type: "flat", rooms: ["2"] })).sort((a, b) => a - b);
        expect(list).toEqual(expectedPrices((r) => r.deal === "sell" && r.property_type === "flat" && r.room_count === 2));
        expect(await prices({ deal: "sell", price_usd_to: 1 })).toEqual([]);
        expect(buildPriceHistogram([])).toMatchObject({ bins: [], total: 0 });
      });

      it("bars inside a range aligned to bin edges add up to the catalog's count for that range", async () => {
        const base = { deal: "sell", property_type: "flat" } as const;
        const h = buildPriceHistogram(await prices(base));
        expect(h.bins.length).toBeGreaterThan(2);
        const lo = h.bins[1]!;
        const hi = h.bins[Math.min(4, h.bins.length - 2)]!;
        const inRange = h.bins.filter((b) => b.from_usd >= lo.from_usd && b.to_usd !== null && b.to_usd <= hi.to_usd!);
        const page = await d.properties.fetchPublishedProperties(
          filters({ ...base, price_usd_from: lo.from_usd, price_usd_to: hi.to_usd! - 1 }),
        );
        expect(inRange.reduce((n, b) => n + b.count, 0)).toBe(page.total);
        // The whole chart equals the unfiltered catalog count for the context (rows without a price aside).
        const all = await d.properties.fetchPublishedProperties(filters(base));
        expect(h.total).toBe(all.total - published.filter((r) => r.deal === "sell" && r.property_type === "flat" && r.price_usd === null).length);
      });
    });

    describe("budget currency", () => {
      it("price_usd is the amount in USD, or the amount divided by the rate", async () => {
        const { items } = await allPages(d.properties, {});
        const rates = await d.settings.fetchExchangeRates();
        for (const item of items) {
          if (item.price_amount === null || item.currency === null) {
            expect(item.price_usd).toBeNull();
          } else if (item.currency === "USD") {
            expect(item.price_usd).toBe(item.price_amount);
          } else {
            expect(item.price_usd).toBe(Math.round(item.price_amount / rates[item.currency]));
          }
        }
      });

      it("a USD budget finds listings priced in UAH and EUR", async () => {
        // 2 650 000 UAH ≈ 63 855 USD; 265 000 EUR ≈ 288 043 USD (rates 41.5 / 0.92).
        const uah = await d.properties.fetchPublishedProperties(filters({ price_usd_from: 63_800, price_usd_to: 63_900 }));
        expect(uah.items.map((i) => i.currency)).toEqual(["UAH"]);
        const eur = await d.properties.fetchPublishedProperties(filters({ price_usd_from: 288_000, price_usd_to: 288_100 }));
        expect(eur.items.map((i) => i.currency)).toEqual(["EUR"]);
      });

      it("rates: UAH and EUR per 1 USD", async () => {
        expect(await d.settings.fetchExchangeRates()).toEqual({ UAH: 41.5, EUR: 0.92 });
      });
    });

    describe("similar", () => {
      it("same deal and type, within +-30% price, excluding the target, at most 4", async () => {
        const target = published.find((r) => r.slug === "2-kimnatna-kvartyra-na-oboloni-3f9a1c");
        if (!target) throw new Error("seed changed: target property missing");
        const result = await d.properties.fetchSimilarProperties({
          id: target.id,
          deal: target.deal,
          property_type: target.property_type,
          price_usd: target.price_usd,
        });
        expect(result.length).toBeGreaterThan(0);
        expect(result.length).toBeLessThanOrEqual(4);
        for (const item of result) {
          expect(item.id).not.toBe(target.id);
          expect(item.deal).toBe(target.deal);
          expect(item.property_type).toBe(target.property_type);
          expect(item.price_usd).not.toBeNull();
          expect(item.price_usd as number).toBeGreaterThanOrEqual(Math.floor((target.price_usd as number) * 0.7));
          expect(item.price_usd as number).toBeLessThanOrEqual(Math.ceil((target.price_usd as number) * 1.3));
        }
      });
    });

    describe("exclusive collection", () => {
      it("seed: flagged properties first, published only, topped up with the most expensive sale ones", async () => {
        const result = await d.properties.fetchExclusiveProperties(6);
        const flagged = published.filter((r) => r.is_exclusive);
        expect(flagged.length).toBeGreaterThanOrEqual(4);
        expect(result).toHaveLength(6);
        expect(result.every((p) => p.status === "published")).toBe(true);
        const head = result.slice(0, Math.min(flagged.length, 6));
        expect(head.every((p) => p.is_exclusive)).toBe(true);
        expect(new Set(result.map((p) => p.id)).size).toBe(result.length);
        for (const item of result) expect(item).not.toHaveProperty("raw");
      });

      it("respects the limit", async () => {
        expect(await d.properties.fetchExclusiveProperties(2)).toHaveLength(2);
      });
    });

    describe("blog", () => {
      const seedPosts = buildDemoSeed(Date.now()).posts;
      const publishedPosts = seedPosts.filter((post) => post.status === "published");
      const draft = seedPosts.find((post) => post.status === "draft");
      const newestFirst = [...publishedPosts].sort((a, b) => Date.parse(b.published_at ?? "") - Date.parse(a.published_at ?? ""));

      it("lists published posts only, newest first, 6 per page, without the body", async () => {
        const first = await d.posts.fetchPublishedPosts({ page: 1 });
        expect(first.total).toBe(publishedPosts.length);
        expect(first.pageCount).toBe(Math.ceil(publishedPosts.length / BLOG_PAGE_SIZE));
        expect(first.posts).toHaveLength(BLOG_PAGE_SIZE);
        const second = await d.posts.fetchPublishedPosts({ page: 2 });
        const slugs = [...first.posts, ...second.posts].map((post) => post.slug);
        expect(slugs).toEqual(newestFirst.map((post) => post.slug));
        expect(slugs).not.toContain(draft?.slug);
        for (const post of first.posts) {
          expect(post).not.toHaveProperty("body");
          expect(post).not.toHaveProperty("status");
          expect(post).not.toHaveProperty("author_agent_id");
        }
      });

      it("filters by category and returns an empty page past the end with the real total", async () => {
        const market = await d.posts.fetchPublishedPosts({ category: "market", page: 1 });
        const expected = publishedPosts.filter((post) => post.category === "market");
        expect(expected.length).toBeGreaterThan(0);
        expect(market.posts.map((post) => post.slug).sort()).toEqual(expected.map((post) => post.slug).sort());
        const past = await d.posts.fetchPublishedPosts({ page: 9 });
        expect(past).toMatchObject({ posts: [], total: publishedPosts.length });
      });

      it("hides a draft by slug and returns a published post with its author and related properties", async () => {
        expect(draft).toBeDefined();
        expect(await d.posts.fetchPostBySlug(draft?.slug ?? "")).toBeNull();
        expect(await d.posts.fetchPostBySlug("no-such-post")).toBeNull();

        const slug = "yaki-dokumenty-pereviryty-pered-kupivleiu-kvartyry";
        const post = await d.posts.fetchPostBySlug(slug);
        expect(post?.body).toContain("##");
        expect(post).not.toHaveProperty("status");
        expect(post).not.toHaveProperty("author_agent_id");
        expect(post?.author?.name).toBe("Олена Коваленко");
        expect(post?.related.length).toBeGreaterThan(0);
        expect(post?.related.length).toBeLessThanOrEqual(BLOG_RELATED_MAX);
        for (const property of post?.related ?? []) {
          expect(property.status).toBe("published");
          expect(property).not.toHaveProperty("raw");
          expect(property).toHaveProperty("property_photos");
        }
      });

      it("a post without an agent has no author; one without a cover has no cover key", async () => {
        const noAgent = seedPosts.find((post) => post.status === "published" && post.author_agent_id === null);
        const noCover = seedPosts.find((post) => post.status === "published" && post.cover_key === null);
        expect((await d.posts.fetchPostBySlug(noAgent?.slug ?? ""))?.author).toBeNull();
        expect((await d.posts.fetchPostBySlug(noCover?.slug ?? ""))?.cover_key).toBeNull();
      });

      it("returns the latest published posts and the indexable ones for the sitemap", async () => {
        const latest = await d.posts.fetchLatestPosts(3);
        expect(latest.map((post) => post.slug)).toEqual(newestFirst.slice(0, 3).map((post) => post.slug));
        expect(await d.posts.fetchLatestPosts(0)).toEqual([]);
        const sitemap = await d.posts.fetchSitemapPosts();
        expect(sitemap.map((post) => post.slug).sort()).toEqual(
          publishedPosts.filter((post) => !post.noindex).map((post) => post.slug).sort(),
        );
        expect(sitemap.map((post) => post.slug)).not.toContain(draft?.slug);
      });
    });

    describe("agents, pages, settings", () => {
      it("lists active agents only", async () => {
        const names = (await d.agents.fetchActiveAgents()).map((a) => a.name);
        expect(names).toHaveLength(4);
        expect(names).not.toContain("Ірина Савченко");
      });

      it("hides an inactive agent from the property card", async () => {
        const found = await d.properties.fetchPropertyBySlug("3-kimnatna-kvartyra-bohdana-khmelnytskoho-e4a9b6");
        expect(found?.property.agent).toBeNull();
      });

      it("returns a page by slug, null for an unknown one", async () => {
        expect((await d.pages.fetchPage("about"))?.title).toBe("Про агентство");
        expect(await d.pages.fetchPage("no-such-page")).toBeNull();
      });

      it("returns the settings row with typed rates", async () => {
        const settings = await d.settings.fetchSettings();
        expect(settings.exchange_rates).toEqual({ UAH: 41.5, EUR: 0.92 });
      });
    });
  });
};

// One database for the whole file: the contract run opens it, the cases below change it and put it back.
let database: Awaited<ReturnType<typeof openContractDatabase>> | undefined;
afterAll(async () => {
  await database?.close();
}, 30_000);

const openDrivers = async (): Promise<Drivers> => {
  database = await openContractDatabase();
  return {
    properties: (await import("./payload/properties")).payloadPropertiesDriver,
    pages: (await import("./payload/pages")).payloadPagesDriver,
    agents: (await import("./payload/agents")).payloadAgentsDriver,
    settings: (await import("./payload/settings")).payloadSettingsDriver,
    posts: (await import("./payload/posts")).payloadPostsDriver,
  };
};

runContract(PAYLOAD_SUITE, openDrivers, false);

describe(`sold window and hand-picked lists: ${PAYLOAD_SUITE}`, () => {
  const drivers = async () => ({
    properties: (await import("./payload/properties")).payloadPropertiesDriver,
    posts: (await import("./payload/posts")).payloadPostsDriver,
  });
  const cms = () => {
    if (!database) throw new Error("the contract database is not open");
    return database.payload;
  };

  it("a property hidden longer ago than the sold window is gone, and the window is read from the clock", async () => {
    const { properties } = await drivers();
    expect(await properties.fetchPropertyBySlug("dilianka-25-sotok-dlia-komertsiinoi-zabudovy-6a03c1")).toBeNull();
    const slug = "ofis-na-oboloni-biznes-tsentr-2c49e5";
    expect((await properties.fetchPropertyBySlug(slug))?.kind).toBe("sold");
    const real = Date.now;
    Date.now = () => real() + 8 * 24 * 60 * 60 * 1000;
    try {
      expect(await properties.fetchPropertyBySlug(slug)).toBeNull();
    } finally {
      Date.now = real;
    }
  });

  it("exclusive collection: with nothing flagged, the most expensive sale properties", async () => {
    const { properties } = await drivers();
    const flagged = published.filter((row) => row.is_exclusive).map((row) => row.id);
    const setFlag = async (is_exclusive: boolean) => {
      for (const id of flagged) await cms().update({ collection: "properties", id, data: { is_exclusive }, depth: 0 });
    };
    await setFlag(false);
    try {
      const expected = published
        .filter((row) => row.deal === "sell" && row.price_usd !== null)
        .sort((a, b) => (b.price_usd as number) - (a.price_usd as number) || (a.id < b.id ? -1 : 1))
        .slice(0, 6)
        .map((row) => row.id);
      expect((await properties.fetchExclusiveProperties(6)).map((row) => row.id)).toEqual(expected);
    } finally {
      await setFlag(true);
    }
  });

  it("a hidden property linked to a post is not returned as related", async () => {
    const { posts } = await drivers();
    const [first] = (await posts.fetchPublishedPosts({ page: 1 })).posts.filter(
      (post) => post.slug === "yaki-dokumenty-pereviryty-pered-kupivleiu-kvartyry",
    );
    const slug = first?.slug ?? "yaki-dokumenty-pereviryty-pered-kupivleiu-kvartyry";
    const before = (await posts.fetchPostBySlug(slug))?.related.map((row) => row.id) ?? [];
    const [target] = before;
    expect(target).toBeDefined();
    await cms().update({ collection: "properties", id: target, data: { status: "hidden" }, depth: 0 });
    try {
      expect((await posts.fetchPostBySlug(slug))?.related.map((row) => row.id)).toEqual(before.slice(1));
    } finally {
      await cms().update({ collection: "properties", id: target, data: { status: "published" }, depth: 0 });
    }
  });
});
