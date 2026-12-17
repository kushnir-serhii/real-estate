/** Who is calling the site as a visitor (not as an admin: `admin-session.ts`). */
export type UserSession = { state: "anonymous" } | { state: "user"; userId: string; email: string; name: string };

export type SignOutScope = "local" | "global";

export type StartGoogleSignInInput = {
  /** Site origin, e.g. `https://diplomathall.example`. The Google round-trip returns to `<origin>/auth/callback`. */
  origin: string;
  /** A same-origin path to land on afterwards. The caller validates it (slice 2); the driver only forwards it. */
  next: string;
};

export type CompleteSignInResult =
  | { ok: true; user: { userId: string; email: string; name: string } }
  /** `cancelled`: the visitor refused or Google returned an error; `failed`: no usable code, or the exchange failed. */
  | { ok: false; reason: "cancelled" | "failed" };

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; reason: "anonymous" | "admin" | "failed" };

/**
 * What the Google sign-in needs from an auth backend (spec 019): `supabase` (Supabase Auth + Google, PKCE through
 * `@supabase/ssr` cookies) and `demo` (a stub consent page and a signed cookie). Callers never branch on the driver.
 * The methods read and write the request's cookies, so they run only in a server action, a route handler or a
 * server component (`cookies()` from `next/headers`); the `dh_account` hint cookie is the caller's (`account-hint.ts`).
 */
export type UserAuthDriver = {
  /** The visitor of this request; never throws for a missing or expired session. */
  getSession(): Promise<UserSession>;
  /** The URL to redirect the browser to: Google's account picker (supabase) or the stub consent page (demo). */
  startGoogleSignIn(input: StartGoogleSignInInput): Promise<{ url: string }>;
  /** Finishes the round-trip from the `/auth/callback` query (`code`, or `error` when cancelled) and starts the session. */
  completeGoogleSignIn(params: URLSearchParams): Promise<CompleteSignInResult>;
  /** `local`: this browser only; `global`: every device. A no-op when nobody is signed in. */
  signOut(scope: SignOutScope): Promise<void>;
  /** Deletes the signed-in visitor's account (favourites go with it; leads stay) and ends the session. Refuses admins. */
  deleteAccount(): Promise<DeleteAccountResult>;
};
