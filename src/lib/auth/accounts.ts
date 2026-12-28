import { resolveAccountsMode } from "./accounts-mode";
import type { AccountsMode } from "./accounts-mode";
import { getDataDriver, isDemoMode } from "@/lib/data-driver";

/** Read lazily (never at import time). `NEXT_PUBLIC_ACCOUNTS` is accessed literally so Next inlines it. */
export const getAccountsMode = (): AccountsMode => {
  const mode = resolveAccountsMode(process.env.NEXT_PUBLIC_ACCOUNTS, isDemoMode());
  // `payload` on Postgres has no real Google sign-in until spec 024, and the demo stub would open one shared account.
  return getDataDriver() === "payload" && !isDemoMode() ? "off" : mode;
};

/** Server-side: render the sign-in entry and pass the answer to client components as a prop. */
export const isAccountsEnabled = (): boolean => getAccountsMode() === "google";
