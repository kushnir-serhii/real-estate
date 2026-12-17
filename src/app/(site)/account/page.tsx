import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { signOut, signOutEverywhere } from "@/features/account/actions";
import { DeleteAccountForm } from "@/features/account/delete-account-form";
import { objectsCount } from "@/features/favorites/favorites-label";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { getUserSession } from "@/lib/auth/user-session";
import { listUserFavorites } from "@/lib/db/user-favorites";

export const metadata: Metadata = {
  title: "Мій акаунт",
  robots: { index: false, follow: false },
};

/**
 * `/account` (spec 019): name and email from Google (read-only), a link to the saved properties with their count, and the
 * sign-out / delete actions. The proxy already sends anonymous visitors to `/sign-in`; the page checks the session
 * itself too (a demo cookie signed out everywhere still passes the proxy, which can't see the in-memory version).
 */
const AccountPage = async () => {
  if (!isAccountsEnabled()) notFound();
  const session = await getUserSession();
  if (session.state !== "user") redirect("/sign-in?next=%2Faccount");

  // `null` (demo only): this process has no record of the list yet; the count is simply left out.
  let favoritesCount: number | null = null;
  try {
    favoritesCount = (await listUserFavorites(session.userId))?.length ?? null;
  } catch {
    favoritesCount = null;
  }

  return (
    <div className="site-container py-12 sm:py-20">
      <h1 className="text-h1">Мій акаунт</h1>
      <dl className="mt-6 grid max-w-prose gap-2">
        <div>
          <dt className="text-sm text-muted-foreground">Ім&apos;я</dt>
          <dd>{session.name || "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Email</dt>
          <dd className="break-all">{session.email || "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Спосіб входу</dt>
          <dd>Увійшли через Google</dd>
        </div>
      </dl>

      <p className="mt-6">
        <Link href="/favorites" className="underline underline-offset-4">
          Обране
        </Link>
        {favoritesCount !== null && <span className="tabular-nums"> · {objectsCount(favoritesCount)}</span>}
      </p>

      <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row">
        <form action={signOut}>
          <Button type="submit" variant="outline">
            Вийти
          </Button>
        </form>
        <form action={signOutEverywhere}>
          <Button type="submit" variant="outline">
            Вийти на всіх пристроях
          </Button>
        </form>
      </div>

      <section className="mt-12" aria-labelledby="delete-account">
        <h2 id="delete-account" className="text-h3">
          Видалити акаунт
        </h2>
        <p className="mt-2 mb-4 max-w-prose text-muted-foreground">
          Акаунт і збережене обране буде видалено назавжди. Заявки, які ви надсилали, залишаться в агентства.
        </p>
        <DeleteAccountForm />
      </section>
    </div>
  );
};

export default AccountPage;
