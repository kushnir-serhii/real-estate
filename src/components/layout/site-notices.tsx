"use client";

import { X } from "lucide-react";
import { useState } from "react";

import { useAccountDeletedNotice, useFavoritesNotice } from "@/features/favorites/favorites-store";

const ACCOUNT_DELETED = "Акаунт видалено";

/**
 * Site-wide notices: a failed save of a favourite and «Акаунт видалено» after deleting the account. The live region is
 * always in the page (otherwise the first message is not announced); `key` makes a repeated message a new node.
 */
export const SiteNotices = () => {
  const saveNotice = useFavoritesNotice();
  const deleted = useAccountDeletedNotice();
  const [closed, setClosed] = useState<string | null>(null);

  const key = saveNotice ? `save-${saveNotice.seq}` : deleted ? "deleted" : null;
  const message = key === closed ? null : (saveNotice?.message ?? (deleted ? ACCOUNT_DELETED : null));

  return (
    <div className="pointer-events-none fixed z-40 flex site-notice chat-launcher-bottom">
      <div
        className={
          message
            ? "pointer-events-auto flex min-h-chat-button items-center gap-1 rounded-lg bg-ink py-1.5 pr-1.5 pl-4 text-on-ink shadow-float ring-1 ring-ink-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2"
            : undefined
        }
      >
        {/* aria-live is explicit: an open dialog hides the rest of the page from screen readers except `[aria-live]` */}
        <p role="status" aria-live="polite" className="text-sm font-medium">
          {message && <span key={key}>{message}</span>}
        </p>
        {message && (
          <button
            type="button"
            aria-label="Закрити повідомлення"
            onClick={() => setClosed(key)}
            className="flex size-11 shrink-0 items-center justify-center rounded-control outline-none hover:bg-on-ink/10 focus-visible:ring-3 focus-visible:ring-brand-on-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
