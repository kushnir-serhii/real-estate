import { useSyncExternalStore } from "react";

import {
  ACCOUNT_HINT_COOKIE,
  ACCOUNT_HINT_MERGE_VALUE,
  SIGNED_OUT_COOKIE,
  accountHintString,
  expireCookieString,
  readAccountHint,
  readSignedOutFlag,
} from "@/lib/auth/account-hint";
import type { SignedOutReason } from "@/lib/auth/account-hint";
import { takeLegacyValue } from "@/lib/legacy-storage";
import { addAccountFavorite, loadAccountFavorites, mergeAccountFavorites, removeAccountFavorite } from "./favorites-account-api";
import type { AccountCall } from "./favorites-account-api";
import { applyOp, replayOps, revertOp } from "./favorites-ops";
import type { FavoriteOp } from "./favorites-ops";

/** localStorage key: JSON array of property ids (uuids), newest first. */
export const FAVORITES_KEY = "diplomat-hall:favorites";
/** Suffix of the keys used before the rebrands; read once and moved to FAVORITES_KEY. */
const LEGACY_FAVORITES_SUFFIX = ":favorites";
export const MAX_FAVORITES = 100;

/** Shown (and announced) when the account refused or couldn't be reached for one toggle; that toggle is undone. */
export const FAVORITES_SAVE_ERROR = "Не вдалося зберегти, спробуйте ще раз";
/** The account list is re-read when the tab comes back after at least this long. */
const RESYNC_AFTER_MS = 30_000;
const NOTICE_MS = 8_000;

export type FavoritesNotice = { message: string; seq: number };

// A plain regex instead of zod: this store ships in the header of every page, and zod would add ~100 KB of JS there.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const EMPTY: readonly string[] = [];

// The list lives in memory so the hearts keep working when storage is blocked (private mode, policies).
let current: readonly string[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

// Account mode (spec 019): only when the `dh_account` hint cookie is there. Then the list is also kept on the server:
// toggles update the hearts at once and go to the API one after the other (a serial queue, so a late answer can't
// undo a newer toggle). Without the hint nothing here ever touches the network.
type Task = { type: "load" } | { type: "merge" } | { type: "op"; op: FavoriteOp; index: number };

let initialized = false;
let accountMode = false;
// The merge at sign-in failed: our list goes to the account before anything is read from it.
let mergePending = false;
// Grows whenever the session starts or ends, so an answer still on its way can't bring back a signed-out visitor's list.
let epoch = 0;
let signedOutReason: SignedOutReason | null = null;
let syncStarted = false;
let lastLoadAt = 0;
let running = false;
const queue: Task[] = [];

let notice: FavoritesNotice | null = null;
let noticeSeq = 0;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

/** Valid, unique ids from an unknown value; anything else (malformed JSON, foreign data) is dropped. */
export const sanitizeIds = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === "string" && UUID_PATTERN.test(item)) seen.add(item);
    if (seen.size >= MAX_FAVORITES) break;
  }
  return [...seen];
};

const parseIds = (raw: string): string[] => {
  try {
    return sanitizeIds(JSON.parse(raw));
  } catch {
    return [];
  }
};

/** Moves the newest readable pre-rebrand list to the new key once; garbage is dropped. Throws only when storage is blocked. */
export const migrateLegacyFavorites = (): string[] => {
  const legacy = takeLegacyValue(window.localStorage, LEGACY_FAVORITES_SUFFIX, (raw) => parseIds(raw).length > 0);
  if (legacy === null) return [];
  const ids = parseIds(legacy);
  if (ids.length > 0) window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
  return ids;
};

/** `null` when storage can't be read at all. */
const readStorage = (): string[] | null => {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (raw !== null) return sanitizeIds(JSON.parse(raw));
    return migrateLegacyFavorites();
  } catch {
    return null;
  }
};

const writeStorage = (ids: readonly string[]) => {
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // Blocked or full: the session list in memory still works.
  }
};

const emit = () => listeners.forEach((listener) => listener());

const set = (ids: readonly string[]) => {
  current = ids;
  loaded = true;
  writeStorage(ids);
  emit();
};

/** Back to a purely local store; nothing queued or in flight may touch the list any more. */
const leaveAccount = () => {
  epoch += 1;
  accountMode = false;
  mergePending = false;
  syncStarted = false;
  queue.length = 0;
};

