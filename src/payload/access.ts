import type { PayloadRequest } from "payload";

/**
 * Who may do what. Payload's default access is "any signed-in user of any auth collection", so every collection states
 * its access with these helpers: they let in only `users` (staff), never a second auth collection (`customers`).
 */

export const USER_ROLES = ["admin", "realtor"] as const;
export type UserRole = (typeof USER_ROLES)[number];

type RequestUser = PayloadRequest["user"];

export const isStaffUser = (user: RequestUser): boolean =>
  user?.collection === "users" && USER_ROLES.some((role) => role === user.role);

export const isAdminUser = (user: RequestUser): boolean => user?.collection === "users" && user.role === "admin";
