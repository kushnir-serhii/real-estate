import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/auth/require-staff";
import { isDemoMode } from "@/lib/data-driver";
import { CACHE_TAGS } from "@/lib/db/cache-tags";
import { getCms } from "@/lib/db/payload/client";
import { isSameOriginRequest } from "@/lib/http/same-origin";
import { resetDemoDatabase } from "@/payload/reset-demo";

/** «Скинути демо-дані»: staff only, SQLite demo only (404 on Postgres). */
export const POST = async (request: Request) => {
  if (!isDemoMode()) return new NextResponse(null, { status: 404 });

  // Same-origin only: the cookie is SameSite=Lax, but a cross-site POST must not wipe the demo either.
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ ok: false, error: "Запит відхилено." }, { status: 403 });
  }
  if (!(await getStaffUser(request.headers))) {
    return NextResponse.json({ ok: false, error: "Потрібно увійти" }, { status: 401 });
  }

  await resetDemoDatabase(await getCms());
  for (const tag of Object.values(CACHE_TAGS)) revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
};