/** Follows the cookies: the one-shot «signed out» flag (empties the list) or the account hint. */
const readCookies = () => {
  try {
    const flag = readSignedOutFlag(document.cookie);
    signedOutReason = flag;
    if (flag !== null) {
      leaveAccount();
      current = EMPTY;
      loaded = true;
      document.cookie = expireCookieString(SIGNED_OUT_COOKIE);
      window.localStorage.removeItem(FAVORITES_KEY);
      return;
    }
    const hint = readAccountHint(document.cookie);
    if (hint === null) {
      if (accountMode) leaveAccount();
    } else if (!accountMode) {
      epoch += 1;
      accountMode = true;
      mergePending = hint === ACCOUNT_HINT_MERGE_VALUE;
    }
  } catch {
    // Cookies or storage blocked: stay local.
  }
};

/** The first reader on the page (a render or a subscription) reads the cookies. */
const init = () => {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  readCookies();
};

const getSnapshot = (): readonly string[] => {
  init();
  if (!loaded) {
    current = readStorage() ?? EMPTY;
    loaded = true;
  }
  return current;
};

const getServerSnapshot = (): readonly string[] => EMPTY;

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

const showNotice = (message: string) => {
  notice = { message, seq: ++noticeSeq };
  emit();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice = null;
    emit();
  }, NOTICE_MS);
};

/** The session is gone (401): forget the hint and carry on with the local list, which keeps every toggle made so far. */
const dropToLocal = () => {
  leaveAccount();
  try {
    document.cookie = expireCookieString(ACCOUNT_HINT_COOKIE);
  } catch {
    // Blocked cookies: nothing to drop.
  }
  emit();
};

/** The server's answer becomes the list, with the toggles it hasn't seen yet (still queued) applied on top. */
const settle = (serverIds: readonly string[], task: Task) => {
  const unseen = queue.filter((other): other is Extract<Task, { type: "op" }> => other !== task && other.type === "op");
  set(replayOps(sanitizeIds(serverIds), unseen.map((other) => other.op), MAX_FAVORITES));
};

/** The server has no record of the list (`ids: null`): next in line is sending ours. */
const sendOwnList = () => {
  queue.splice(1, 0, { type: "merge" });
};

const handleCall = (task: Task, result: AccountCall, onFailure: () => void) => {
  if (!result.ok) {
    if (result.unauthorized) dropToLocal();
    else onFailure();
    return;
  }
  // `merge` itself never answers «no record»; treat a null there as a failure instead of asking again forever.
  if (result.ids === null && task.type === "merge") onFailure();
  else if (result.ids === null) sendOwnList();
  else if (result.ids !== null) settle(result.ids, task);
};

const runTask = async (task: Task): Promise<void> => {
  const startedIn = epoch;
  switch (task.type) {
    case "load": {
      const result = await loadAccountFavorites();
      if (epoch !== startedIn) return;
      lastLoadAt = Date.now();
      // A failed load keeps the local list and says nothing: the tab retries when it comes back to the foreground.
      handleCall(task, result, () => undefined);
      return;
    }
    case "merge": {
      const result = await mergeAccountFavorites(getSnapshot());
      if (epoch !== startedIn) return;
      if (mergePending && result.ok && result.ids !== null) {
        mergePending = false;
        document.cookie = accountHintString();
      }
      lastLoadAt = Date.now();
      handleCall(task, result, () => showNotice(FAVORITES_SAVE_ERROR));
      return;
    }
    case "op": {
      const result = await (task.op.kind === "add" ? addAccountFavorite(task.op.id) : removeAccountFavorite(task.op.id));
      if (epoch !== startedIn) return;
      handleCall(task, result, () => {
        // Undo only this toggle, and only when no later toggle of the same property is waiting (its outcome decides).
        const superseded = queue.some((other) => other !== task && other.type === "op" && other.op.id === task.op.id);
        if (!superseded) set(revertOp(getSnapshot(), task.op, task.index, MAX_FAVORITES));
        showNotice(FAVORITES_SAVE_ERROR);
      });
      return;
    }
  }
};

const pump = async (): Promise<void> => {
  if (running) return;
  running = true;
  try {
    while (queue.length > 0) {
      const task = queue[0];
      await runTask(task);
      if (queue[0] === task) queue.shift();
    }
  } finally {
    running = false;
  }
};

