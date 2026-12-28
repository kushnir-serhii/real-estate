// Relative imports only: the Payload CLI loads this file too.
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  GlobalAfterChangeHook,
  RequestContext,
} from "payload";

import { PAGE_SLUGS } from "../../constants/pages";
import { CACHE_TAGS } from "../../lib/db/cache-tags";

/**
 * A change in the CMS expires the site's cached reads. The helpers are loaded on demand: they are server-only Next
 * code, and outside the Next server (CLI seed, tests) there is no cache to expire.
 */

/** `context` flag of writes that happen while a page renders (the demo seed), where Next forbids revalidation. */
export const SKIP_REVALIDATE = "skipRevalidate";

const run = async (context: RequestContext, task: () => Promise<void>): Promise<void> => {
  if (!process.env.NEXT_RUNTIME || context[SKIP_REVALIDATE]) return;
  try {
    await task();
  } catch (error) {
    // Never fail the write: the pages revalidate by time at the latest.
    console.warn("[cms] cache not revalidated:", error instanceof Error ? error.message : error);
  }
};

const expire = async (tags: readonly string[]): Promise<void> => {
  const { revalidateTag } = await import("next/cache");
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
};

export const expireUnlessSkipped = (context: RequestContext, tags: readonly string[]): Promise<void> =>
  run(context, () => expire(tags));

type Doc = { id: string; slug?: string | null };

/** `after` gets every version of the document involved (the old and the new slug). */
const hooks = (task: (docs: Doc[]) => Promise<void>): CollectionConfig["hooks"] => {
  const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
    await run(req.context, () => task([doc, previousDoc ?? doc]));
    return doc;
  };
  const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
    await run(req.context, () => task([doc]));
    return doc;
  };
  return { afterChange: [afterChange], afterDelete: [afterDelete] };
};

const slugsOf = (docs: Doc[]) => docs.map((doc) => doc.slug ?? null);

const propertyHooks = hooks(async (docs) => {
  const { revalidateProperty } = await import("../../lib/db/revalidate-property");
  revalidateProperty(docs[0].id, slugsOf(docs));
});

const postHooks = hooks(async (docs) => {
  const { revalidatePost } = await import("../../lib/db/revalidate-post");
  revalidatePost(docs[0].id, slugsOf(docs));
});

const pageHooks = hooks(async (docs) => {
  const { revalidatePage } = await import("../../lib/db/revalidate-page");
  for (const slug of new Set(slugsOf(docs))) {
    const known = PAGE_SLUGS.find((value) => value === slug);
    if (known) revalidatePage(known);
    else await expire([CACHE_TAGS.pages]);
  }
});

// Every property read carries the `properties` tag, so it covers single pages too.
const REVALIDATION: Record<string, CollectionConfig["hooks"]> = {
  properties: propertyHooks,
  "property-photos": hooks(() => expire([CACHE_TAGS.properties])),
  posts: postHooks,
  "post-covers": hooks(() => expire([CACHE_TAGS.posts])),
  pages: pageHooks,
  // Agents show on property cards and as post authors.
  "agent-photos": hooks(() => expire([CACHE_TAGS.agents, CACHE_TAGS.properties, CACHE_TAGS.posts])),
  agents: hooks(() => expire([CACHE_TAGS.agents, CACHE_TAGS.properties, CACHE_TAGS.posts])),
};

/** Appends the revalidation hooks to the collections the site reads. */
export const withRevalidation = (collection: CollectionConfig): CollectionConfig => {
  const added = REVALIDATION[collection.slug];
  if (!added) return collection;
  return {
    ...collection,
    hooks: {
      ...collection.hooks,
      afterChange: [...(collection.hooks?.afterChange ?? []), ...(added.afterChange ?? [])],
      afterDelete: [...(collection.hooks?.afterDelete ?? []), ...(added.afterDelete ?? [])],
    },
  };
};

export const revalidateSettings: GlobalAfterChangeHook = async ({ doc, req }) => {
  await run(req.context, () => expire([CACHE_TAGS.settings]));
  return doc;
};
