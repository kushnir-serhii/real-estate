import type { Access, FieldAccess, PayloadRequest, Where } from "payload";

/**
 * Who may do what (the successor of the Supabase RLS policies). Payload's default access is "any signed-in user of any
 * auth collection", so every collection states its access with these helpers: staff (`users`) and visitors
 * (`customers`) are told apart by collection, never by a field a visitor could carry.
 * Server code that must see everything passes `overrideAccess: true`, as the service role did.
 */

export const USER_ROLES = ["admin", "realtor"] as const;
export type UserRole = (typeof USER_ROLES)[number];

type RequestUser = PayloadRequest["user"];

export const isStaffUser = (user: RequestUser): boolean =>
  user?.collection === "users" && USER_ROLES.some((role) => role === user.role);

export const isAdminUser = (user: RequestUser): boolean => user?.collection === "users" && user.role === "admin";

export const isCustomerUser = (user: RequestUser): boolean => user?.collection === "customers";

export const staffOnly: Access = ({ req }) => isStaffUser(req.user);
export const adminOnly: Access = ({ req }) => isAdminUser(req.user);
export const anyone: Access = () => true;
export const nobody: Access = () => false;

export const staffField: FieldAccess = ({ req }) => isStaffUser(req.user);
export const adminField: FieldAccess = ({ req }) => isAdminUser(req.user);

/** Staff read everything; the public and customers read only the rows that match `where`. */
export const staffOr =
  (where: Where): Access =>
  ({ req }) =>
    isStaffUser(req.user) ? true : where;

/** A customer's own rows: `field` holds the customer's id. Staff get nothing (RLS gave them nothing either). */
export const ownedByCustomer =
  (field: string): Access =>
  ({ req }) =>
    req.user && isCustomerUser(req.user) ? { [field]: { equals: req.user.id } } : false;
