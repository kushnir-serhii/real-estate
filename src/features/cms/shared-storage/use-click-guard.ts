"use client";

import { useEffect, useRef } from "react";

// A click we replay after «Видалити» passes every guard once.
const replaying = new WeakSet<HTMLElement>();

type ClickGuardOptions = {
  /** Off = no listener at all (no `APP_ENV=development`). */
  enabled: boolean;
  /** The Payload control this guard owns, if the click landed on it. */
  match: (target: Element) => HTMLElement | null;
  /** `true` = let the click through. */
  guard: (control: HTMLElement) => Promise<boolean>;
};

/**
 * Holds a click on one of Payload's own controls (no slot replaces them) until `guard` answers, then replays it, so
 * Payload's code does the work as always. Capture phase on `window`: it runs before React's listeners.
 */
export const useClickGuard = ({ enabled, match, guard }: ClickGuardOptions) => {
  const matchRef = useRef(match);
  const guardRef = useRef(guard);
  useEffect(() => {
    matchRef.current = match;
    guardRef.current = guard;
  });

  useEffect(() => {
    if (!enabled) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const control = matchRef.current(event.target);
      if (!control) return;
      if (replaying.has(control)) {
        replaying.delete(control);
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      void guardRef.current(control).then((allowed) => {
        if (!allowed || !control.isConnected) return;
        replaying.add(control);
        control.click();
      });
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [enabled]);
};
