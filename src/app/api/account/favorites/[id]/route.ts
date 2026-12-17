import { z } from "zod";

import { accountJson, guardAccountApi } from "@/lib/auth/account-api";
import { addUserFavorite, removeUserFavorite } from "@/lib/db/user-favorites";

type RouteContext = { params: Promise<{ id: string }> };

const idSchema = z.uuid();

/** Saves the property: answers the resulting `{ ids }` (`null` on the demo driver when this process has no record of the list). */
export const POST = async (request: Request, { params }: RouteContext) => {
  const guard = await guardAccountApi(request, { write: true });
  if (!guard.ok) return guard.response;
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return accountJson({ error: "invalid id" }, 400);

  try {
    return accountJson({ ids: await addUserFavorite(guard.userId, id.data) });
  } catch {
    return accountJson({ error: "failed" }, 500);
  }
};

export const DELETE = async (request: Request, { params }: RouteContext) => {
  const guard = await guardAccountApi(request, { write: true });
  if (!guard.ok) return guard.response;
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return accountJson({ error: "invalid id" }, 400);

  try {
    return accountJson({ ids: await removeUserFavorite(guard.userId, id.data) });
  } catch {
    return accountJson({ error: "failed" }, 500);
  }
};
