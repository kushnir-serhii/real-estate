import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export const proxy = (request: NextRequest) => updateSession(request);

// Public pages are deliberately not here: they never read cookies, so they stay static / ISR.
export const config = {
  matcher: ["/admin/:path*", "/account/:path*", "/auth/:path*", "/sign-in", "/api/account/:path*"],
};
