import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

import { toNextRedirects } from "./src/constants/redirects";
import { SECURITY_HEADERS } from "./src/constants/security-headers";
import { assertBuildEnv, demoBuildWarnings, originLockWarnings } from "./src/lib/build-guard";
import { isDemoEnv } from "./src/lib/data-driver";

/** sharp's shared libraries (libvips) are loaded by the native module itself: the file trace misses them. */
const SHARP_FILES = ["./node_modules/@img/**/*"];

/**
 * What only the SQLite demo reads at runtime and the file trace can't see: `drizzle-kit` (the schema push on a cold
 * start, loaded through `require.resolve`), the native binaries of libSQL and the seed photos. Without them a
 * serverless or standalone copy of the demo has no tables or no photos. A build on Postgres needs none of it.
 */
const DEMO_FILES = [
  "./node_modules/drizzle-kit/{package.json,api.js,api.mjs}",
  "./node_modules/libsql/**/*",
  "./node_modules/@libsql/**/*",
  "./public/placeholders/**/*",
];

const nextConfig: NextConfig = {
  // `.next/standalone` is a self-contained server: the Docker image of the production host (spec 023).
  output: "standalone",
  outputFileTracingIncludes: { "/**": isDemoEnv(process.env) ? [...SHARP_FILES, ...DEMO_FILES] : SHARP_FILES },
  // Photos come ready-sized (spec 022): the Node server never runs the image optimiser (`/_next/image` is 404).
  images: { unoptimized: true },
  experimental: {
    agentUpgrade: "security",
    // `src/proxy.ts` runs on every request, and Next cuts a proxied body off at 10 MB by default: stay above the CMS
    // upload limit (30 MB, `payload.config.ts`) plus the multipart overhead.
    proxyClientMaxBodySize: "35mb",
    // Two root layouts (site, Payload admin): unmatched URLs render `app/global-not-found.tsx`.
    globalNotFound: true,
  },
  poweredByHeader: false,
  redirects: async () => [
    // The admin lived at `/cms` while the own admin still held `/admin` (spec 022).
    { source: "/cms/:path*", destination: "/admin/:path*", permanent: true },
    ...toNextRedirects(),
  ],
  headers: async () => [
    { source: "/:path*", headers: SECURITY_HEADERS },
    { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/**
 * `withPayload`, minus one thing: its `Critical-CH` / `Accept-CH` / `Vary` headers (the admin's colour scheme) go to
 * every path, so a public page would be requested twice on a first visit and cached per scheme. Keep them on the
 * Payload admin only.
 */
const withCms = (config: NextConfig): NextConfig => {
  const wrapped = withPayload(config, { devBundleServerPackages: false });
  const headers = wrapped.headers;
  return {
    ...wrapped,
    headers: async () =>
      ((await headers?.()) ?? []).map((rule) =>
        rule.headers.some((header) => header.key === "Critical-CH") ? { ...rule, source: "/admin/:path*" } : rule,
      ),
  };
};

const createConfig = (phase: string): NextConfig => {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const demo = assertBuildEnv();
    // The config is loaded by several build processes: say it once.
    const logged = process.env.DIPLOMAT_HALL_BUILD_LOGGED === "1";
    process.env.DIPLOMAT_HALL_BUILD_LOGGED = "1";
    if (!logged) for (const warning of originLockWarnings()) console.warn(`[origin lock] ${warning}`);
    if (demo && !logged) {
      console.log("[demo mode] building on mock data in SQLite (no DATABASE_URL): no database, Cloudflare or keys needed.");
      for (const warning of demoBuildWarnings()) console.warn(`[demo mode] ${warning}`);
    }
  }
  return withCms(nextConfig);
};

export default createConfig;
