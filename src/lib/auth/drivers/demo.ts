import "server-only";
import { cookies } from "next/headers";
import { DEMO_VISITOR_COOKIE_NAME, DEMO_VISITOR_MAX_AGE_S, signVisitorSession, verifyVisitorSession } from "@/lib/demo/visitor-session";
import { bumpVisitorSessionVersion, deleteVisitor, getVisitorSessionVersion, signInDemoVisitor } from "@/lib/demo/visitors";
import type { UserAuthDriver, UserSession } from "../user-auth-driver";

/** The code the stub consent page (`/demo/google`, slice 2) sends to `/auth/callback`. Not a secret: nothing is behind it. */
export const DEMO_GOOGLE_CODE = "demo";

const cookieOptions = (maxAge: number) =>
  ({ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge }) as const;

const clearCookie = async () => (await cookies()).set(DEMO_VISITOR_COOKIE_NAME, "", cookieOptions(0));

const getSession = async (): Promise<UserSession> => {
  const visitor = await verifyVisitorSession((await cookies()).get(DEMO_VISITOR_COOKIE_NAME)?.value);
  if (!visitor) return { state: "anonymous" };
  // A known visitor whose version moved on signed out everywhere. One this process has never seen is still accepted:
  // memory is per instance, and the cookie is signed.
  const current = getVisitorSessionVersion(visitor.userId);
  if (current !== null && current !== visitor.version) return { state: "anonymous" };
  return { state: "user", userId: visitor.userId, email: visitor.email, name: visitor.name };
};

const startGoogleSignIn: UserAuthDriver["startGoogleSignIn"] = async ({ next }) => ({
  url: `/demo/google?next=${encodeURIComponent(next)}`,
});

const completeGoogleSignIn: UserAuthDriver["completeGoogleSignIn"] = async (params) => {
  if (params.get("error")) return { ok: false, reason: "cancelled" };
  if (params.get("code") !== DEMO_GOOGLE_CODE) return { ok: false, reason: "failed" };
  const visitor = signInDemoVisitor();
  const token = await signVisitorSession({
    userId: visitor.userId,
    email: visitor.email,
    name: visitor.name,
    version: visitor.sessionVersion,
  });
  (await cookies()).set(DEMO_VISITOR_COOKIE_NAME, token, cookieOptions(DEMO_VISITOR_MAX_AGE_S));
  return { ok: true, user: { userId: visitor.userId, email: visitor.email, name: visitor.name } };
};

const signOut: UserAuthDriver["signOut"] = async (scope) => {
  if (scope === "global") {
    const session = await getSession();
    if (session.state === "user") bumpVisitorSessionVersion(session.userId);
  }
  await clearCookie();
};

const deleteAccount: UserAuthDriver["deleteAccount"] = async () => {
  const session = await getSession();
  if (session.state !== "user") return { ok: false, reason: "anonymous" };
  deleteVisitor(session.userId);
  await clearCookie();
  return { ok: true };
};

export const demoUserAuthDriver: UserAuthDriver = { getSession, startGoogleSignIn, completeGoogleSignIn, signOut, deleteAccount };
