"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { buttonVariants } from "@/components/ui/button";
import { favoritesLinkLabel } from "@/features/favorites/favorites-label";
import { syncAccountState, useFavorites } from "@/features/favorites/favorites-store";
import { cn } from "@/lib/utils";

/** Header heart with a count badge. The count is client-only; the badge overlays the icon, so nothing shifts. */
export const FavoritesLink = ({ className }: { className?: string }) => {
  const count = useFavorites().length;
  const pathname = usePathname();
  const syncedPath = useRef(pathname);

  // Signing out ends in a client-side redirect, with no page load to re-read the cookies on.
  useEffect(() => {
    if (syncedPath.current === pathname) return;
    syncedPath.current = pathname;
    syncAccountState();
  }, [pathname]);

  return (
    <Link
      href="/favorites"
      aria-label={favoritesLinkLabel(count)}
      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative", className)}
    >
      <Heart aria-hidden="true" className={cn(count > 0 && "fill-current text-brand on-hero:text-brand-on-ink")} />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0 -right-1 flex h-5 min-w-5 items-center justify-center rounded-control bg-foreground px-1 text-xs font-semibold text-background tabular-nums ring-2 ring-background on-hero:bg-on-scrim on-hero:text-ink on-hero:ring-ink"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
};
