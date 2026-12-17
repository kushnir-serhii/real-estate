/**
 * Sent with every page and API response (next.config.ts → `headers`). The policy has no `script-src`: public pages are
 * static, so they can't carry a nonce, and the inline theme script would need `unsafe-inline`, which blocks nothing.
 */
export const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Browsers ignore it on http://localhost.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];
