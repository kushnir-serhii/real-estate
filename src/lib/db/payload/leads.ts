import "server-only";
import type { Where } from "payload";
import type { Lead, Property } from "@/payload-types";
import type { LeadsDriver } from "../driver-types";
import type { LeadDeliveryUpdate, LeadForDelivery } from "../leads";
import { isUuid } from "../user-favorites-values";
import { getCms, populated } from "./client";

/** Leads are never public: every call is server code and bypasses access, as the service role did. */

type LeadColumns = Partial<Lead>;

/**
 * Writes only the given columns of the rows matching `where`, in one UPDATE. The two delivery channels are saved at
 * the same time: `payload.update` reads the whole document and writes it back, so one would undo the other.
 * Returns false when no row matched.
 */
const patchLeads = async (where: Where, data: LeadColumns): Promise<boolean> => {
  const cms = await getCms();
  const updated = await cms.db.updateOne({
    collection: "leads",
    where,
    data: { ...data, updatedAt: new Date().toISOString() },
    options: { atomic: true },
  });
  return updated !== null;
};

const findIdByRequest = async (clientRequestId: string): Promise<string | null> => {
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "leads",
    where: { client_request_id: { equals: clientRequestId } },
    select: { client_request_id: true },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  return docs[0]?.id ?? null;
};

const deliveryColumns = (update: LeadDeliveryUpdate): LeadColumns =>
  update.channel === "plektan"
    ? {
        plektan_status: update.status,
        plektan_error: update.error,
        plektan_attempts: update.attempts,
        plektan_next_attempt_at: update.nextAttemptAt,
        ...(update.itemId === undefined ? {} : { plektan_item_id: update.itemId }),
      }
    : {
        telegram_status: update.status,
        telegram_error: update.error,
        telegram_attempts: update.attempts,
        telegram_next_attempt_at: update.nextAttemptAt,
      };

const toDeliveryProperty = (property: Property | null): LeadForDelivery["property"] =>
  property && {
    slug: property.slug,
    title: property.title,
    source: property.source,
    external_id: property.external_id ?? null,
    deal: property.deal,
    property_type: property.property_type,
    prop_kind: property.prop_kind ?? null,
  };

