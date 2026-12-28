// Relative imports only: the Payload CLI may load this file too.
import type { CollectionSlug, Payload } from "payload";

import { SKIP_REVALIDATE } from "./hooks/revalidate";
import { withInitLock } from "./init-lock";
import { seedDemoData } from "./seed";
import { getDataDir } from "./storage";

/** Everything but the staff accounts, children before their parents. */
const DEMO_COLLECTIONS: readonly CollectionSlug[] = [
  "favorites",
  "ai-messages",
  "ai-conversations",
  "ai-usage",
  "leads",
  "posts",
  "post-covers",
  "properties",
  "property-photos",
  "agents",
  "agent-photos",
  "pages",
  "customers",
];

/** «Скинути демо-дані»: empties the SQLite demo and loads the seed again. Never call it on Postgres. */
export const resetDemoDatabase = (payload: Payload): Promise<void> =>
  withInitLock(getDataDir(), async () => {
    for (const collection of DEMO_COLLECTIONS) {
      const { errors } = await payload.delete({
        collection,
        where: { id: { exists: true } },
        depth: 0,
        context: { [SKIP_REVALIDATE]: true },
      });
      if (errors.length > 0) throw new Error(`Demo reset: ${errors.length} rows of ${collection} were not deleted`);
    }
    await seedDemoData(payload, { resetSettings: true });
  });
