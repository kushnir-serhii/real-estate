/** `/sign-in?ended=1`: the page saw that the session is over although its cookie still looks valid (demo sign-out everywhere). */
export const SESSION_ENDED_PARAM = "ended";

/**
 * The redirect target after sign-in (`?next=`): only a path on our own origin, never somewhere else. Pure and
 * client-safe. The admin has its own stricter `safeNext` (only `/admin` paths) and keeps it.
 *
 * Rejected: anything not starting with a single `/` (`//host`, `/\host`, `https://…`, `javascript:…`), backslashes,
 * control characters and the account's own plumbing (`/auth`, `/api`, `/sign-in`, `/demo`), so a link can't send
 * the visitor into the callback or the stub again.
 */
const MAX_LENGTH = 512;
const BLOCKED_PREFIXES = ["/auth", "/api", "/sign-in", "/demo"] as const;
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f-\u009f\\]/;

export const safeNextPath = (raw: unknown, fallback = "/"): string => {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim() === raw ? raw : "";
  if (value === "" || value.length > MAX_LENGTH) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (CONTROL_OR_BACKSLASH.test(value)) return fallback;

  const path = value.split(/[?#]/, 1)[0];
  if (BLOCKED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return fallback;

  // Belt and braces: whatever the parser makes of it must stay on the base origin.
  try {
    const base = "http://site.invalid";
    if (new URL(value, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }
  return value;
};
