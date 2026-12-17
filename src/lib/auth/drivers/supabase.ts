import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnvOrNull } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { UserAuthDriver, UserSession } from "../user-auth-driver";

const readString = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Name from the Google identity (`user_metadata.full_name`), else the part of the email before the `@`. */
const displayName = (metadata: unknown, email: string): string => {
  const record = typeof metadata === "object" && metadata !== null ? metadata : {};
  const fromGoogle = readString("full_name" in record ? record.full_name : undefined) || readString("name" in record ? record.name : undefined);
  return fromGoogle || email.split("@")[0] || "";
};

const getSession = async (): Promise<UserSession> => {
  if (!getSupabasePublicEnvOrNull()) return { state: "anonymous" };
  const supabase = await createClient();
  // One `getClaims` per request: the JWT is verified locally (the refresh happens in the proxy).
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { state: "anonymous" };
  const email = readString(claims.email);
  return { state: "user", userId: claims.sub, email, name: displayName(claims.user_metadata, email) };
};

const startGoogleSignIn: UserAuthDriver["startGoogleSignIn"] = async ({ origin, next }) => {
  const supabase = await createClient();
  // PKCE: the code verifier is stored in a cookie by the server client; the callback exchanges the code with it.
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
  });
  if (error || !data.url) throw new Error(`Google sign-in could not start: ${error?.message ?? "no URL returned"}`);
  return { url: data.url };
};

const completeGoogleSignIn: UserAuthDriver["completeGoogleSignIn"] = async (params) => {
  if (params.get("error") || params.get("error_code")) return { ok: false, reason: "cancelled" };
  const code = params.get("code");
  if (!code) return { ok: false, reason: "failed" };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return { ok: false, reason: "failed" };
  const email = readString(data.user.email);
  return { ok: true, user: { userId: data.user.id, email, name: displayName(data.user.user_metadata, email) } };
};

const signOut: UserAuthDriver["signOut"] = async (scope) => {
  if (!getSupabasePublicEnvOrNull()) return;
  const supabase = await createClient();
  // An already expired session is fine: the cookies are cleared either way.
  await supabase.auth.signOut({ scope });
};

const deleteAccount: UserAuthDriver["deleteAccount"] = async () => {
  const session = await getSession();
  if (session.state !== "user") return { ok: false, reason: "anonymous" };
  const supabase = await createClient();
  // Google can link to an existing email account: never delete an admin through the visitor flow.
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError) return { ok: false, reason: "failed" };
  if (isAdmin === true) return { ok: false, reason: "admin" };
  // Service role, only after the session check above; favourites go with the user (`on delete cascade`).
  const { error } = await createAdminClient().auth.admin.deleteUser(session.userId);
  if (error) return { ok: false, reason: "failed" };
  await supabase.auth.signOut({ scope: "local" });
  return { ok: true };
};

export const supabaseUserAuthDriver: UserAuthDriver = { getSession, startGoogleSignIn, completeGoogleSignIn, signOut, deleteAccount };
