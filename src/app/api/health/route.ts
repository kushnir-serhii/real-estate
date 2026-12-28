import { NextResponse } from "next/server";

import { isDatabaseUp } from "@/lib/db/health";

export const dynamic = "force-dynamic";

/** For the uptime check (spec 023) and the container health check: open to anyone, says only up or down. */
export const GET = async () => {
  const ok = await isDatabaseUp();
  return NextResponse.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
};
