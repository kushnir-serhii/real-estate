// Relative imports only: the Payload CLI loads this file too.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { uk } from "@payloadcms/translations/languages/uk";
import { buildConfig } from "payload";
import sharp from "sharp";

import { DEMO_ADMIN } from "./lib/demo/session";
import { Users } from "./payload/collections/users";
import { getDatabaseAdapter } from "./payload/database";
import { getDatabaseUrl, getPayloadSecret } from "./payload/env";
import { DEMO_ADMIN_PASSWORD, initDemoDatabase } from "./payload/init-demo";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const databaseUrl = getDatabaseUrl();
const isDemoDatabase = databaseUrl === null;

export default buildConfig({
  secret: getPayloadSecret(),
  db: getDatabaseAdapter(databaseUrl),
  collections: [Users],
  // `/admin` is still the own admin, and `/api/*` its routes and the site's: Payload keeps to its own prefixes.
  routes: { admin: "/cms", api: "/api/cms" },
  admin: {
    user: Users.slug,
    // The default is Gravatar, a third-party request.
    avatar: "default",
    meta: { titleSuffix: " · CMS Diplomat Hall", robots: "noindex, nofollow" },
    importMap: {
      baseDir: dirname,
      importMapFile: path.resolve(dirname, "app/(payload)/cms/importMap.js"),
    },
    // One-click demo, like the own admin's demo sign-in: the form is prefilled, nothing signs in by itself, so an
    // anonymous REST request stays anonymous. Never on Postgres.
    autoLogin: isDemoDatabase ? { email: DEMO_ADMIN.email, password: DEMO_ADMIN_PASSWORD, prefillOnly: true } : false,
  },
  onInit: isDemoDatabase ? initDemoDatabase : undefined,
  i18n: { supportedLanguages: { uk }, fallbackLanguage: "uk" },
  graphQL: { disable: true },
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  sharp,
  telemetry: false,
});
