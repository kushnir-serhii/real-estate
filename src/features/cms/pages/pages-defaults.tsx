import type { ServerProps } from "payload";

import { PAGE_SLUGS } from "@/constants/pages";
import { PagesDefaultsAction } from "./pages-defaults-action";

/** `beforeListTable` of the pages list: which built-in pages don't exist in the CMS yet, and a way to create them. */
export const PagesDefaults = async ({ payload, user }: ServerProps) => {
  const { docs } = await payload.find({
    collection: "pages",
    depth: 0,
    limit: PAGE_SLUGS.length,
    select: { slug: true },
    overrideAccess: false,
    user,
  });
  const existing = new Set(docs.map((doc) => doc.slug));
  const missing = PAGE_SLUGS.filter((slug) => !existing.has(slug));
  return <PagesDefaultsAction missing={missing} />;
};
