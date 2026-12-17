import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** These rules have no utility class in the markup, so losing them breaks the look without any error (it happened once). */
describe("globals.css keeps the rules nothing else would miss", () => {
  it.each([
    ["page background and text colour", /body\s*\{\s*@apply bg-background text-foreground/],
    ["default border colour", /\*\s*\{\s*@apply border-border/],
    ["pointer cursor on controls", /button:not\(:disabled\),[^}]*cursor: pointer/],
    ["one deal tab panel at a time", /\.deal-tabs \[data-deal-panel\]\s*\{\s*display: none/],
    ["navigation progress bar", /\.nav-progress\s*\{/],
    ["global reduced motion", /prefers-reduced-motion: reduce\)\s*\{\s*\*,/],
  ])("%s", (_name, rule) => {
    expect(css).toMatch(rule);
  });
});
