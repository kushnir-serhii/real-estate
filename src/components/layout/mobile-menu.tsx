"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, Phone } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AccountLink } from "@/components/layout/account-link";
import { Logo } from "@/components/layout/logo";
import { MessengerLinks } from "@/components/layout/messenger-links";
import { NavLink } from "@/components/layout/nav-link";
import {
  CTA_LINK,
  HEADER_ICON_CLASS,
  NAV_LINKS,
} from "@/components/layout/nav-config";
import { ThemeToggle } from "@/components/theme-toggle";
import { CONTACTS } from "@/constants/contacts";

type MobileMenuProps = {
  /** Visitor accounts are on: show the account entry (on phones the header has no room for it). */
  accounts: boolean;
};

export const MobileMenu = ({ accounts }: MobileMenuProps) => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Відкрити меню"
          className={HEADER_ICON_CLASS}
        >
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="gap-6 overflow-y-auto data-[side=right]:w-full"
      >
        <SheetHeader>
          <Logo alwaysShowName onNavigate={close} className="self-start" />
          <SheetTitle className="sr-only">Меню</SheetTitle>
          <SheetDescription className="sr-only">
            Навігація по сайту та контакти
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="Основна навігація" className="px-4">
          <ul className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <NavLink
                  href={link.href}
                  activePath={link.activePath}
                  onNavigate={close}
                  className="min-h-14 px-0 text-2xl font-semibold after:inset-x-0 after:bottom-2"
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-4 px-4">
          <Button asChild variant="brand" size="lg">
            <Link href={CTA_LINK.href} onClick={close}>
              {CTA_LINK.label}
              <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
          <a
            href={CONTACTS.phone.href}
            className="inline-flex min-h-11 items-center gap-2 rounded-control text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Phone className="size-4" aria-hidden="true" />
            <span className="tabular-nums">{CONTACTS.phone.display}</span>
          </a>
          {accounts && <AccountLink variant="row" onNavigate={close} className="sm:hidden" />}
          <MessengerLinks />
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t p-4">
          <span className="text-sm text-muted-foreground">Тема оформлення</span>
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
};
