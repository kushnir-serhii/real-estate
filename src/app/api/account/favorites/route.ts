import { z } from "zod";

import { accountJson, guardAccountApi } from "@/lib/auth/account-api";
import { listUserFavorites, mergeUserFavorites } from "@/lib/db/user-favorites";
import { USER_FAVORITES_MAX } from "@/lib/db/user-favorites-values";
import { readJsonBody } from "@/lib/http/read-json-body";

/** 100 quoted uuids are ~4 KB. */
const MAX_BODY_BYTES = 8 * 1024;

const mergeSchema = z.object({ ids: z.array(z.uuid()).max(USER_FAVORITES_MAX) });

/**
 * The signed-in visitor's saved ids, newest first: `{ ids: string[] }`. `ids: null` (demo driver only) means this
 * process has no record of the list: the client answers with `POST` below, sending its own list.
 */
export const GET = async (request: Request) => {
  const guard = await guardAccountApi(request, { write: false });
  if (!guard.ok) return guard.response;
  try {
    return accountJson({ ids: await listUserFavorites(guard.userId) });
  } catch {
    return accountJson({ error: "failed" }, 500);
  }
};

/** Merge: body `{ ids }` (the browser's list, newest first) is united with the account's; answers the resulting `{ ids }`. */
export const POST = async (request: Request) => {
  const guard = await guardAccountApi(request, { write: true });
  if (!guard.ok) return guard.response;

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) return accountJson({ error: "invalid body" }, body.status);
  const parsed = mergeSchema.safeParse(body.json);
  if (!parsed.success) return accountJson({ error: "invalid body" }, 400);

  try {
    return accountJson({ ids: await mergeUserFavorites(guard.userId, parsed.data.ids) });
  } catch {
    return accountJson({ error: "failed" }, 500);
  }
};
