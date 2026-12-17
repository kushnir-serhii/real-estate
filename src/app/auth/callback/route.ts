import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { SIGN_IN_ERROR_GOOGLE } from "@/features/account/account-values";
import { setAccountHint } from "@/lib/auth/account-cookies";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { MERGE_COOKIE, MERGE_COOKIE_PATH, unpackMergeIds } from "@/lib/auth/merge-cookie";
import { safeNextPath } from "@/lib/auth/safe-next";
import { getUserAuthDriver } from "@/lib/auth/user-session";
import { mergeUserFavorites } from "@/lib/db/user-favorites";

/**
 * The end of the Google round-trip (spec 019): exchange the code (PKCE on Supabase; a state nonce on the demo stub),
 * merge the browser's saved ids (cookie `dh_merge`, set by `signInWithGoogle`) into the account, set the `dh_account`
 * hint and go to `next`. Cancel or failure goes to `/sign-in?error=google`. A failed merge never fails the sign-in:
 * the hint then tells the browser to send its list itself before loading the account's.
 */
export const GET = async (request: NextRequest) => {
  if (!isAccountsEnabled()) return new NextResponse(null, { status: 404 });

  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  // A relative `Location`: the visitor stays on the host that just received the cookies, whatever the site URL says.
  // `path` is ours or went through `safeNextPath`, so it can't point to another origin.
  const go = (path: string) =>
    new NextResponse(null, { status: 307, headers: { Location: path, "Cache-Control": "private, no-store" } });

  const jar = await cookies();
  const packed = jar.get(MERGE_COOKIE)?.value;
  // One use: gone whatever happens next.
  jar.set(MERGE_COOKIE, "", { httpOnly: true, path: MERGE_COOKIE_PATH, maxAge: 0 });

  let result;
  try {
    result = await (await getUserAuthDriver()).completeGoogleSignIn(params);
  } catch (error) {
    console.error("Google sign-in callback failed:", error instanceof Error ? error.message : error);
    return go(`/sign-in?error=${SIGN_IN_ERROR_GOOGLE}${next === "/" ? "" : `&next=${encodeURIComponent(next)}`}`);
  }
  if (!result.ok) {
    return go(`/sign-in?error=${SIGN_IN_ERROR_GOOGLE}${next === "/" ? "" : `&next=${encodeURIComponent(next)}`}`);
  }

  const ids = unpackMergeIds(packed);
  let mergePending = false;
  if (ids.length > 0) {
    try {
      await mergeUserFavorites(result.user.userId, ids);
    } catch (error) {
      mergePending = true;
      console.error("Merging the saved properties failed:", error instanceof Error ? error.message : error);
    }
  }

  await setAccountHint({ mergePending });
  return go(next);
};
