/**
 * The «signed in» hint for the client (spec 019): a small non-`httpOnly` cookie with no data, so the favourites
 * store knows whether to call `/api/account/favorites` at all. Set at sign-in, cleared at sign-out and by the proxy
 * when the session is gone. Never a credential: the server checks the real session on every call.
 * Client-safe: no imports.
 */
export const ACCOUNT_HINT_COOKIE = "dh_account";
export const ACCOUNT_HINT_VALUE = "1";
/** Signed in, but merging the browser's list at sign-in failed: the store sends its list first instead of replacing it. */
export const ACCOUNT_HINT_MERGE_VALUE = "merge";
const ACCOUNT_HINT_MAX_AGE_S = 30 * 24 * 60 * 60;

/** Attributes for `cookies().set` / `response.cookies.set` when the hint is set (not httpOnly on purpose). */
export const ACCOUNT_HINT_SET_OPTIONS = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  httpOnly: false,
  maxAge: ACCOUNT_HINT_MAX_AGE_S,
} as const;

/** The same attributes with an immediate expiry, so the browser drops the cookie. */
export const ACCOUNT_HINT_CLEAR_OPTIONS = { ...ACCOUNT_HINT_SET_OPTIONS, maxAge: 0 } as const;

export type AccountHint = typeof ACCOUNT_HINT_VALUE | typeof ACCOUNT_HINT_MERGE_VALUE;

export const isAccountHint = (value: string | undefined): value is AccountHint =>
  value === ACCOUNT_HINT_VALUE || value === ACCOUNT_HINT_MERGE_VALUE;

/** The hint in a `Cookie` header / `document.cookie` string, or null. */
export const readAccountHint = (cookieHeader: string): AccountHint | null => {
  for (const part of cookieHeader.split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === ACCOUNT_HINT_COOKIE) return isAccountHint(value) ? value : null;
  }
  return null;
};

/** `document.cookie` string for the plain hint, once the postponed merge went through (client side). */
export const accountHintString = (): string =>
  `${ACCOUNT_HINT_COOKIE}=${ACCOUNT_HINT_VALUE}; Path=/; Max-Age=${ACCOUNT_HINT_MAX_AGE_S}; SameSite=Lax`;

/**
 * A one-shot flag for the client after sign-out (or account deletion): public pages are static, so the server
 * can't tell the browser to empty its saved list; the action sets this cookie and the favourites store consumes it
 * on the next page load or navigation (clears the local list, deletes the cookie). `out` = signed out, `deleted` = the account is
 * gone (the page shows a notice). Short-lived, no data.
 */
export const SIGNED_OUT_COOKIE = "dh_signed_out";
export const SIGNED_OUT_VALUES = ["out", "deleted"] as const;
export type SignedOutReason = (typeof SIGNED_OUT_VALUES)[number];

export const SIGNED_OUT_SET_OPTIONS = { ...ACCOUNT_HINT_SET_OPTIONS, maxAge: 120 } as const;

/** The reason in a `Cookie` header / `document.cookie` string, or null. */
export const readSignedOutFlag = (cookieHeader: string): SignedOutReason | null => {
  for (const part of cookieHeader.split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === SIGNED_OUT_COOKIE) return value === "deleted" ? "deleted" : value === "out" ? "out" : null;
  }
  return null;
};

/** `document.cookie` string that deletes a cookie set with the attributes above (client side). */
export const expireCookieString = (name: string): string => `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
