import { Heart, LogOut, MonitorSmartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ACCOUNT_PAGE } from "@/constants/inner-pages";
import { AccountFavoritesCount } from "@/features/account/account-favorites-count";
import { signOut, signOutEverywhere } from "@/features/account/actions";
import { DeleteAccount } from "@/features/account/delete-account";
import { SignOutSubmitButton } from "@/features/account/sign-out-submit-button";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { SESSION_ENDED_PARAM } from "@/lib/auth/safe-next";
import { getUserSession } from "@/lib/auth/user-session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Мій акаунт",
  robots: { index: false, follow: false },
};

const CARD = "flex flex-col gap-5 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10 sm:p-8";

/**
 * `/account` (spec 019): name and email from Google (read-only), a link to the saved properties with their count, and the
 * sign-out / delete actions. The proxy already sends anonymous visitors to `/sign-in`; the page checks the session
 * itself too (a demo cookie signed out everywhere still passes the proxy, which can't see the in-memory version).
 *
 * No `loading.tsx` on purpose: its streamed content is swapped in by a script, so with JS off the page would stay a
 * skeleton and the account could not be deleted. Only the favourites query streams.
 */
const AccountPage = async () => {
  if (!isAccountsEnabled()) notFound();
  const session = await getUserSession();
  if (session.state !== "user") redirect(`/sign-in?next=%2Faccount&${SESSION_ENDED_PARAM}=1`);

  const details = [
    { label: ACCOUNT_PAGE.name, value: session.name || "—" },
    { label: ACCOUNT_PAGE.email, value: session.email || "—" },
    { label: ACCOUNT_PAGE.method, value: ACCOUNT_PAGE.methodValue },
  ];

  return (
    <div>
      <PageHeader eyebrow={ACCOUNT_PAGE.eyebrow} title={ACCOUNT_PAGE.title} />
      <div className="site-container grid gap-6 pb-16 sm:pb-24 lg:grid-cols-2 lg:gap-8">
        <section aria-labelledby="account-profile" className={CARD}>
          <h2 id="account-profile" className="text-h3">
            {ACCOUNT_PAGE.profileTitle}
          </h2>
          <dl className="flex flex-col gap-5">
            {details.map(({ label, value }) => (
              <div key={label} className="flex flex-col gap-1.5">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="account-favorites" className={CARD}>
          <h2 id="account-favorites" className="text-h3">
            {ACCOUNT_PAGE.favoritesTitle}
          </h2>
          <Suspense fallback={<Skeleton className="nojs-hide h-6 w-32 rounded-control" />}>
            <AccountFavoritesCount userId={session.userId} />
          </Suspense>
          <p className="max-w-prose text-muted-foreground">{ACCOUNT_PAGE.favoritesText}</p>
          <Link href="/favorites" className={cn(buttonVariants(), "mt-auto w-full sm:w-auto sm:self-start")}>
            <Heart aria-hidden="true" />
            {ACCOUNT_PAGE.favoritesAction}
          </Link>
        </section>

        <section aria-labelledby="account-sessions" className={CARD}>
          <h2 id="account-sessions" className="text-h3">
            {ACCOUNT_PAGE.sessionsTitle}
          </h2>
          <p className="max-w-prose text-muted-foreground">{ACCOUNT_PAGE.sessionsText}</p>
          <div className="mt-auto flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <form action={signOut}>
              <SignOutSubmitButton icon={<LogOut aria-hidden="true" />}>Вийти</SignOutSubmitButton>
            </form>
            <form action={signOutEverywhere}>
              <SignOutSubmitButton icon={<MonitorSmartphone aria-hidden="true" />}>
                Вийти на всіх пристроях
              </SignOutSubmitButton>
            </form>
          </div>
        </section>

        <section aria-labelledby="account-delete" className={CARD}>
          <h2 id="account-delete" className="text-h3">
            {ACCOUNT_PAGE.deleteTitle}
          </h2>
          <p className="max-w-prose text-muted-foreground">{ACCOUNT_PAGE.deleteText}</p>
          <div className="mt-auto">
            <DeleteAccount />
          </div>
        </section>
      </div>
    </div>
  );
};

export default AccountPage;
