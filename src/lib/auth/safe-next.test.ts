import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it("keeps same-origin paths with query and hash", () => {
    for (const value of ["/", "/catalog", "/catalog?deal=sell&page=2", "/favorites#top", "/catalog/some-slug-123", "/account"]) {
      expect(safeNextPath(value)).toBe(value);
    }
  });

  it("falls back for other origins and tricks", () => {
    const bad = [
      "//evil.com",
      "///evil.com",
      "/\\evil.com",
      "/\\/evil.com",
      "\\\\evil.com",
      "https://evil.com",
      "http://localhost:3000/x",
      "javascript:alert(1)",
      "data:text/html,x",
      "evil.com",
      "catalog",
      "",
      " /catalog",
      "/catalog ",
      "/a\\b",
      "/a\nb",
      "/a\rb",
      "/a\tb",
      "/a\u0000b",
      "/a\u007fb",
      "/a\u0085b",
    ];
    for (const value of bad) expect(safeNextPath(value)).toBe("/");
  });

  it("rejects the account's own plumbing, with or without a suffix", () => {
    for (const value of ["/auth", "/auth/callback", "/auth/callback?code=x", "/api", "/api/account/favorites", "/sign-in", "/sign-in?next=/x", "/sign-in#x", "/demo", "/demo/google"]) {
      expect(safeNextPath(value)).toBe("/");
    }
  });

  it("does not over-block similar prefixes", () => {
    for (const value of ["/authors", "/apiary", "/sign-in-help", "/demos"]) expect(safeNextPath(value)).toBe(value);
  });

  it("uses the given fallback, and rejects non-strings and long values", () => {
    expect(safeNextPath("//x", "/account")).toBe("/account");
    expect(safeNextPath(undefined, "/account")).toBe("/account");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(["/a"])).toBe("/");
    expect(safeNextPath(`/${"a".repeat(600)}`)).toBe("/");
  });
});
