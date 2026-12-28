// Relative imports only: the Payload CLI loads this file too.
import type { Endpoint } from "payload";

/**
 * There is no mail service (spec 022): Payload's forgot-password and reset-password endpoints answer 403. A custom
 * endpoint with the same path takes the built-in one's place.
 */
export const passwordMailDisabled: Endpoint[] = ["/forgot-password", "/reset-password"].map((path) => ({
  path,
  method: "post",
  handler: () => new Response(null, { status: 403 }),
}));
