import type { CollectionBeforeChangeHook } from "payload";
import { APIError } from "payload";

import { USER_FAVORITES_MAX } from "../../lib/db/user-favorites-values";
import { lockForTransaction } from "./transaction-lock";

/** At most 100 saved properties per customer (the `favorites_limit` trigger). */
export const enforceFavoritesLimit: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const customer = String(data.customer);
  await lockForTransaction(req, customer);
  const { totalDocs } = await req.payload.count({ collection: "favorites", where: { customer: { equals: customer } }, req });
  if (totalDocs >= USER_FAVORITES_MAX) {
    throw new APIError(`Можна зберегти не більше ${USER_FAVORITES_MAX} об’єктів`, 400, undefined, true);
  }
  return data;
};
