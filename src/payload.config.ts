// Relative imports only: the Payload CLI loads this file too.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { uk } from "@payloadcms/translations/languages/uk";
import { buildConfig } from "payload";
import sharp from "sharp";

import { DEMO_ADMIN } from "./lib/demo/session";
import { AgentPhotos } from "./payload/collections/agent-photos";
import { Agents } from "./payload/collections/agents";
import { AiConversations, AiMessages, AiUsage } from "./payload/collections/assistant";
import { Customers } from "./payload/collections/customers";
import { Favorites } from "./payload/collections/favorites";
import { Leads } from "./payload/collections/leads";
import { Pages } from "./payload/collections/pages";
import { PostCovers } from "./payload/collections/post-covers";
import { Posts } from "./payload/collections/posts";
import { Properties } from "./payload/collections/properties";
import { PropertyPhotos } from "./payload/collections/property-photos";
import { Users } from "./payload/collections/users";
import { getDatabaseAdapter } from "./payload/database";
import { getDatabaseUrl, getPayloadSecret } from "./payload/env";
import { Settings } from "./payload/globals/settings";
import { DEMO_ADMIN_PASSWORD, initDemoDatabase } from "./payload/init-demo";
import { withRevalidation } from "./payload/hooks/revalidate";
import { getStoragePlugin } from "./payload/storage";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const databaseUrl = getDatabaseUrl();
const isDemoDatabase = databaseUrl === null;

export default buildConfig({
  secret: getPayloadSecret(),
  db: getDatabaseAdapter(databaseUrl),
  // The order is the order of the admin sidebar.
  collections: [
    Properties,
    PropertyPhotos,
    Agents,
    AgentPhotos,
    Leads,
    AiConversations,
    AiMessages,
    AiUsage,
    Posts,
    PostCovers,
    Pages,
    Users,
    Customers,
    Favorites,
  ].map(withRevalidation),
  globals: [Settings],
  plugins: [getStoragePlugin()],
  // `/api/*` holds the site's own routes: Payload's REST keeps to its own prefix.
  routes: { admin: "/admin", api: "/api/cms" },
  // Phone photos run to a few dozen MB.
  upload: { limits: { fileSize: 30 * 1024 * 1024 }, abortOnLimit: true },
  admin: {
    user: Users.slug,
    // The default is Gravatar, a third-party request.
    avatar: "default",
    meta: { titleSuffix: " · Адмінка Diplomat Hall", robots: "noindex, nofollow" },
    importMap: {
      baseDir: dirname,
      importMapFile: path.resolve(dirname, "app/(payload)/admin/importMap.js"),
    },
    // One-click demo: the form is prefilled, nothing signs in by itself, so an
    // anonymous REST request stays anonymous. Never on Postgres.
    autoLogin: isDemoDatabase ? { email: DEMO_ADMIN.email, password: DEMO_ADMIN_PASSWORD, prefillOnly: true } : false,
    // `28.12.2026, 14:05`, as on the site (the default `uk` format reads «грудня 28-е 2026, 2:05 ПП»).
    dateFormat: "dd.MM.yyyy, HH:mm",
    // Brand, sign-in notes and the demo reset (spec 022, slice 5b). Paths are relative to `src/`.
    components: {
      graphics: {
        Logo: "/features/cms/branding/admin-logo#AdminLogo",
        Icon: "/features/cms/branding/admin-icon#AdminIcon",
      },
      beforeLogin: ["/features/cms/branding/login-notes#LoginDemoNote"],
      afterLogin: ["/features/cms/branding/login-notes#LoginPasswordNote"],
      beforeDashboard: ["/features/cms/dashboard/demo-reset-panel#DemoResetPanel"],
      // `APP_ENV=development`: a warning before any delete of photo files (shared R2 bucket, spec 022).
      providers: ["/features/cms/shared-storage/shared-storage-provider#SharedStorageProvider"],
      // No mail service: the forgot-password page explains who sets a new password.
      views: { forgot: { Component: "/features/cms/branding/forgot-password-view#ForgotPasswordView" } },
    },
  },
  onInit: isDemoDatabase ? initDemoDatabase : undefined,
  i18n: { supportedLanguages: { uk }, fallbackLanguage: "uk" },
  graphQL: { disable: true },
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  sharp,
  telemetry: false,
});