const firstTask = (): Task => ({ type: mergePending ? "merge" : "load" });

/** The first thing in account mode is reading the account's list (or sending ours, see `mergePending`); the rest waits behind it. */
const ensureSync = () => {
  if (!accountMode || syncStarted) return;
  syncStarted = true;
  queue.unshift(firstTask());
};

const enqueue = (task: Task) => {
  ensureSync();
  queue.push(task);
  void pump();
};

const onVisible = () => {
  if (document.visibilityState !== "visible" || !accountMode || queue.length > 0) return;
  if (Date.now() - lastLoadAt < RESYNC_AFTER_MS) return;
  queue.push(firstTask());
  void pump();
};

// Another tab changed the list.
const onStorage = (event: StorageEvent) => {
  if (event.key !== null && event.key !== FAVORITES_KEY) return;
  // Our own toggles are on their way to the server; its answer will settle the list.
  if (queue.length > 0) return;
  const next = readStorage();
  if (next === null || sameIds(next, current)) return;
  current = next;
  loaded = true;
  emit();
};

export const subscribeFavorites = (listener: () => void) => {
  init();
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
  }
  listeners.add(listener);
  // Signed in: read the account's list once per page load (nothing at all for an anonymous visitor).
  if (accountMode && !syncStarted) {
    ensureSync();
    void pump();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
};

/**
 * Re-reads the cookies after a client-side navigation: server actions end in a redirect the router follows without
 * a page load, so signing out would otherwise go unnoticed until the next reload. The header calls it.
 */
export const syncAccountState = () => {
  if (!initialized) return;
  readCookies();
  emit();
  if (accountMode && !syncStarted && listeners.size > 0) {
    ensureSync();
    void pump();
  }
};

/** The current list outside React (tests, event handlers). */
export const getFavoriteIds = getSnapshot;

/** Saved ids, newest first. Empty on the server and during hydration. */
export const useFavorites = (): readonly string[] =>
  useSyncExternalStore(subscribeFavorites, getSnapshot, getServerSnapshot);

const getAccountSnapshot = (): boolean => {
  init();
  return accountMode;
};
const getSignedOutSnapshot = (): SignedOutReason | null => {
  init();
  return signedOutReason;
};
/** Whether the account mode is on, outside React (tests). */
export const isAccountMode = getAccountSnapshot;
const getNoticeSnapshot = (): FavoritesNotice | null => notice;

/** The current notice outside React (tests). */
export const getFavoritesNotice = getNoticeSnapshot;

/** True when the signed-in hint is present (false on the server and during hydration). The header's account entry reads it. */
export const useAccountSignedIn = (): boolean => useSyncExternalStore(subscribeFavorites, getAccountSnapshot, () => false);

/**
 * The last failed save (`{ message, seq }`, cleared after a few seconds), or null. Render `notice.message` inside a
 * `role="status"` / `aria-live="polite"` region; `seq` changes on every new failure, so the same text is announced again.
 */
export const useFavoritesNotice = (): FavoritesNotice | null =>
  useSyncExternalStore(subscribeFavorites, getNoticeSnapshot, () => null);

/** True on the page the visitor lands on after deleting the account (the «акаунт видалено» notice), until the next navigation. */
export const useAccountDeletedNotice = (): boolean =>
  useSyncExternalStore(subscribeFavorites, () => getSignedOutSnapshot() === "deleted", () => false);

export const useIsFavorite = (id: string): boolean => useFavorites().includes(id);

/** Adds the id (returns true) or removes it (returns false). */
export const toggleFavorite = (id: string): boolean => {
  const ids = getSnapshot();
  const saved = ids.includes(id);
  const op: FavoriteOp = { kind: saved ? "remove" : "add", id };
  set(applyOp(ids, op, MAX_FAVORITES));
  if (accountMode) enqueue({ type: "op", op, index: ids.indexOf(id) });
  return !saved;
};

export const removeFavorite = (id: string) => {
  if (getSnapshot().includes(id)) toggleFavorite(id);
};

const subscribeNever = () => () => {};

/** False on the server and during hydration, true after: tells «not read yet» from «empty». */
export const useHydrated = (): boolean => useSyncExternalStore(subscribeNever, () => true, () => false);
