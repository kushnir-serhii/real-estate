import { NextResponse, type NextRequest } from "next/server";
import { ACCOUNT_HINT_CLEAR_OPTIONS, ACCOUNT_HINT_COOKIE, ACCOUNT_HINT_SET_OPTIONS, ACCOUNT_HINT_VALUE, isAccountHint } from "@/lib/auth/account-hint";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { safeNextPath, SESSION_ENDED_PARAM } from "@/lib/auth/safe-next";
import { DEMO_VISITOR_COOKIE_NAME, verifyVisitorSession } from "@/lib/demo/visitor-session";

const ROBOTS_HEADER = "noindex, nofollow";

const VISITOR_SIGN_IN_PATH = "/sign-in";
const VISITOR_HOME_PATH = "/account";

type Redirect = { pathname: string; search: string };

const isUnder = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** The pages that decide on the session keep the `dh_account` hint in step with it; the callback and the API set / drop it themselves. */
const syncsHint = (pathname: string) => isUnder(pathname, VISITOR_HOME_PATH) || pathname === VISITOR_SIGN_IN_PATH;

/** Where an anonymous or signed-in caller of this path is sent, if anywhere. */
const redirectFor = (pathname: string, search: string, signedIn: boolean): Redirect | null => {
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
 * Guards `/account` for anonymous visitors (the matcher of `src/proxy.ts` lets only the visitor-account routes through;
 * `/admin` is guarded by Payload itself). With accounts off the paths pass straight through to the 404.
 */
export const updateSession = async (request: NextRequest) => {
  const { pathname, search } = request.nextUrl;
  if (!isAccountsEnabled()) return NextResponse.next({ request });

  // The visitor's session version is checked by `getUserSession`, not here.
  const validCookie = (await verifyVisitorSession(request.cookies.get(DEMO_VISITOR_COOKIE_NAME)?.value)) !== null;
  // `/account` found the session ended elsewhere (it can see the version, this can't): believe it, or the two would
  // redirect to each other forever.
  const signedIn = validCookie && !(pathname === VISITOR_SIGN_IN_PATH && request.nextUrl.searchParams.has(SESSION_ENDED_PARAM));

  const to = redirectFor(pathname, search, signedIn);
  let response = NextResponse.next({ request });
  if (to) {
    const url = request.nextUrl.clone();
    url.pathname = to.pathname;
    url.search = to.search;
    response = NextResponse.redirect(url);
  }

  response.headers.set("X-Robots-Tag", ROBOTS_HEADER);
  if (syncsHint(pathname)) {
    const hinted = isAccountHint(request.cookies.get(ACCOUNT_HINT_COOKIE)?.value);
    if (signedIn && !hinted) response.cookies.set(ACCOUNT_HINT_COOKIE, ACCOUNT_HINT_VALUE, ACCOUNT_HINT_SET_OPTIONS);
    if (!signedIn && request.cookies.has(ACCOUNT_HINT_COOKIE)) response.cookies.set(ACCOUNT_HINT_COOKIE, "", ACCOUNT_HINT_CLEAR_OPTIONS);
  }
  return response;
};
