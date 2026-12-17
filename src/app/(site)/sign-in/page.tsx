import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { SIGN_IN_ERROR_GOOGLE, SIGN_IN_ERROR_MESSAGE } from "@/features/account/account-values";
import { signInWithGoogle } from "@/features/account/actions";
import { CopyLinkButton } from "@/features/account/copy-link-button";
import { SignInMergeField } from "@/features/account/sign-in-merge-field";
import { isAccountsEnabled } from "@/lib/auth/accounts";
import { isInAppBrowser } from "@/lib/auth/in-app-browser";
import { safeNextPath } from "@/lib/auth/safe-next";

export const metadata: Metadata = {
  title: "Вхід",
  robots: { index: false, follow: false },
};

type SignInPageProps = { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> };

/**
 * `/sign-in` (spec 019): one «Увійти через Google» button (a plain form, works with JS off), the error line for a cancelled
 * or failed round-trip, and instead of the button a notice in an in-app browser (Google refuses OAuth there).
 * A visitor who is already signed in never gets here: the proxy sends them to `next` or `/account`.
 */
const SignInPage = async ({ searchParams }: SignInPageProps) => {
  if (!isAccountsEnabled()) notFound();

  const { next, error } = await searchParams;
  const safeNext = safeNextPath(typeof next === "string" ? next : undefined);
  const failed = error === SIGN_IN_ERROR_GOOGLE;
  const inApp = isInAppBrowser((await headers()).get("user-agent"));

  return (
    <div className="site-container py-12 sm:py-20">
      <h1 className="text-h1">Вхід</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">Увійдіть, щоб обране було на всіх ваших пристроях.</p>

      {failed && (
        <p role="alert" className="mt-6 max-w-prose text-destructive">
          {SIGN_IN_ERROR_MESSAGE}.
        </p>
      )}

      {inApp ? (
        <div className="mt-6 flex max-w-prose flex-col items-start gap-3">
          <p role="status">Відкрийте сайт у звичайному браузері, щоб увійти через Google.</p>
          <CopyLinkButton />
        </div>
      ) : (
        <form action={signInWithGoogle} className="mt-6 flex max-w-prose flex-col items-start gap-3">
          <input type="hidden" name="next" value={safeNext} />
          <SignInMergeField />
          <Button type="submit" size="lg">
            Увійти через Google
          </Button>
          <p className="text-sm text-muted-foreground">
            Натискаючи, ви погоджуєтеся з{" "}
            <Link href="/privacy" className="underline underline-offset-4">
              Політикою конфіденційності
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  );
};

export default SignInPage;
