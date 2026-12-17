"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

/** «Скопіювати посилання» of the in-app-browser notice: copies this page's address so it can be pasted into a real browser. */
export const CopyLinkButton = () => {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <Button type="button" variant="outline" onClick={copy}>
        Скопіювати посилання
      </Button>
      <span role="status" className="text-sm text-muted-foreground">
        {state === "copied" ? "Посилання скопійовано" : state === "failed" ? "Не вдалося скопіювати. Виділіть адресу в рядку браузера вручну." : ""}
      </span>
    </>
  );
};
