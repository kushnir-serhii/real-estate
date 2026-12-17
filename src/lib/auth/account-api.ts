import "server-only";
import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/http/same-origin";
import { isAccountsEnabled } from "./accounts";
import { getUserSession } from "./user-session";

/** Shared by the `/api/account/*` route handlers (spec 019): the answers are per visitor, so never cached anywhere. */
export const accountJson = (body: unknown, status = 200): NextResponse =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export type AccountGuard = { ok: true; userId: string } | { ok: false; response: NextResponse };

/**
 * 404 when accounts are off, 403 for a write from another origin, 401 for an anonymous caller; otherwise the visitor's id.
 * Reads pass `write: false` (GET carries no side effects, so no origin check).
 */
export const guardAccountApi = async (request: Request, { write }: { write: boolean }): Promise<AccountGuard> => {
  if (!isAccountsEnabled()) return { ok: false, response: new NextResponse(null, { status: 404 }) };
  if (write && !isSameOriginRequest(request)) return { ok: false, response: accountJson({ error: "forbidden" }, 403) };
  const session = await getUserSession();
  if (session.state !== "user") return { ok: false, response: accountJson({ error: "unauthorized" }, 401) };
  return { ok: true, userId: session.userId };
};
