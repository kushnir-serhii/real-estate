import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { DEMO_GOOGLE_CODE } from "@/lib/auth/drivers/demo";
import { safeNextPath } from "@/lib/auth/safe-next";
import { isDemoMode } from "@/lib/data-driver";
import { DEMO_VISITOR } from "@/lib/demo/visitor-session";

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
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10 sm:p-10">
        <div className="flex flex-col items-start gap-3">
          <p className="eyebrow rounded-control border border-dashed border-control px-2.5 py-1.5 text-brand-text">
            Демо-режим
          </p>
          <h1 className="text-h2">Вхід через Google</h1>
          <p className="text-muted-foreground">
            Це заміна вікна Google: справжній вхід не відбувається, дані тестові, у Google нічого не надсилається.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-lg bg-muted p-4">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <UserRound className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{DEMO_VISITOR.name}</p>
            <p className="text-sm wrap-anywhere text-muted-foreground">{DEMO_VISITOR.email}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <a href={proceed} className={buttonVariants({ size: "lg" })}>
            Продовжити як {DEMO_VISITOR.name}
          </a>
          <a href={cancel} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Скасувати
          </a>
        </div>
      </div>
    </main>
  );
};

export default DemoGooglePage;
