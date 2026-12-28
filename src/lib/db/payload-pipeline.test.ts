import { existsSync } from "node:fs";
import path from "node:path";
import type { Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { FIXTURE_DEFS, FIXTURE_USERS } from "@/lib/plektan/fixtures/data";
import { openContractDatabase, PAYLOAD_SUITE } from "./payload-test-database";

/**
 * The lead pipeline and the Plektan sync end to end on the `payload` driver (spec 022 slice 4), service fixtures
 * only. Own rows are removed and changed ones restored, because on Postgres the database is shared.
 */

// `after()` only works inside a request: run the callbacks by hand, after the submit returned.
const scheduled = vi.hoisted(() => [] as (() => Promise<void> | void)[]);
vi.mock("next/server", () => ({ after: (callback: () => Promise<void> | void) => scheduled.push(callback) }));
// No Next runtime here: the cache wrapper just calls through.
vi.mock("next/cache", () => ({ unstable_cache: <A extends unknown[], R>(fn: (...args: A) => R) => fn, revalidateTag: vi.fn() }));

const runScheduled = async () => {
  while (scheduled.length > 0) await scheduled.shift()?.();
};

const ENV_EMPTY = [
  "PLEKTAN_API_KEY",
  "PLEKTAN_LEADS_FIXTURE",
  "TELEGRAM_FIXTURE",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_MANAGER_CHAT_ID",
  "TURNSTILE_SECRET_KEY",
  "GEOCODER_CONTACT_EMAIL",
  "NEXT_PUBLIC_R2_PUBLIC_URL",
];

const fixtureAdids = [...new Set(Object.values(FIXTURE_DEFS).flatMap((defs) => defs.map((def) => def.adid)))];

let cms: Payload;
let close: (() => Promise<void>) | undefined;
let mediaDir = "";
const leadNames: string[] = [];

beforeAll(async () => {
  const opened = await openContractDatabase();
  cms = opened.payload;
  close = opened.close;
  for (const name of ENV_EMPTY) vi.stubEnv(name, "");
  mediaDir = path.resolve(process.env.PAYLOAD_DATA_DIR ?? ".data", "media", "property-photos");
}, 180_000);

afterAll(async () => {
  if (leadNames.length > 0) await cms.delete({ collection: "leads", where: { name: { in: leadNames } } });
  await close?.();
}, 60_000);

describe(`lead pipeline: ${PAYLOAD_SUITE}`, () => {
  const leadByName = async (name: string) =>
    (await cms.find({ collection: "leads", where: { name: { equals: name } }, depth: 0 })).docs[0];

  it("stores the lead first, records both failures and delivers it on the cron retry", async () => {
    const { processLeadSubmission } = await import("@/features/leads/submit-lead");
    const { retryLeads } = await import("@/features/leads/retry-leads");
    vi.stubEnv("PLEKTAN_LEADS_FIXTURE", "fail");
    vi.stubEnv("TELEGRAM_FIXTURE", "fail");
    const name = `Тест ${crypto.randomUUID().slice(0, 8)}`;
    leadNames.push(name);

    const result = await processLeadSubmission({
      kind: "general",
      client_request_id: crypto.randomUUID(),
      name,
      phone: "+380 00 000 00 09",
      consent: "on",
      deal: "buy",
    });
    expect(result).toEqual({ status: "ok" });
    // Stored before anything was sent: delivery has not run yet.
    expect(await leadByName(name)).toMatchObject({ plektan_status: "pending", telegram_status: "pending" });

    await runScheduled();
    const failed = await leadByName(name);
    // Both channels saved at once: neither write undid the other.
    expect(failed).toMatchObject({ plektan_status: "failed", plektan_attempts: 1, telegram_status: "failed", telegram_attempts: 1 });
    expect(failed?.plektan_next_attempt_at).toBeTruthy();
    expect(failed?.plektan_error).toBeTruthy();

    vi.stubEnv("PLEKTAN_LEADS_FIXTURE", "ok");
    vi.stubEnv("TELEGRAM_FIXTURE", "ok");
    const past = new Date(Date.now() - 1000).toISOString();
    await cms.update({
      collection: "leads",
      id: failed?.id ?? "",
      data: { plektan_next_attempt_at: past, telegram_next_attempt_at: past },
    });
    await retryLeads();
    const sent = await leadByName(name);
    expect(sent).toMatchObject({ plektan_status: "sent", plektan_attempts: 2, telegram_status: "sent", telegram_attempts: 2 });
    expect(sent?.plektan_item_id).toBeTruthy();
  }, 60_000);

  it("saves the assistant's lead card and links the conversation", async () => {
    const { processAssistantLead } = await import("@/features/assistant/submit-assistant-lead");
    const { payloadAssistantDriver: driver } = await import("./payload/assistant");
    vi.stubEnv("PLEKTAN_LEADS_FIXTURE", "ok");
    vi.stubEnv("TELEGRAM_FIXTURE", "ok");
    const name = `Тест ${crypto.randomUUID().slice(0, 8)}`;
    leadNames.push(name);
    const conversation = await driver.createConversation({ pageUrl: "/", turnstileOk: true });
    const proposalId = crypto.randomUUID();
    await driver.setConversationProposal(conversation.id, { proposal_id: proposalId, summary: "Шукає квартиру", wishes: {}, created_at: new Date().toISOString() });

    const input = {
      conversation_id: conversation.id,
      proposal_id: proposalId,
      client_request_id: crypto.randomUUID(),
      name,
      phone: "+380 00 000 00 09",
      consent: true,
      honeypot: "",
    };
    expect(await processAssistantLead(input)).toEqual({ status: "ok" });
    await runScheduled();

    const lead = await leadByName(name);
    expect(lead).toMatchObject({ kind: "ai", plektan_status: "sent", telegram_status: "sent" });
    expect(await driver.findLeadConversationId(lead?.id ?? "")).toBe(conversation.id);
    await cms.delete({ collection: "ai-conversations", where: { id: { equals: conversation.id } } });
  }, 60_000);
});

describe(`assistant usage counters: ${PAYLOAD_SUITE}`, () => {
  it("adds up parallel turns", async () => {
    const { payloadAssistantDriver: driver } = await import("./payload/assistant");
    const month = "2002-05-01";
    const usage = { inputTokens: 10, outputTokens: 2, costUsd: 0.25 };
    await cms.delete({ collection: "ai-usage", where: { month: { equals: month } } });
    const conversation = await driver.createConversation({});

    // The first ones also race to create the month's row.
    await Promise.all(
      Array.from({ length: 12 }, () =>
        Promise.all([driver.addMonthlyUsage(month, usage), driver.addConversationUsage(conversation.id, usage)]),
      ),
    );

    const { docs } = await cms.find({ collection: "ai-usage", where: { month: { equals: month } } });
    expect(docs[0]).toMatchObject({ input_tokens: 120, output_tokens: 24 });
    expect(docs[0]?.cost_usd).toBeCloseTo(3, 6);
    expect(await driver.fetchConversation(conversation.id)).toMatchObject({ input_tokens: 120, output_tokens: 24 });
    await cms.delete({ collection: "ai-usage", where: { month: { equals: month } } });
    await cms.delete({ collection: "ai-conversations", where: { id: { equals: conversation.id } } });
  }, 60_000);
});

describe(`Plektan sync: ${PAYLOAD_SUITE}`, () => {
  let source: "plektan" | "admin";
  let demoRows: string[] = [];

  const removeFixtureRows = async () => {
    await cms.delete({
      collection: "properties",
      where: { and: [{ source: { equals: "plektan" } }, { external_id: { in: fixtureAdids } }] },
    });
    await cms.delete({
      collection: "agents",
      where: { and: [{ source: { equals: "plektan" } }, { external_id: { in: FIXTURE_USERS.map((user) => user.user_id) } }] },
    });
  };

  const setSource = (value: "plektan" | "admin") =>
    cms.updateGlobal({ slug: "settings", data: { properties_source: value, sync_cursor: null } });

  const sync = async (set: "base" | "next") => {
    const { runSync } = await import("@/lib/sync/run-sync");
    vi.stubEnv("PLEKTAN_FIXTURE_SET", set);
    const result = await runSync({ mode: "full", log: () => undefined });
    if (result.status !== "done") throw new Error(`skipped: ${result.reason}`);
    return result;
  };

  const property = async (externalId: string) =>
    (
      await cms.find({
        collection: "properties",
        where: { and: [{ source: { equals: "plektan" } }, { external_id: { equals: externalId } }] },
        depth: 1,
      })
    ).docs[0];

  const filesOf = async (externalId: string): Promise<string[]> =>
    ((await property(externalId))?.photos ?? []).flatMap((photo) =>
      typeof photo === "string"
        ? []
        : [photo.filename, ...Object.values(photo.sizes ?? {}).map((size) => size.filename)].flatMap((name) => name ?? []),
    );
  const stored = (name: string) => existsSync(path.join(mediaDir, name));

  beforeAll(async () => {
    source = (await cms.findGlobal({ slug: "settings" })).properties_source;
    await removeFixtureRows();
    // The demo listings are `plektan` rows too: set them aside, or the sync's guard refuses to hide anything.
    const { docs } = await cms.find({ collection: "properties", where: { source: { equals: "plektan" } }, pagination: false, depth: 0 });
    demoRows = docs.map((doc) => doc.id);
    if (demoRows.length > 0) {
      await cms.update({ collection: "properties", where: { id: { in: demoRows } }, data: { source: "admin" } });
    }
  }, 120_000);

  afterAll(async () => {
    await removeFixtureRows();
    if (demoRows.length > 0) {
      await cms.update({ collection: "properties", where: { id: { in: demoRows } }, data: { source: "plektan" } });
    }
    await cms.updateGlobal({ slug: "settings", data: { properties_source: source, sync_cursor: null, last_sync_at: null } });
  }, 120_000);

  it("writes nothing while the properties are managed in the admin", async () => {
    await setSource("admin");
    const { runSync } = await import("@/lib/sync/run-sync");
    expect(await runSync({ mode: "full", log: () => undefined })).toMatchObject({ status: "skipped" });
    expect(await property("1001")).toBeUndefined();
  });

  it("creates, updates and hides properties, with photos in the storage", async () => {
    await setSource("plektan");
    const publishable = FIXTURE_DEFS.base.filter((def) => def.is_mls !== true).length;

    const first = await sync("base");
    expect(first.summary).toMatchObject({ added: publishable, failed: 0, hidden: 0 });
    expect(first.summary.agents.added).toBe(FIXTURE_USERS.length);
    expect(first.summary.photos.failed).toBe(0);
    expect(first.tags.length).toBeGreaterThan(0);
    const before = await property("1001");
    expect(before).toMatchObject({ status: "published", source: "plektan" });
    expect(before?.price_usd).toBeGreaterThan(0);
    expect(before?.agent).toBeTruthy();
    const photosBefore = await filesOf("1001");
    expect(before?.photos).toHaveLength(3);
    expect(photosBefore.every(stored)).toBe(true);
    expect(photosBefore.every((name) => name.endsWith(".webp"))).toBe(true);

    const second = await sync("next");
    expect(second.summary).toMatchObject({ added: 1, updated: 1, hidden: 1, failed: 0, photos: { deleted: 1 } });
    const after = await property("1001");
    expect(after?.price_amount).not.toBe(before?.price_amount);
    expect(after?.slug).toBe(before?.slug);
    expect(after?.photos).toHaveLength(2);
    const photosAfter = await filesOf("1001");
    expect(photosAfter.every(stored)).toBe(true);
    const removed = photosBefore.filter((name) => !photosAfter.includes(name));
    expect(removed.length).toBeGreaterThan(0);
    expect(removed.some(stored)).toBe(false);
    const hidden = await property("1002");
    expect(hidden?.status).toBe("hidden");
    expect(hidden?.hidden_at).toBeTruthy();
    expect((await property("1013"))?.status).toBe("published");

    const third = await sync("next");
    expect(third.summary).toMatchObject({ added: 0, updated: 0, hidden: 0 });
    expect(third.summary.photos).toEqual({ downloaded: 0, uploaded: 0, deleted: 0, failed: 0 });
    expect((await property("1001"))?.updatedAt).toBe(after?.updatedAt);
    expect((await cms.findGlobal({ slug: "settings" })).sync_cursor).toBeTruthy();
  }, 180_000);
});
