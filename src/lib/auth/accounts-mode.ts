import { z } from "zod";

/**
 * Are visitor accounts (Google sign-in, spec 019) on? `NEXT_PUBLIC_ACCOUNTS=google|off`. Empty: `google` on the
 * demo driver (nothing to set up), `off` on `supabase` until the Google provider is configured. This module is pure
 * and client-safe; the server reads the env and the driver in `accounts.ts` and passes the result down (a client
 * component can't read `DATA_DRIVER`).
 */
export const ACCOUNTS_MODES = ["google", "off"] as const;
export type AccountsMode = (typeof ACCOUNTS_MODES)[number];

const accountsModeSchema = z.enum(ACCOUNTS_MODES);

/** An invalid value fails loudly instead of silently turning accounts on or off. */
export const resolveAccountsMode = (raw: string | undefined, demoDriver: boolean): AccountsMode => {
  const value = raw?.trim();
  if (value) {
    const parsed = accountsModeSchema.safeParse(value);
    if (!parsed.success) throw new Error(`Invalid NEXT_PUBLIC_ACCOUNTS "${value}": use "google" or "off", or leave it empty for auto.`);
    return parsed.data;
  }
  return demoDriver ? "google" : "off";
};
