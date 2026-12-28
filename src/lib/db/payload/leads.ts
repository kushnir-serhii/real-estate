import "server-only";
import type { LeadsDriver } from "../driver-types";
import { isUuid } from "../user-favorites-values";
import { getCms } from "./client";
import { notImplementedOnPayload } from "./not-implemented";

/** The two property checks the public flows read. Saving and delivering leads comes with slice 4. */

const later = (what: string) => () => notImplementedOnPayload(`leads: ${what}`, 4);

export const payloadLeadsDriver: LeadsDriver = {
  insertLead: later("insertLead"),
  fetchLeadForDelivery: later("fetchLeadForDelivery"),
  updateLeadDelivery: later("updateLeadDelivery"),
  fetchDueLeadIds: later("fetchDueLeadIds"),
  requeueSkippedLeads: later("requeueSkippedLeads"),
  fetchLeadsToAlert: later("fetchLeadsToAlert"),
  markAlerted: later("markAlerted"),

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
