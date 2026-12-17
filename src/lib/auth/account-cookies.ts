import "server-only";
import { cookies } from "next/headers";
import {
  ACCOUNT_HINT_CLEAR_OPTIONS,
  ACCOUNT_HINT_COOKIE,
  ACCOUNT_HINT_MERGE_VALUE,
  ACCOUNT_HINT_SET_OPTIONS,
  ACCOUNT_HINT_VALUE,
  SIGNED_OUT_COOKIE,
  SIGNED_OUT_SET_OPTIONS,
} from "./account-hint";
import type { SignedOutReason } from "./account-hint";

/** Server-side writers of the two client-readable account cookies (`account-hint.ts`). Actions and route handlers only. */
export const setAccountHint = async ({ mergePending = false } = {}): Promise<void> => {
  (await cookies()).set(ACCOUNT_HINT_COOKIE, mergePending ? ACCOUNT_HINT_MERGE_VALUE : ACCOUNT_HINT_VALUE, ACCOUNT_HINT_SET_OPTIONS);
};

export const clearAccountHint = async (): Promise<void> => {
  (await cookies()).set(ACCOUNT_HINT_COOKIE, "", ACCOUNT_HINT_CLEAR_OPTIONS);
};

/** Ends the visitor's side in the browser: drops the hint and tells the store to empty its local list. */
export const markSignedOut = async (reason: SignedOutReason = "out"): Promise<void> => {
  const jar = await cookies();
  jar.set(ACCOUNT_HINT_COOKIE, "", ACCOUNT_HINT_CLEAR_OPTIONS);
  jar.set(SIGNED_OUT_COOKIE, reason, SIGNED_OUT_SET_OPTIONS);
};
