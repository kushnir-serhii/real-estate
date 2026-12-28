import { describe, expect, it } from "vitest";
import { decideSync } from "./sync-guard";

describe("decideSync", () => {
  it("refuses with code 1 without a key", () => {
    expect(decideSync({ apiKey: "  ", fixtures: false })).toMatchObject({ action: "stop", code: 1 });
    expect(decideSync({ apiKey: undefined, fixtures: false })).toMatchObject({ action: "stop", code: 1 });
  });

  it("runs fixtures on purpose without a key", () => {
    expect(decideSync({ apiKey: "", fixtures: true })).toEqual({ action: "run" });
  });

  it("rejects --fixtures with a key (code 2)", () => {
    expect(decideSync({ apiKey: "k", fixtures: true })).toMatchObject({ action: "stop", code: 2 });
  });

  it("runs with a key", () => {
    expect(decideSync({ apiKey: "k", fixtures: false })).toEqual({ action: "run" });
  });
});
