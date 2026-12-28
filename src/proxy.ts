import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/auth/account-proxy";

export const proxy = (request: NextRequest) => updateSession(request);

// Public pages are deliberately not here: they never read cookies, so they stay static / ISR. `/admin` is Payload's.
export const config = {
  matcher: ["/account/:path*", "/auth/:path*", "/sign-in", "/api/account/:path*"],
};
