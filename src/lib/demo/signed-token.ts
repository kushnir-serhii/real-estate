/**
 * Signed, expiring tokens for the demo cookies (admin: `session.ts`, visitor: `visitor-session.ts`). HMAC-SHA256
 * through Web Crypto, so the same code runs in Node, the Edge proxy and Workers. No `server-only` import:
 * `proxy.ts` uses it too. The secret is `DEMO_SESSION_SECRET`; empty means a fixed dev secret (and one warning),
 * fine locally, not for a public demo.
 *
 * Every token kind has a `purpose` that is part of what is signed, so a token of one kind never verifies as
 * another even though they share the secret (a visitor cookie can't be replayed as the admin cookie).
 */

const DEV_SECRET = "demo-dev-secret-not-for-production";

export type TokenClaims = Record<string, string | number>;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let warned = false;

const readSecret = (): string => {
  const value = process.env.DEMO_SESSION_SECRET?.trim() ?? "";
  if (value !== "") return value;
  if (!warned) {
    warned = true;
    console.warn("DEMO_SESSION_SECRET is empty: the demo cookies are signed with a fixed dev secret. Set it in a public deploy.");
  }
  return DEV_SECRET;
};

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Null for anything that isn't valid base64url. */
const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> | null => {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
};

const importKey = (usage: "sign" | "verify"): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", encoder.encode(readSecret()), { name: "HMAC", hash: "SHA-256" }, false, [usage]);

const signedText = (purpose: string, payload: string): Uint8Array<ArrayBuffer> => encoder.encode(`${purpose}.${payload}`);

/** `<base64url payload>.<base64url signature>`; the payload is `claims` plus `exp` (seconds), valid for `maxAgeS` from `nowMs`. */
export const signToken = async (
  purpose: string,
  claims: TokenClaims,
  maxAgeS: number,
  nowMs: number = Date.now(),
): Promise<string> => {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ ...claims, exp: Math.floor(nowMs / 1000) + maxAgeS })));
  const signature = await crypto.subtle.sign("HMAC", await importKey("sign"), signedText(purpose, payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
};

/** The claims (with a numeric `exp`) when the signature matches (`subtle.verify` compares in constant time) and the token hasn't expired. */
export const verifyToken = async (
  purpose: string,
  token: string | undefined | null,
  nowMs: number = Date.now(),
): Promise<(Record<string, unknown> & { exp: number }) | null> => {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const signatureBytes = fromBase64Url(signature);
  const payloadBytes = fromBase64Url(payload);
  if (signatureBytes === null || payloadBytes === null) return null;

  const valid = await crypto.subtle.verify("HMAC", await importKey("verify"), signatureBytes, signedText(purpose, payload));
  if (!valid) return null;

  try {
    const data: unknown = JSON.parse(decoder.decode(payloadBytes));
    if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
    const exp: unknown = "exp" in data ? data.exp : undefined;
    if (typeof exp !== "number" || !Number.isFinite(exp) || exp * 1000 <= nowMs) return null;
    return { ...data, exp };
  } catch {
    return null;
  }
};