export const payloadLeadsDriver: LeadsDriver = {
  insertLead: async (lead) => {
    const existing = await findIdByRequest(lead.client_request_id);
    if (existing !== null) return { id: existing, created: false };
    const cms = await getCms();
    const { property_id, payload, utm, ...fields } = lead;
    try {
      const doc = await cms.create({
        collection: "leads",
        data: {
          ...fields,
          property: property_id ?? null,
          payload: payload ?? null,
          utm: utm ?? null,
          plektan_status: "pending",
          plektan_attempts: 0,
          telegram_status: "pending",
          telegram_attempts: 0,
        },
        depth: 0,
        overrideAccess: true,
      });
      return { id: doc.id, created: true };
    } catch (error) {
      // The same submit got there first (`client_request_id` is unique).
      const winner = await findIdByRequest(lead.client_request_id);
      if (winner !== null) return { id: winner, created: false };
      throw error;
    }
  },

  fetchLeadForDelivery: async (id) => {
    if (!isUuid(id)) return null;
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "leads",
      where: { id: { equals: id } },
      populate: {
        properties: {
          slug: true,
          title: true,
          source: true,
          external_id: true,
          deal: true,
          property_type: true,
          prop_kind: true,
        },
      },
      limit: 1,
      depth: 1,
      overrideAccess: true,
    });
    const doc = docs[0];
    if (!doc) return null;
    return {
      id: doc.id,
      kind: doc.kind,
      name: doc.name,
      phone: doc.phone,
      email: doc.email ?? null,
      message: doc.message ?? null,
      payload: doc.payload ?? null,
      page_url: doc.page_url ?? null,
      plektan_status: doc.plektan_status,
      plektan_attempts: doc.plektan_attempts,
      telegram_status: doc.telegram_status,
      telegram_attempts: doc.telegram_attempts,
      property: toDeliveryProperty(populated<Property>(doc.property)),
    };
  },

  updateLeadDelivery: async (id, update) => {
    if (!isUuid(id)) return;
    await patchLeads({ id: { equals: id } }, deliveryColumns(update));
  },

  fetchDueLeadIds: async ({ now, staleBefore, maxAttempts, limit }) => {
    const due = (channel: "plektan" | "telegram"): Where[] => [
      {
        and: [
          { [`${channel}_status`]: { equals: "failed" } },
          { [`${channel}_attempts`]: { less_than: maxAttempts } },
          { [`${channel}_next_attempt_at`]: { less_than_equal: now.toISOString() } },
        ],
      },
      { and: [{ [`${channel}_status`]: { equals: "pending" } }, { createdAt: { less_than: staleBefore.toISOString() } }] },
    ];
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "leads",
      where: { or: [...due("plektan"), ...due("telegram")] },
      select: { createdAt: true },
      sort: ["createdAt", "id"],
      limit,
      depth: 0,
      overrideAccess: true,
    });
    return docs.map((doc) => doc.id);
  },

  requeueSkippedLeads: async ({ channel, createdAfter }) => {
    const skipped: Where = { [`${channel}_status`]: { equals: "skipped" } };
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "leads",
      where: { and: [skipped, { createdAt: { greater_than_equal: createdAfter.toISOString() } }] },
      select: { createdAt: true },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    });
    const patch: LeadColumns =
      channel === "plektan"
        ? { plektan_status: "pending", plektan_error: null, plektan_next_attempt_at: null }
        : { telegram_status: "pending", telegram_error: null, telegram_next_attempt_at: null };
    let changed = 0;
    // One row a statement, still `skipped`: a manual send in between is not overwritten.
    for (const { id } of docs) {
      if (await patchLeads({ and: [{ id: { equals: id } }, skipped] }, patch)) changed += 1;
    }
    return changed;
  },

  fetchLeadsToAlert: async ({ maxAttempts, limit }) => {
    const exhausted = (channel: "plektan" | "telegram"): Where => ({
      and: [
        { [`${channel}_status`]: { equals: "failed" } },
        { [`${channel}_attempts`]: { greater_than_equal: maxAttempts } },
        { [`${channel}_alerted_at`]: { exists: false } },
      ],
    });
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "leads",
      where: { or: [exhausted("plektan"), exhausted("telegram")] },
      sort: ["createdAt", "id"],
      limit,
      depth: 0,
      overrideAccess: true,
    });
    return docs.map((doc) => ({
      id: doc.id,
      name: doc.name,
      phone: doc.phone,
      plektan_status: doc.plektan_status,
      plektan_attempts: doc.plektan_attempts,
      plektan_alerted_at: doc.plektan_alerted_at ?? null,
      telegram_status: doc.telegram_status,
      telegram_attempts: doc.telegram_attempts,
      telegram_alerted_at: doc.telegram_alerted_at ?? null,
    }));
  },

  markAlerted: async (id, channels, at) => {
    const iso = at.toISOString();
    await patchLeads(
      { id: { equals: id } },
      {
        ...(channels.includes("plektan") ? { plektan_alerted_at: iso } : {}),
        ...(channels.includes("telegram") ? { telegram_alerted_at: iso } : {}),
      },
    );
  },

  isPropertyPublished: async (id) => {
    if (!isUuid(id)) return false;
    const cms = await getCms();
    const { totalDocs } = await cms.count({
      collection: "properties",
      where: { and: [{ id: { equals: id } }, { status: { equals: "published" } }] },
      overrideAccess: false,
    });
    return totalDocs > 0;
  },

  fetchPropertyBrief: async (id) => {
    if (!isUuid(id)) return null;
    const cms = await getCms();
    // Any property, published or not: the visitor asks for something like a sold one.
    const { docs } = await cms.find({
      collection: "properties",
      where: { id: { equals: id } },
      select: { slug: true, title: true },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    const doc = docs[0];
    return doc ? { id: doc.id, slug: doc.slug, title: doc.title } : null;
  },
};
