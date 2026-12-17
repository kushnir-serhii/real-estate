import { describe, expect, it } from "vitest";

import { isSameOriginRequest } from "./same-origin";

const request = (headers: Record<string, string>) => new Request("http://10.0.0.5:3000/api/x", { method: "POST", headers });

describe("isSameOriginRequest", () => {
  it("compares with the host the browser used, not the internal address behind a proxy", () => {
    expect(isSameOriginRequest(request({ origin: "https://site.example", host: "site.example" }))).toBe(true);
    expect(isSameOriginRequest(request({ origin: "https://site.example", host: "10.0.0.5:3000", "x-forwarded-host": "site.example" }))).toBe(true);
    expect(isSameOriginRequest(request({ origin: "http://10.0.0.5:3000" }))).toBe(true);
  });

  it("refuses foreign, opaque and malformed origins; passes a request without one", () => {
    expect(isSameOriginRequest(request({ origin: "https://evil.example", host: "site.example" }))).toBe(false);
    expect(isSameOriginRequest(request({ origin: "https://site.example.evil.example", host: "site.example" }))).toBe(false);
    expect(isSameOriginRequest(request({ origin: "null", host: "site.example" }))).toBe(false);
    expect(isSameOriginRequest(request({ origin: "nonsense", host: "site.example" }))).toBe(false);
    expect(isSameOriginRequest(request({ host: "site.example" }))).toBe(true);
  });
});
