import { getSiteUrl } from "@/lib/site-url";

/**
 * The origin Google's round-trip returns to (`<origin>/auth/callback`) (the callback itself
 * redirects relative to whatever host it was called on).
 * In production it is always `getSiteUrl()` (`NEXT_PUBLIC_SITE_URL`), never the `Host` header: that header is
 * attacker-controlled, and an unvalidated one would let a forged request point the OAuth redirect elsewhere.
 * Consequence for preview deployments (`*.workers.dev`, branch URLs): sign-in there sends the visitor back to the
 * production domain, where the PKCE cookie doesn't exist, so it fails (and Supabase only redirects to URLs on its
 * allow-list anyway). Google sign-in is for the production domain and localhost; previews browse as anonymous.
 * Outside production (dev server) the request's own origin is used so any local port works.
 */
export const getAuthOrigin = (requestOrigin: string | null, env: Record<string, string | undefined> = process.env): string =>
  env.NODE_ENV === "production" || !requestOrigin ? getSiteUrl(env) : requestOrigin;
