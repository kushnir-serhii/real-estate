// Relative imports only: the Payload CLI loads this file too.
import {
  APIError,
  ValidationError,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type PayloadRequest,
} from "payload";

import type { User } from "../../payload-types";
import { lockForTransaction } from "./transaction-lock";

/**
 * The site always keeps one admin: with none left, nobody could manage the accounts and settings, and only the
 * database would bring the access back. Server code is held to it too.
 */

const LEAVING_ADMINS = "leavingAdmins";

/**
 * Whether no admin stays once this account is gone. A bulk edit or delete runs its documents in parallel within one
 * request, so the accounts already on their way out are remembered there and don't count as staying.
 */
const isLastAdmin = async (req: PayloadRequest, id: string): Promise<boolean> => {
  const leaving = (req.context[LEAVING_ADMINS] ??= new Set<string>()) as Set<string>;
  leaving.add(id);
  await lockForTransaction(req, "users:last-admin");
  const { docs } = await req.payload.find({
    collection: "users",
    where: { role: { equals: "admin" } },
    pagination: false,
    depth: 0,
    req,
  });
  const admins = docs.map((doc) => String(doc.id));
  return admins.includes(id) && admins.every((admin) => leaving.has(admin));
};

export const keepLastAdminRole: CollectionBeforeChangeHook<User> = async ({ data, operation, originalDoc, req }) => {
  if (operation !== "update" || originalDoc?.role !== "admin" || !data.role || data.role === "admin") return data;
  if (await isLastAdmin(req, String(originalDoc.id))) {
    const message = "Це останній адміністратор. Спершу призначте іншого.";
    throw new ValidationError({ collection: "users", errors: [{ path: "role", message }], req });
  }
  return data;
};

export const keepLastAdminAccount: CollectionBeforeDeleteHook = async ({ id, req }) => {
  if (await isLastAdmin(req, String(id))) {
    throw new APIError("Не можна видалити останнього адміністратора. Спершу призначте іншого.", 400, undefined, true);
  }
};
