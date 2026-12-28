import "server-only";
import { cookies } from "next/headers";
import { DEMO_VISITOR_COOKIE_NAME, DEMO_VISITOR_MAX_AGE_S, signVisitorSession, verifyVisitorSession } from "@/lib/demo/visitor-session";
import { bumpVisitorSessionVersion, deleteVisitor, getVisitorSessionVersion, signInDemoVisitor } from "@/lib/demo/visitors";
import type { UserAuthDriver, UserSession } from "../user-auth-driver";

/** The code the stub consent page (`/demo/google`, slice 2) sends to `/auth/callback`. Not a secret: nothing is behind it. */
export const DEMO_GOOGLE_CODE = "demo";

/**
 * Login-CSRF guard of the stub flow: `startGoogleSignIn` sets this cookie and puts the same value in the stub URL as
 * `state`; the callback accepts the demo code only when both match, so a forged `GET /auth/callback?code=demo` from
 * another site (no cookie, or a different one) signs nobody in. The real driver has PKCE for this.
 */
const STATE_COOKIE = "demo_oauth_state";
const STATE_PATH = "/auth";
const STATE_MAX_AGE_S = 10 * 60;

const cookieOptions = (maxAge: number) =>
  ({ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge }) as const;

const clearCookie = async () => (await cookies()).set(DEMO_VISITOR_COOKIE_NAME, "", cookieOptions(0));

/** Where the demo visitor accounts live: the in-memory store, or the CMS (`drivers/payload.ts`). */
export type VisitorAccounts = {
  getSessionVersion(userId: string): Promise<number | null>;
  signIn(): Promise<{ userId: string; email: string; name: string; sessionVersion: number }>;
  bumpSessionVersion(userId: string): Promise<void>;
  remove(userId: string): Promise<void>;
};

export const createStubGoogleAuthDriver = (accounts: VisitorAccounts): UserAuthDriver => {
  const getSession = async (): Promise<UserSession> => {
    const visitor = await verifyVisitorSession((await cookies()).get(DEMO_VISITOR_COOKIE_NAME)?.value);
    if (!visitor) return { state: "anonymous" };
    // A known visitor whose version moved on signed out everywhere. One this process has never seen is still accepted:
    // memory is per instance, and the cookie is signed.
    const current = await accounts.getSessionVersion(visitor.userId);
    if (current !== null && current !== visitor.version) return { state: "anonymous" };
    return { state: "user", userId: visitor.userId, email: visitor.email, name: visitor.name };
  };

  const startGoogleSignIn: UserAuthDriver["startGoogleSignIn"] = async ({ next }) => {
    const state = crypto.randomUUID();
    (await cookies()).set(STATE_COOKIE, state, { ...cookieOptions(STATE_MAX_AGE_S), path: STATE_PATH });
    return { url: `/demo/google?next=${encodeURIComponent(next)}&state=${state}` };
  };

  const completeGoogleSignIn: UserAuthDriver["completeGoogleSignIn"] = async (params) => {
    const jar = await cookies();
    const expected = jar.get(STATE_COOKIE)?.value;
    jar.set(STATE_COOKIE, "", { ...cookieOptions(0), path: STATE_PATH });
    if (params.get("error")) return { ok: false, reason: "cancelled" };
    const state = params.get("state");
    if (!expected || state !== expected) return { ok: false, reason: "failed" };
    if (params.get("code") !== DEMO_GOOGLE_CODE) return { ok: false, reason: "failed" };
    const visitor = await accounts.signIn();
    const token = await signVisitorSession({
      userId: visitor.userId,
      email: visitor.email,
      name: visitor.name,
      version: visitor.sessionVersion,
    });
    jar.set(DEMO_VISITOR_COOKIE_NAME, token, cookieOptions(DEMO_VISITOR_MAX_AGE_S));
    return { ok: true, user: { userId: visitor.userId, email: visitor.email, name: visitor.name } };
  };

  const signOut: UserAuthDriver["signOut"] = async (scope) => {
    if (scope === "global") {
      const session = await getSession();
      if (session.state === "user") await accounts.bumpSessionVersion(session.userId);
    }
    await clearCookie();
  };

  const deleteAccount: UserAuthDriver["deleteAccount"] = async () => {
    const session = await getSession();
    if (session.state !== "user") return { ok: false, reason: "anonymous" };
    await accounts.remove(session.userId);
    await clearCookie();
    return { ok: true };
  };

  return { getSession, startGoogleSignIn, completeGoogleSignIn, signOut, deleteAccount };
};

export const demoUserAuthDriver: UserAuthDriver = createStubGoogleAuthDriver({
  getSessionVersion: async (userId) => getVisitorSessionVersion(userId),
  signIn: async () => signInDemoVisitor(),
  bumpSessionVersion: async (userId) => bumpVisitorSessionVersion(userId),
  remove: async (userId) => deleteVisitor(userId),
});
