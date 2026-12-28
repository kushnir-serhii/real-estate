import "server-only";
import type { PagesDriver } from "../driver-types";
import { getCms } from "./client";

export const payloadPagesDriver: PagesDriver = {
  fetchPage: async (slug) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "pages",
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: false,
    });
    const doc = docs[0];
    if (!doc) return null;
    return {
      slug: doc.slug,
      title: doc.title,
      body: doc.body ?? "",
      seo_title: doc.seo_title ?? null,
      seo_description: doc.seo_description ?? null,
      is_draft: doc.is_draft ?? false,
      noindex: doc.noindex,
      created_at: doc.createdAt,
      updated_at: doc.updatedAt,
    };
  },
};
