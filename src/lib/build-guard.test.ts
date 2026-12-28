import { describe, expect, it } from "vitest";

import { assertBuildEnv, demoBuildWarnings } from "./build-guard";

const POSTGRES_ENV = {
  DATABASE_URL: "postgres://localhost/db",
  PAYLOAD_SECRET: "a-long-enough-secret-for-the-build-guard",
  NEXT_PUBLIC_SITE_URL: "https://diplomathall.example",
};

describe("assertBuildEnv", () => {
  it("passes on the demo with no env at all", () => {
    expect(assertBuildEnv({})).toBe(true);
  });

  it("passes on Postgres with its secret and site URL, or a local build", () => {
    expect(assertBuildEnv(POSTGRES_ENV)).toBe(false);
    expect(assertBuildEnv({ ...POSTGRES_ENV, NEXT_PUBLIC_SITE_URL: "", SEO_ALLOW_LOCALHOST: "1" })).toBe(false);
  });

  it("fails on Postgres without the secret or the site URL", () => {
    expect(() => assertBuildEnv({ ...POSTGRES_ENV, PAYLOAD_SECRET: "" })).toThrow(/PAYLOAD_SECRET/);
    expect(() => assertBuildEnv({ ...POSTGRES_ENV, NEXT_PUBLIC_SITE_URL: "" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("warns about a missing site URL on a demo build only when it matters", () => {
    expect(demoBuildWarnings({})).toHaveLength(1);
    expect(demoBuildWarnings({ NEXT_PUBLIC_SITE_URL: "nope" })).toHaveLength(1);
    expect(demoBuildWarnings({ NEXT_PUBLIC_SITE_URL: "https://diplomathall.example" })).toEqual([]);
    expect(demoBuildWarnings({ VERCEL_PROJECT_PRODUCTION_URL: "demo.vercel.app" })).toEqual([]);
    expect(demoBuildWarnings({ SEO_ALLOW_LOCALHOST: "1" })).toEqual([]);
  });
});
