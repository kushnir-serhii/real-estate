// Relative imports only: the Payload CLI loads this file too.
import type { PayloadHandler, Where } from "payload";

import { isAdminUser } from "../access";

/**
 * `GET /api/cms/globals/settings/source-summary`: how many properties each source has, for the warning before the
 * source of truth is switched (spec 008).
 */
export const sourceSummaryEndpoint: PayloadHandler = async (req) => {
  if (!isAdminUser(req.user)) return Response.json({ message: "Немає доступу" }, { status: 403 });
  const count = async (where: Where) => (await req.payload.count({ collection: "properties", where, req })).totalDocs;
  const of = async (source: "plektan" | "admin") => ({
    total: await count({ source: { equals: source } }),
    published: await count({ and: [{ source: { equals: source } }, { status: { equals: "published" } }] }),
  });
  const settings = await req.payload.findGlobal({ slug: "settings", depth: 0, req });
  return Response.json({
    mode: settings.properties_source,
    lastSyncAt: settings.last_sync_at ?? null,
    plektan: await of("plektan"),
    admin: await of("admin"),
  });
};
