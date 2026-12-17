"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { FAVORITES_PAGE } from "@/constants/inner-pages";
import { cn } from "@/lib/utils";
import { useAccountSignedIn, useHydrated } from "./favorites-store";

/**
 * Soft sign-in prompt above the list, for anonymous visitors only. It is in the static HTML, so nothing shifts for them;
 * for a signed-in visitor `html[data-account]` (set before first paint) hides it until the store takes over.
 */
export const FavoritesSignInPrompt = () => {
  const hydrated = useHydrated();
  const signedIn = useAccountSignedIn();
  if (signedIn) return null;

  return (
    <aside
      aria-label="Вхід"
      className={cn(
        "mb-8 flex flex-col items-start gap-4 rounded-2xl bg-card p-5 text-card-foreground ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6",
        !hydrated && "[html[data-account]_&]:hidden",
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{FAVORITES_PAGE.signInPrompt}</p>
        <p className="text-sm text-muted-foreground">{FAVORITES_PAGE.signInNote}</p>
      </div>
      <Link href="/sign-in?next=/favorites" prefetch={false} className={buttonVariants({ variant: "outline" })}>
        {FAVORITES_PAGE.signInAction}
      </Link>
    </aside>
  );
};
