import { resolveAccountsMode } from "./accounts-mode";
import type { AccountsMode } from "./accounts-mode";
import { isDemoMode } from "@/lib/data-driver";

/**
 * Read lazily (never at import time). `NEXT_PUBLIC_ACCOUNTS` is accessed literally so Next inlines it.
 * On Postgres there is no real Google sign-in until spec 024, and the demo stub would open one shared account: off.
 */
export const getAccountsMode = (): AccountsMode =>
  isDemoMode() ? resolveAccountsMode(process.env.NEXT_PUBLIC_ACCOUNTS, true) : "off";

/** Server-side: render the sign-in entry and pass the answer to client components as a prop. */
export const isAccountsEnabled = (): boolean => getAccountsMode() === "google";
