import "server-only";
import { cache } from "react";
import { isAccountsEnabled } from "./accounts";
import type { UserAuthDriver, UserSession } from "./user-auth-driver";

export type { UserSession } from "./user-auth-driver";

/** The auth driver: the stub Google sign-in of the demo (accounts are off elsewhere until spec 024), loaded on demand. */
export const getUserAuthDriver = async (): Promise<UserAuthDriver> => (await import("./drivers/payload")).payloadUserAuthDriver;

/**
 * The visitor of this request, one session check per request (React `cache`). Anonymous when accounts are off.
 * Independent of the staff session (`require-staff.ts`): being staff and being a visitor are separate things.
 * Reads cookies, so it makes a page dynamic: call it only from account pages, actions and route handlers,
 * never from a public page.
 */
export const getUserSession = cache(async (): Promise<UserSession> => {
  if (!isAccountsEnabled()) return { state: "anonymous" };
  return (await getUserAuthDriver()).getSession();
});
