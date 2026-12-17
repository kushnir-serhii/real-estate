/**
 * The «signed in» hint for the client (spec 019): a small non-`httpOnly` cookie with no data, so the favourites
 * store knows whether to call `/api/account/favorites` at all. Set at sign-in, cleared at sign-out and by the proxy
 * when the session is gone. Never a credential: the server checks the real session on every call.
 * Client-safe: no imports.
 */
export const ACCOUNT_HINT_COOKIE = "dh_account";
export const ACCOUNT_HINT_VALUE = "1";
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

/** True when a `Cookie` header / `document.cookie` string carries the hint. */
export const hasAccountHint = (cookieHeader: string): boolean =>
  cookieHeader.split(";").some((part) => part.trim() === `${ACCOUNT_HINT_COOKIE}=${ACCOUNT_HINT_VALUE}`);
