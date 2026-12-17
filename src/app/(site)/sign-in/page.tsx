import { CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SIGN_IN_PAGE } from "@/constants/inner-pages";
import { SIGN_IN_ERROR_GOOGLE, SIGN_IN_ERROR_MESSAGE } from "@/features/account/account-values";
import { signInWithGoogle } from "@/features/account/actions";
import { CopyLinkButton } from "@/features/account/copy-link-button";
import { GoogleSubmitButton } from "@/features/account/google-submit-button";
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
    <div className="site-container flex justify-center py-10 sm:py-20">
      <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-foreground/10 sm:p-10">
        <div className="flex flex-col gap-3">
          <p className="eyebrow text-brand-text">{SIGN_IN_PAGE.eyebrow}</p>
          <h1 className="text-h1">{SIGN_IN_PAGE.title}</h1>
          <p className="text-lg text-muted-foreground">{SIGN_IN_PAGE.lead}</p>
        </div>

        {failed && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg bg-destructive/10 p-4 text-sm font-medium text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {SIGN_IN_ERROR_MESSAGE}.
          </p>
        )}

        {inApp ? (
          <div className="flex flex-col items-start gap-3 rounded-lg bg-muted p-4">
            <div role="status" className="flex flex-col gap-1">
              <p className="font-semibold">{SIGN_IN_PAGE.inAppTitle}</p>
              <p className="text-sm text-muted-foreground">{SIGN_IN_PAGE.inAppText}</p>
            </div>
            <CopyLinkButton />
          </div>
        ) : (
          <form action={signInWithGoogle} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={safeNext} />
            <SignInMergeField />
            <GoogleSubmitButton />
            <p className="text-sm text-muted-foreground">
              Натискаючи, ви погоджуєтеся з{" "}
              <Link
                href="/privacy"
                className="rounded-control text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Політикою конфіденційності
              </Link>
              .
            </p>
          </form>
        )}

        <p className="border-t border-border pt-6 text-sm text-muted-foreground">{SIGN_IN_PAGE.optional}</p>
      </div>
    </div>
  );
};

export default SignInPage;
