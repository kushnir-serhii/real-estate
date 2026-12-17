import { describe, expect, it } from "vitest";
import { resolveAccountsMode } from "./accounts-mode";

describe("resolveAccountsMode", () => {
  it("empty: on in the demo driver, off on supabase until it is set", () => {
    expect(resolveAccountsMode(undefined, true)).toBe("google");
    expect(resolveAccountsMode("", true)).toBe("google");
    expect(resolveAccountsMode("  ", true)).toBe("google");
    expect(resolveAccountsMode(undefined, false)).toBe("off");
    expect(resolveAccountsMode("", false)).toBe("off");
  });

  it("an explicit value wins on both drivers", () => {
    expect(resolveAccountsMode("google", false)).toBe("google");
    expect(resolveAccountsMode(" google ", false)).toBe("google");
    expect(resolveAccountsMode("off", true)).toBe("off");
    expect(resolveAccountsMode("off", false)).toBe("off");
  });

  it("an invalid value fails loudly", () => {
    expect(() => resolveAccountsMode("on", true)).toThrow(/NEXT_PUBLIC_ACCOUNTS/);
    expect(() => resolveAccountsMode("Google", false)).toThrow();
  });
});
