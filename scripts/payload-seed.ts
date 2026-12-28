/**
 * `pnpm payload:seed`: loads the demo data into the database of `DATABASE_URL` (or the local SQLite demo). Never runs
 * by itself on Postgres. Without `R2_*` values the photo files land in `.data/media` of this machine.
 */
import { getPayload } from "payload";

import config from "../src/payload.config";
import { seedDemoData } from "../src/payload/seed";

const payload = await getPayload({ config });
const created = await seedDemoData(payload);
console.log("Seed done. Created:", Object.keys(created).length > 0 ? created : "nothing (already loaded)");
await payload.destroy();
process.exit(0);
