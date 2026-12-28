import "server-only";
import { unstable_cache } from "next/cache";
import { getCacheScope } from "@/lib/data-driver";
import type { PageRow } from "./rows";
import { CACHE_TAGS, pageTag } from "./cache-tags";
import type { PagesDriver } from "./driver-types";

export type Page = PageRow;

const loadDriver = async (): Promise<PagesDriver> =>
  (await import("./payload/pages")).payloadPagesDriver;

/** A static page by slug, or null. Cached under `pages` and `page:<slug>`. */
export const getPage = (slug: string): Promise<Page | null> =>
  unstable_cache(
    async (s: string) => (await loadDriver()).fetchPage(s),
    ["page-by-slug", getCacheScope(), slug],
    { tags: [CACHE_TAGS.pages, pageTag(slug)] },
  )(slug);
