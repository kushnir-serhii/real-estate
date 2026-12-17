import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { DEMO_GOOGLE_CODE } from "@/lib/auth/drivers/demo";
import { safeNextPath } from "@/lib/auth/safe-next";
import { isDemoMode } from "@/lib/data-driver";
import { DEMO_VISITOR } from "@/lib/demo/visitor-session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Демо-вхід через Google",
  robots: { index: false, follow: false },
};

type DemoGooglePageProps = { searchParams: Promise<{ next?: string | string[]; state?: string | string[] }> };

/**
 * The stand-in for Google's account picker on the demo driver (spec 019): 404 anywhere else. Two plain `<a>` links
 * back to `/auth/callback`: a full page load like the real Google round-trip, and it works with JS off. The `state` nonce comes from the sign-in action (it is also in a cookie
 * the callback compares), the page only forwards it.
 */
const DemoGooglePage = async ({ searchParams }: DemoGooglePageProps) => {
  if (!isDemoMode() || !isAccountsEnabled()) notFound();

  const { next, state } = await searchParams;
  const params = new URLSearchParams({ next: safeNextPath(typeof next === "string" ? next : undefined), state: typeof state === "string" ? state : "" });
  const proceed = `/auth/callback?${new URLSearchParams({ code: DEMO_GOOGLE_CODE, ...Object.fromEntries(params) })}`;
  const cancel = `/auth/callback?${new URLSearchParams({ error: "access_denied", ...Object.fromEntries(params) })}`;

  return (
    <main className="site-container py-12 sm:py-20">
      <h1 className="text-h2">Демонстраційний вхід через Google</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">
        Це заміна вікна Google для демо-режиму: справжній вхід не відбувається, дані тестові.
      </p>
      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row">
        <a href={proceed} className={cn(buttonVariants({ size: "lg" }))}>
          Продовжити як {DEMO_VISITOR.name}
        </a>
        <a href={cancel} className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
          Скасувати
        </a>
      </div>
    </main>
  );
};

export default DemoGooglePage;
