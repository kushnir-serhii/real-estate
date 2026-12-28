import "server-only";
import { cache } from "react";
import { loadByDriver } from "@/lib/data-driver";
import { isAccountsEnabled } from "./accounts";
import type { UserAuthDriver, UserSession } from "./user-auth-driver";

export type { UserSession } from "./user-auth-driver";

/** The auth driver for this deployment, loaded on demand so the other one never enters the request. */
export const getUserAuthDriver = (): Promise<UserAuthDriver> =>
  loadByDriver<UserAuthDriver>({
    demo: async () => (await import("./drivers/demo")).demoUserAuthDriver,
    supabase: async () => (await import("./drivers/supabase")).supabaseUserAuthDriver,
    // Only reached on SQLite: accounts are off on Postgres (`accounts.ts`).
    payload: async () => (await import("./drivers/payload")).payloadUserAuthDriver,
  });

/**
 * The visitor of this request, one session check per request (React `cache`). Anonymous when accounts are off.
 * Independent of the admin session (`getAdminSession`): being an admin and being a visitor are separate things.
 * Reads cookies, so it makes a page dynamic: call it only from account pages, actions and route handlers,
 * never from a public page.
 */
export const getUserSession = cache(async (): Promise<UserSession> => {
  if (!isAccountsEnabled()) return { state: "anonymous" };
  return (await getUserAuthDriver()).getSession();
});
