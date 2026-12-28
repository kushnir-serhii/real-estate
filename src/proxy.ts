import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/auth/account-proxy";
import { refusalFor } from "@/lib/origin-lock/guard-request";

/** The visitor-account routes: the only ones that read the session here. */
const isAccountRoute = (pathname: string) =>
  pathname === "/sign-in" ||
  ["/account", "/auth", "/api/account"].some((base) => pathname === base || pathname.startsWith(`${base}/`));

export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  if (await refusalFor(request, pathname)) {
    return new NextResponse("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  // Public pages never read cookies here, so they stay static / ISR.
  return isAccountRoute(pathname) ? updateSession(request) : NextResponse.next();
};

// Every request, static files included: the origin lock must not have a hole. Both checks are off without their env.
export const config = { matcher: ["/:path*"] };
