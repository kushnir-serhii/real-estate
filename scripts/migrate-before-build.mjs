// Runs before `pnpm build`. With `DATABASE_URL` set (Postgres) the pending migrations are applied once here, by one
// process: `next build` renders pages in several processes and each would otherwise run them at the same moment (a
// production start of Payload applies them too), which fails on a database that has something pending, such as a new
// Neon preview branch. Migrations use the direct connection (`DATABASE_URL_UNPOOLED`) when there is one.
// Without `DATABASE_URL` (the SQLite demo) this does nothing.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// The same files `next build` reads, in its order; a variable that is already set (even to "") wins.
for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

if (process.env.DATABASE_URL?.trim()) {
  const url = process.env.DATABASE_URL_UNPOOLED?.trim() || process.env.DATABASE_URL;
  const { status } = spawnSync(process.execPath, ["node_modules/payload/bin.js", "migrate"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
  if (status !== 0) process.exit(status ?? 1);
}
