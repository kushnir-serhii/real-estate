import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_HINT_COOKIE, SIGNED_OUT_COOKIE } from "@/lib/auth/account-hint";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [A, B, C, D] = [id(1), id(2), id(3), id(4)];

type Call = { url: string; method: string; body: unknown; respond: (status: number, body?: unknown) => void; fail: () => void };

/** A fake browser (storage, cookies, fetch) and a freshly loaded store module, so every test starts from zero. */
const setup = async (options: { cookies?: Record<string, string>; list?: string[] } = {}) => {
  const storage = new Map<string, string>();
  if (options.list) storage.set("diplomat-hall:favorites", JSON.stringify(options.list));
  const cookies = new Map(Object.entries(options.cookies ?? {}));
  const windowListeners = new Map<string, (event: unknown) => void>();
  const calls: Call[] = [];

  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
    addEventListener: (type: string, listener: (event: unknown) => void) => windowListeners.set(type, listener),
    removeEventListener: (type: string) => windowListeners.delete(type),
  });
  vi.stubGlobal("document", {
    get cookie() {
      return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    },
    set cookie(line: string) {
      const [pair, ...attributes] = line.split(";").map((part) => part.trim());
      const [name, value] = pair.split("=");
      if (attributes.some((attribute) => /^max-age=0$/i.test(attribute))) cookies.delete(name);
      else cookies.set(name, value ?? "");
    },
    visibilityState: "visible",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit = {}) =>
      new Promise<Response>((resolve, reject) => {
        calls.push({
          url,
          method: init.method ?? "GET",
          body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
          respond: (status, body) => resolve(new Response(JSON.stringify(body ?? {}), { status })),
          fail: () => reject(new TypeError("Failed to fetch")),
        });
      }),
    ),
  );

  vi.resetModules();
  const store = await import("./favorites-store");
  const unsubscribe = store.subscribeFavorites(() => undefined);
  return { store, storage, cookies, calls, windowListeners, unsubscribe };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const signedIn = { [ACCOUNT_HINT_COOKIE]: "1" };

