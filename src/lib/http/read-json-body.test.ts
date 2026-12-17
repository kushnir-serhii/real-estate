import { describe, expect, it } from "vitest";

import { readJsonBody } from "./read-json-body";

const post = (body: BodyInit | null, headers?: HeadersInit) =>
  new Request("http://localhost/api", { method: "POST", body, headers });

/** A body without `Content-Length`, in chunks. */
const streamed = (chunks: Uint8Array<ArrayBuffer>[]) => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  const init: RequestInit & { duplex: "half" } = { method: "POST", body, duplex: "half" };
  return new Request("http://localhost/api", init);
};

describe("readJsonBody", () => {
  it("parses a body within the limit", async () => {
    expect(await readJsonBody(post('{"a":1}'), 100)).toEqual({ ok: true, json: { a: 1 } });
  });

  it("keeps characters split between chunks", async () => {
    const bytes = new TextEncoder().encode('"Київ"');
    const request = streamed([bytes.slice(0, 2), bytes.slice(2)]);
    expect(await readJsonBody(request, 100)).toEqual({ ok: true, json: "Київ" });
  });

  it("refuses a declared oversized body", async () => {
    expect(await readJsonBody(post("{}", { "content-length": "101" }), 100)).toEqual({ ok: false, status: 413 });
  });

  it("refuses an oversized body that declares no length", async () => {
    const chunk = new Uint8Array(60).fill(32);
    expect(await readJsonBody(streamed([chunk, chunk]), 100)).toEqual({ ok: false, status: 413 });
  });

  it("answers 400 to bad JSON and to an empty body", async () => {
    expect(await readJsonBody(post("{oops"), 100)).toEqual({ ok: false, status: 400 });
    expect(await readJsonBody(post(null), 100)).toEqual({ ok: false, status: 400 });
  });
});
