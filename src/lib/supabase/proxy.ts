import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_HINT_CLEAR_OPTIONS, ACCOUNT_HINT_COOKIE, ACCOUNT_HINT_SET_OPTIONS, ACCOUNT_HINT_VALUE, isAccountHint } from "@/lib/auth/account-hint";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { safeNextPath, SESSION_ENDED_PARAM } from "@/lib/auth/safe-next";
import { getDataDriver } from "@/lib/data-driver";
import { DEMO_COOKIE_NAME, verifyDemoSession } from "@/lib/demo/session";
import { DEMO_VISITOR_COOKIE_NAME, verifyVisitorSession } from "@/lib/demo/visitor-session";
import type { Database } from "./database.types";
import { getSupabasePublicEnvOrNull } from "./env";

const SIGN_IN_PATH = "/admin/sign-in";
const ROBOTS_HEADER = "noindex, nofollow";

const VISITOR_SIGN_IN_PATH = "/sign-in";
const VISITOR_HOME_PATH = "/account";

type CookieToSet = { name: string; value: string; options?: Parameters<NextResponse["cookies"]["set"]>[2] };
type Redirect = { pathname: string; search: string };

const isUnder = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);
const isAdminPath = (pathname: string) => isUnder(pathname, "/admin");

/** The visitor-account routes the matcher lets through (`src/proxy.ts`); public pages are never here. */
const isAccountPath = (pathname: string) =>
  isUnder(pathname, VISITOR_HOME_PATH) ||
  isUnder(pathname, "/auth") ||
  pathname === VISITOR_SIGN_IN_PATH ||
  isUnder(pathname, "/api/account");

/** The pages that decide on the session keep the `dh_account` hint in step with it; the callback and the API set / drop it themselves. */
const syncsHint = (pathname: string) => isUnder(pathname, VISITOR_HOME_PATH) || pathname === VISITOR_SIGN_IN_PATH;

/** Where an anonymous or signed-in caller of this path is sent, if anywhere. */
const redirectFor = (pathname: string, search: string, signedIn: boolean): Redirect | null => {
  if (isAdminPath(pathname)) {
    if (!signedIn && pathname !== SIGN_IN_PATH) return { pathname: SIGN_IN_PATH, search: `?next=${encodeURIComponent(pathname + search)}` };
    // A signed-in non-admin lands on the panel's «Немає доступу» page, which offers sign-out.
    if (signedIn && pathname === SIGN_IN_PATH) return { pathname: "/admin/leads", search: "" };
    return null;
  }
  if (isUnder(pathname, VISITOR_HOME_PATH) && !signedIn) {
    return { pathname: VISITOR_SIGN_IN_PATH, search: `?next=${encodeURIComponent(pathname + search)}` };
  }
  if (pathname === VISITOR_SIGN_IN_PATH && signedIn) {
    // Already signed in: go where the visitor was headed (a valid same-origin `next`), else to the account.
    const target = safeNextPath(new URLSearchParams(search).get("next"), VISITOR_HOME_PATH);
    const [targetPath, ...query] = target.split("?");
    return { pathname: targetPath.split("#")[0], search: query.length > 0 ? `?${query.join("?").split("#")[0]}` : "" };
  }
  return null;
};

/**
 * Refreshes the Supabase auth session, syncs cookies and guards `/admin/*` (admins) and `/account` (visitors) for
 * anonymous callers. Visitor accounts are off when `NEXT_PUBLIC_ACCOUNTS=off`: those paths pass straight through
 * to the 404.
 */
export const updateSession = async (request: NextRequest) => {
  const { pathname, search } = request.nextUrl;
  const admin = isAdminPath(pathname);
  const account = isAccountPath(pathname);

  if (account && !isAccountsEnabled()) return NextResponse.next({ request });

  const finish = (response: NextResponse, signedIn: boolean) => {
    if (admin || account) response.headers.set("X-Robots-Tag", ROBOTS_HEADER);
    if (account && syncsHint(pathname)) {
      const hinted = isAccountHint(request.cookies.get(ACCOUNT_HINT_COOKIE)?.value);
      if (signedIn && !hinted) response.cookies.set(ACCOUNT_HINT_COOKIE, ACCOUNT_HINT_VALUE, ACCOUNT_HINT_SET_OPTIONS);
      if (!signedIn && request.cookies.has(ACCOUNT_HINT_COOKIE)) response.cookies.set(ACCOUNT_HINT_COOKIE, "", ACCOUNT_HINT_CLEAR_OPTIONS);
    }
    return response;
  };

  const redirectResponse = (to: Redirect, refreshedCookies: CookieToSet[] = []) => {
    const url = request.nextUrl.clone();
    url.pathname = to.pathname;
    url.search = to.search;
    const redirect = NextResponse.redirect(url);
    for (const { name, value, options } of refreshedCookies) redirect.cookies.set(name, value, options);
    return redirect;
  };

  // `demo` and `payload`: the signed demo cookies decide (admin and visitor are separate cookies), no Supabase call (even
  // when its env happens to be set). The visitor's session version is checked by `getUserSession`, not here.
  const driver = getDataDriver();
  if (driver !== "supabase") {
    // On `payload` nobody is signed in to the own admin (it has no data there).
    const validCookie = admin
      ? driver === "demo" && (await verifyDemoSession(request.cookies.get(DEMO_COOKIE_NAME)?.value)) !== null
      : account && (await verifyVisitorSession(request.cookies.get(DEMO_VISITOR_COOKIE_NAME)?.value)) !== null;
    // `/account` found the session ended elsewhere (it can see the version, this can't): believe it, or the two would
    // redirect to each other forever.
    const ended = pathname === VISITOR_SIGN_IN_PATH && request.nextUrl.searchParams.has(SESSION_ENDED_PARAM);
    const signedIn = validCookie && !ended;
    const to = redirectFor(pathname, search, signedIn);
    return finish(to ? redirectResponse(to) : NextResponse.next({ request }), signedIn);
  }

  const env = getSupabasePublicEnvOrNull();
  // Supabase not configured (CI): pass through without calling it.
  if (!env) return finish(NextResponse.next({ request }), false);

  let response = NextResponse.next({ request });
  let refreshedCookies: CookieToSet[] = [];

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        refreshedCookies = cookiesToSet;
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Validates the JWT and refreshes it if needed. Do not run code between
  // createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const to = redirectFor(pathname, search, signedIn);
  return finish(to ? redirectResponse(to, refreshedCookies) : response, signedIn);
};
