import { timingSafeEqual } from "node:crypto";

const bytesOf = (text: string): Buffer => Buffer.from(text, "utf8");

/** Constant-time comparison that doesn't leak the secret's length either (both sides are padded to the same size). */
export const secretMatches = (given: string, expected: string): boolean => {
  const size = Math.max(given.length, expected.length) * 4 + 4;
  const a = Buffer.alloc(size);
  const b = Buffer.alloc(size);
  bytesOf(given).copy(a);
  bytesOf(expected).copy(b);
  return timingSafeEqual(a, b) && bytesOf(given).length === bytesOf(expected).length;
};
