import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/cron/check-cron-secret";
import { runSync } from "@/lib/sync/run-sync";
import { decideSync } from "@/lib/sync/sync-guard";

/** Seconds a serverless host may let a run take (Next route config, ignored by a plain Node server). */
export const maxDuration = 300;

/** A run can outlast the schedule (the first one geocodes every address): never two at once in this process. */
let running = false;

/**
 * Plektan sync inside the app, for the host cron of a production server (`?full=1` also hides vanished properties).
 * Without a Plektan key nothing is written: fixtures only come from `pnpm sync --fixtures`.
 */
export const POST = async (request: Request) => {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const decision = decideSync({
    apiKey: process.env.PLEKTAN_API_KEY,
    fixtures: false,
  });
  if (decision.action !== "run") {
    return NextResponse.json({ status: "skipped", reason: "PLEKTAN_API_KEY is empty" });
  }
  if (running) return NextResponse.json({ error: "a sync is already running" }, { status: 409 });

  running = true;
  try {
    const mode = new URL(request.url).searchParams.get("full") === "1" ? "full" : "incremental";
    const result = await runSync({ mode });
    if (result.status === "skipped") return NextResponse.json(result);
    for (const tag of result.tags) revalidateTag(tag, { expire: 0 });
    const ok = result.summary.failed === 0 && !result.summary.hideBlocked;
    return NextResponse.json({ status: "done", summary: result.summary }, { status: ok ? 200 : 500 });
  } catch (error) {
    console.error(`[sync] run failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return NextResponse.json({ error: "sync failed" }, { status: 500 });
  } finally {
    running = false;
  }
};