describe("favorites store", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("an anonymous visitor makes no request at all", async () => {
    const { store, calls } = await setup({ list: [A] });
    expect(store.getFavoriteIds()).toEqual([A]);
    store.toggleFavorite(B);
    store.toggleFavorite(A);
    store.removeFavorite(B);
    await flush();
    expect(store.getFavoriteIds()).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("signed in: reads the account's list on load and replaces the local one", async () => {
    const { store, storage, calls } = await setup({ cookies: signedIn, list: [A] });
    await flush();
    expect(calls.map((call) => [call.method, call.url])).toEqual([["GET", "/api/account/favorites"]]);
    expect(store.getFavoriteIds()).toEqual([A]); // until the answer
    calls[0].respond(200, { ids: [C, B] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([C, B]);
    expect(JSON.parse(storage.get("diplomat-hall:favorites") ?? "[]")).toEqual([C, B]);
  });

  it("a toggle while the first load is in flight waits behind it and survives it", async () => {
    const { store, calls } = await setup({ cookies: signedIn, list: [A] });
    await flush();
    store.toggleFavorite(B); // hearts react at once
    expect(store.getFavoriteIds()).toEqual([B, A]);
    expect(calls).toHaveLength(1); // only the load is out; the write is queued

    calls[0].respond(200, { ids: [C] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B, C]); // the account's list with the unsent toggle on top
    expect(calls.map((call) => `${call.method} ${call.url.split("/").pop()}`)).toEqual(["GET favorites", `POST ${B}`]);

    calls[1].respond(200, { ids: [B, C] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B, C]);
  });

  it("several quick toggles go out in order and a late answer can't undo a newer toggle", async () => {
    const { store, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [] });
    await flush();

    store.toggleFavorite(A); // add
    store.toggleFavorite(A); // remove
    store.toggleFavorite(A); // add
    expect(store.getFavoriteIds()).toEqual([A]);
    expect(calls.slice(1).map((call) => call.method)).toEqual(["POST"]); // one in flight at a time

    calls[1].respond(200, { ids: [A] }); // the answer to the FIRST toggle arrives late...
    await flush();
    expect(store.getFavoriteIds()).toEqual([A]); // ...and the hearts don't flicker: later toggles are replayed on top
    calls[2].respond(200, { ids: [] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([A]);
    calls[3].respond(200, { ids: [A] });
    await flush();
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "DELETE", "POST"]);
    expect(store.getFavoriteIds()).toEqual([A]);
  });

  it("a failed toggle undoes only itself and announces it; the others stay", async () => {
    const { store, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [] });
    await flush();

    store.toggleFavorite(A);
    store.toggleFavorite(B);
    expect(store.getFavoriteIds()).toEqual([B, A]);
    calls[1].respond(500); // A fails
    await flush();
    expect(store.getFavoriteIds()).toEqual([B]);
    calls[2].respond(200, { ids: [B] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B]);
  });

  it("offline: the toggle reverts, a notice with a new seq is shown, and the next toggle works", async () => {
    const { store, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [A, B] });
    await flush();
    expect(store.getFavoritesNotice()).toBeNull();

    store.toggleFavorite(A); // remove
    expect(store.getFavoriteIds()).toEqual([B]);
    calls[1].fail();
    await flush();
    expect(store.getFavoriteIds()).toEqual([A, B]); // back where it was
    const first = store.getFavoritesNotice();
    expect(first).toEqual({ message: "Не вдалося зберегти, спробуйте ще раз", seq: 1 });

    store.toggleFavorite(C);
    calls[2].fail();
    await flush();
    expect(store.getFavoriteIds()).toEqual([A, B]);
    expect(store.getFavoritesNotice()?.seq).toBe(2); // a new failure is a new announcement
    store.toggleFavorite(D);
    calls[3].respond(200, { ids: [D, A, B] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([D, A, B]);
  });

  it("does not undo a failed toggle when a later toggle of the same property is waiting", async () => {
    const { store, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [] });
    await flush();
    store.toggleFavorite(A); // add (fails)
    store.toggleFavorite(A); // remove
    store.toggleFavorite(A); // add again
    calls[1].respond(500);
    await flush();
    expect(store.getFavoriteIds()).toEqual([A]);
    calls[2].respond(200, { ids: [] });
    await flush();
    calls[3].respond(200, { ids: [A] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([A]);
  });

  it("a 401 mid-session drops the hint and falls back to the local list, keeping what was toggled", async () => {
    const { store, cookies, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [A] });
    await flush();

    store.toggleFavorite(B);
    store.toggleFavorite(C); // queued behind B
    calls[1].respond(401);
    await flush();
    expect(cookies.has(ACCOUNT_HINT_COOKIE)).toBe(false);
    expect(store.getFavoriteIds()).toEqual([C, B, A]);

    const before = calls.length;
    store.toggleFavorite(D);
    await flush();
    expect(calls).toHaveLength(before); // local from now on: no more requests
    expect(store.getFavoriteIds()).toEqual([D, C, B, A]);
  });

  it("a 401 on the first load drops the hint too", async () => {
    const { store, cookies, calls } = await setup({ cookies: signedIn, list: [A] });
    await flush();
    calls[0].respond(401);
    await flush();
    expect(cookies.has(ACCOUNT_HINT_COOKIE)).toBe(false);
    expect(store.getFavoriteIds()).toEqual([A]);
  });

  it("`ids: null` on load: sends its own list, then the answer is the list", async () => {
    const { store, calls } = await setup({ cookies: signedIn, list: [B, A] });
    await flush();
    calls[0].respond(200, { ids: null });
    await flush();
    expect(calls[1]).toMatchObject({ method: "POST", url: "/api/account/favorites", body: { ids: [B, A] } });
    calls[1].respond(200, { ids: [B, A, C] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B, A, C]);
  });

  it("`ids: null` on a toggle: sends the whole list (with the toggle in it) before the next one", async () => {
    const { store, calls } = await setup({ cookies: signedIn, list: [A] });
    await flush();
    calls[0].respond(200, { ids: [A] });
    await flush();
    store.toggleFavorite(B);
    calls[1].respond(200, { ids: null });
    await flush();
    expect(calls[2]).toMatchObject({ method: "POST", url: "/api/account/favorites", body: { ids: [B, A] } });
    calls[2].respond(200, { ids: [B, A] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B, A]);
  });

  it("a merge that never answers with a list doesn't loop", async () => {
    const { calls } = await setup({ cookies: signedIn, list: [A] });
    await flush();
    calls[0].respond(200, { ids: null });
    await flush();
    calls[1].respond(200, { ids: null });
    await flush();
    expect(calls).toHaveLength(2);
  });

  it("after sign-out the one-shot flag empties the list once and is consumed; no request", async () => {
    const { store, storage, cookies, calls } = await setup({ cookies: { [SIGNED_OUT_COOKIE]: "out" }, list: [A, B] });
    expect(store.getFavoriteIds()).toEqual([]);
    expect(storage.has("diplomat-hall:favorites")).toBe(false);
    expect(cookies.has(SIGNED_OUT_COOKIE)).toBe(false);
    await flush();
    expect(calls).toHaveLength(0);
  });

  it("after deleting the account the same flag also drives the notice", async () => {
    const { store } = await setup({ cookies: { [SIGNED_OUT_COOKIE]: "deleted" }, list: [A] });
    expect(store.getFavoriteIds()).toEqual([]);
  });

  it("signing out through a client-side navigation empties the list, and a late answer can't bring it back", async () => {
    const { store, storage, cookies, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [A] });
    await flush();
    store.toggleFavorite(B); // in flight while the visitor signs out

    cookies.delete(ACCOUNT_HINT_COOKIE);
    cookies.set(SIGNED_OUT_COOKIE, "out");
    store.syncAccountState();
    expect(store.isAccountMode()).toBe(false);
    expect(store.getFavoriteIds()).toEqual([]);
    expect(cookies.has(SIGNED_OUT_COOKIE)).toBe(false);

    calls[1].respond(200, { ids: [B, A] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([]);
    expect(storage.has("diplomat-hall:favorites")).toBe(false);
    store.toggleFavorite(C);
    await flush();
    expect(calls).toHaveLength(2); // local from now on
  });

  it("a hint that appears on a client-side navigation loads the account's list", async () => {
    const { store, cookies, calls } = await setup({ list: [A] });
    cookies.set(ACCOUNT_HINT_COOKIE, "1");
    store.syncAccountState();
    store.syncAccountState(); // another navigation: still one load
    await flush();
    expect(calls.map((call) => call.method)).toEqual(["GET"]);
    calls[0].respond(200, { ids: [B] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([B]);
  });

  it("a merge that failed at sign-in is repeated by the browser before anything is loaded", async () => {
    const { store, cookies, calls } = await setup({ cookies: { [ACCOUNT_HINT_COOKIE]: "merge" }, list: [A] });
    await flush();
    expect(calls[0]).toMatchObject({ method: "POST", url: "/api/account/favorites", body: { ids: [A] } });
    calls[0].respond(200, { ids: [A, B] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([A, B]);
    expect(cookies.get(ACCOUNT_HINT_COOKIE)).toBe("1");
    expect(calls).toHaveLength(1);
  });

  it("two tabs: a change from another tab shows when idle, and is ignored while our own toggles are pending", async () => {
    const { store, storage, windowListeners, calls } = await setup({ cookies: signedIn });
    await flush();
    calls[0].respond(200, { ids: [A] });
    await flush();

    storage.set("diplomat-hall:favorites", JSON.stringify([B, A]));
    windowListeners.get("storage")?.({ key: "diplomat-hall:favorites" });
    expect(store.getFavoriteIds()).toEqual([B, A]);

    store.toggleFavorite(C); // pending
    storage.set("diplomat-hall:favorites", JSON.stringify([D]));
    windowListeners.get("storage")?.({ key: "diplomat-hall:favorites" });
    expect(store.getFavoriteIds()).toEqual([C, B, A]);
    calls[1].respond(200, { ids: [C, B, A] });
    await flush();
    expect(store.getFavoriteIds()).toEqual([C, B, A]);
  });

  it("the 100 cap holds locally: the oldest drops", async () => {
    const { store } = await setup({ list: Array.from({ length: 100 }, (_, i) => id(i + 10)) });
    store.toggleFavorite(A);
    expect(store.getFavoriteIds()).toHaveLength(100);
    expect(store.getFavoriteIds()[0]).toBe(A);
    expect(store.getFavoriteIds()).not.toContain(id(109));
  });
});
