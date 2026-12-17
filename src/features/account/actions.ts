"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { markSignedOut } from "@/lib/auth/account-cookies";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { MAX_MERGE_IDS, MERGE_COOKIE, MERGE_COOKIE_MAX_AGE_S, MERGE_COOKIE_PATH, packMergeIds, parseMergeField } from "@/lib/auth/merge-cookie";
import { safeNextPath } from "@/lib/auth/safe-next";
import { getAuthOrigin } from "@/lib/auth/site-origin";
import { getUserAuthDriver } from "@/lib/auth/user-session";
import {
  DELETE_ACCOUNT_MESSAGES,
  DELETE_CONFIRM_FIELD,
  SIGN_IN_ERROR_GOOGLE,
  isDeleteConfirmed,
} from "./account-values";
import type { DeleteAccountState } from "./account-values";

/**
 * Visitor-account server actions (spec 019). All go through the auth driver, never branching on it. They work as plain
 * form actions with JS off. With accounts off they do nothing but send the visitor home.
 */

const requestOrigin = async (): Promise<string | null> => {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host");
  if (!host) return null;
  return `${list.get("x-forwarded-proto") ?? "http"}://${host}`;
};

/**
 * «Увійти через Google»: form fields `next` (a same-origin path, validated here) and `ids` (the browser's saved ids,
 * comma-separated, filled by a client script; empty without JS). The ids wait for the callback in a short-lived
 * `httpOnly` cookie (`dh_merge`, packed to fit 100 ids in 4 KB, only sent to `/auth/*`).
 */
export const signInWithGoogle = async (formData: FormData): Promise<void> => {
  if (!isAccountsEnabled()) redirect("/");
  const next = safeNextPath(formData.get("next"));
  const ids = parseMergeField(formData.get("ids")).slice(0, MAX_MERGE_IDS);

  (await cookies()).set(MERGE_COOKIE, ids.length > 0 ? packMergeIds(ids) : "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: MERGE_COOKIE_PATH,
    maxAge: ids.length > 0 ? MERGE_COOKIE_MAX_AGE_S : 0,
  });

  let url: string;
  try {
    ({ url } = await (await getUserAuthDriver()).startGoogleSignIn({ origin: getAuthOrigin(await requestOrigin()), next }));
  } catch (error) {
    console.error("Google sign-in could not start:", error instanceof Error ? error.message : error);
    redirect(`/sign-in?error=${SIGN_IN_ERROR_GOOGLE}`);
  }
  redirect(url);
};

const endSession = async (scope: "local" | "global"): Promise<never> => {
  if (isAccountsEnabled()) {
    await (await getUserAuthDriver()).signOut(scope);
    // Drops the hint and tells the store (on the static page we land on) to empty the browser's list.
    await markSignedOut("out");
  }
  redirect("/");
};

/** «Вийти»: this browser only; the account keeps its list. */
export const signOut = async (): Promise<void> => endSession("local");

/** «Вийти на всіх пристроях». */
export const signOutEverywhere = async (): Promise<void> => endSession("global");

/**
 * «Видалити акаунт»: the form field `confirm` must be the word `DELETE_CONFIRM_WORD` (the dialog fills it in; with JS off
 * the visitor types it). The session is checked by the driver, which refuses admins. Success signs out and goes to `/`
 * with the «account deleted» notice (`dh_signed_out=deleted`, read by the favourites store).
 */
export const deleteAccount = async (_previous: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> => {
  if (!isAccountsEnabled()) redirect("/");
  if (!isDeleteConfirmed(formData.get(DELETE_CONFIRM_FIELD))) {
    return { status: "error", reason: "confirm", message: DELETE_ACCOUNT_MESSAGES.confirm };
  }
  const result = await (await getUserAuthDriver()).deleteAccount();
  if (result.ok) {
    await markSignedOut("deleted");
    redirect("/");
  }
  if (result.reason === "anonymous") redirect("/sign-in?next=%2Faccount");
  return { status: "error", reason: result.reason, message: DELETE_ACCOUNT_MESSAGES[result.reason] };
};
