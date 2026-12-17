"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";

import { SIGN_IN_PAGE } from "@/constants/inner-pages";
import { GoogleMark } from "./google-mark";

/** The submit button of the sign-in form, by Google's guidelines (white in both themes). Without JS it is a plain submit. */
export const GoogleSubmitButton = () => {
  const { pending } = useFormStatus();

  // «Back» from Google can restore this page from the browser's memory with the button still pending: start afresh.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-control border border-google-button-border bg-google-button px-4 text-base font-medium text-google-button-foreground transition-[background-color,box-shadow] duration-(--duration-base) ease-out-soft outline-none hover:bg-[color-mix(in_oklch,var(--google-button),var(--google-button-foreground)_5%)] hover:shadow-md hover:shadow-foreground/10 focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none"
    >
      {pending ? (
        <LoaderCircle className="size-5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
      ) : (
        <GoogleMark className="size-5 shrink-0" />
      )}
      <span aria-live="polite">{pending ? SIGN_IN_PAGE.pending : SIGN_IN_PAGE.submit}</span>
    </button>
  );
};
