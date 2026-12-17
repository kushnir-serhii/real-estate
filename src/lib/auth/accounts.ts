import { resolveAccountsMode } from "./accounts-mode";
import type { AccountsMode } from "./accounts-mode";
import { isDemoMode } from "@/lib/data-driver";

/** Read lazily (never at import time). `NEXT_PUBLIC_ACCOUNTS` is accessed literally so Next inlines it. */
export const getAccountsMode = (): AccountsMode => resolveAccountsMode(process.env.NEXT_PUBLIC_ACCOUNTS, isDemoMode());

/** Server-side: render the sign-in entry and pass the answer to client components as a prop. */
export const isAccountsEnabled = (): boolean => getAccountsMode() === "google";
