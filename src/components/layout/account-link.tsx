"use client";

import { UserRound, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { useAccountSignedIn } from "@/features/favorites/favorites-store";
import { cn } from "@/lib/utils";

/** Pages that are not worth coming back to after signing in. */
const NO_RETURN_PATHS: readonly string[] = ["/sign-in", "/account"];

type AccountLinkProps = {
  /** `icon`: header button. `row`: icon with text (the mobile menu). */
  variant?: "icon" | "row";
  className?: string;
  onNavigate?: () => void;
};

/**
 * Account entry: «Увійти» or «Мій акаунт», the same box both ways. The hint cookie carries no data, so it is a generic
 * user icon; the one with a check mark means signed in. No prefetch: both pages are dynamic and go through the proxy.
 */
export const AccountLink = ({ variant = "icon", className, onNavigate }: AccountLinkProps) => {
  const signedIn = useAccountSignedIn();
  const pathname = usePathname();
  const signInHref = NO_RETURN_PATHS.includes(pathname) ? "/sign-in" : `/sign-in?next=${encodeURIComponent(pathname)}`;
  const href = signedIn ? "/account" : signInHref;
  const label = signedIn ? "Мій акаунт" : "Увійти";
  const icon = variant === "icon";
  const Icon = signedIn ? UserRoundCheck : UserRound;

  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onNavigate}
      aria-label={icon ? label : undefined}
      aria-current={href === pathname ? "page" : undefined}
      className={cn(
        icon
          ? buttonVariants({ variant: "ghost", size: "icon" })
          : "inline-flex min-h-11 items-center gap-2 rounded-control text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {!icon && label}
    </Link>
  );
};
