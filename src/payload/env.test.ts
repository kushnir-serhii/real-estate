import { describe, expect, it, vi } from "vitest";

import { assertBuildEnv } from "../lib/build-guard";
import { getDatabaseUrl, getPayloadSecret, isDevelopmentAppEnv } from "./env";

describe("Payload env", () => {
  it("treats an empty DATABASE_URL as the SQLite demo", () => {
    expect(getDatabaseUrl({ DATABASE_URL: "  " })).toBeNull();
    expect(getDatabaseUrl({ DATABASE_URL: "postgres://db" })).toBe("postgres://db");
  });

  it("falls back to a dev secret only without a database", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getPayloadSecret({})).not.toBe("");
    expect(getPayloadSecret({ PAYLOAD_SECRET: "own" })).toBe("own");
    expect(() => getPayloadSecret({ DATABASE_URL: "postgres://db" })).toThrow("PAYLOAD_SECRET");
    warn.mockRestore();
  });

  it("fails a production build on Postgres without PAYLOAD_SECRET", () => {
    expect(() => assertBuildEnv({ DATABASE_URL: "postgres://db" })).toThrow("PAYLOAD_SECRET");
    expect(assertBuildEnv({ DATABASE_URL: "postgres://db", PAYLOAD_SECRET: "own", SEO_ALLOW_LOCALHOST: "1" })).toBe(false);
  });

  it("turns on the shared-storage warning only for APP_ENV=development", () => {
    expect(isDevelopmentAppEnv({ APP_ENV: "development" })).toBe(true);
    expect(isDevelopmentAppEnv({ APP_ENV: " Development " })).toBe(true);
    expect(isDevelopmentAppEnv({})).toBe(false);
    expect(isDevelopmentAppEnv({ APP_ENV: "" })).toBe(false);
    expect(isDevelopmentAppEnv({ APP_ENV: "production" })).toBe(false);
    expect(isDevelopmentAppEnv({ APP_ENV: "dev" })).toBe(false);
  });
});
