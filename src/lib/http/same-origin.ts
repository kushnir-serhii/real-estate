/** The host the browser used: behind a proxy `request.url` may carry an internal host or `http:`. */
const requestHost = (request: Request): string =>
  request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;

/**
 * Writes from the site must come from the site: a cross-site form or fetch carries a foreign `Origin`, and the
 * `SameSite=Lax` cookies already keep most of it out; this closes the rest. A request without `Origin` (not a
 * browser cross-site call) passes. Route handlers only; server actions are checked by Next itself.
 */
export const isSameOriginRequest = (request: Request): boolean => {
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  // "null" (sandboxed frames) and anything else unparsable is foreign.
  return URL.canParse(origin) && new URL(origin).host === requestHost(request);
};
