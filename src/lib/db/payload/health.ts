import "server-only";
import { getCms } from "./client";

export const pingPayloadDatabase = async (): Promise<void> => {
  const { db } = await getCms();
  // Both Drizzle adapters (Postgres, SQLite) have `execute`; Payload's generic adapter type doesn't declare it.
  const adapter = db as unknown as { drizzle: unknown; execute: (args: { drizzle: unknown; raw: string }) => unknown };
  await adapter.execute({ drizzle: adapter.drizzle, raw: "SELECT 1" });
};
