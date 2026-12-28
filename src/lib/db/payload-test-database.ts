import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Payload } from "payload";
import { vi } from "vitest";

/**
 * The database of a `payload` contract run: a throwaway SQLite file seeded with the demo seed (`onInit`), or, with
 * `PAYLOAD_CONTRACT_DB=postgres` (CI), the Postgres of `DATABASE_URL`, already migrated and seeded. The opt-in keeps
 * a `DATABASE_URL` that happens to be in the shell away from the tests, which write rows.
 */

const usesPostgres = process.env.PAYLOAD_CONTRACT_DB === "postgres";

/** Name of the suites, so a run shows which database it was on (CI checks for the Postgres one). */
export const PAYLOAD_SUITE = `payload (${usesPostgres ? "postgres" : "sqlite"})`;

export const openContractDatabase = async (): Promise<{ payload: Payload; close: () => Promise<void> }> => {
  if (usesPostgres && !process.env.DATABASE_URL) throw new Error("PAYLOAD_CONTRACT_DB=postgres needs DATABASE_URL");
  const dir = mkdtempSync(path.join(tmpdir(), "cms-contract-"));
  vi.stubEnv("DATA_DRIVER", "payload");
  if (!usesPostgres) {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("PAYLOAD_SECRET", "test-secret");
  }
  vi.stubEnv("PAYLOAD_DATA_DIR", dir);
  for (const name of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) vi.stubEnv(name, "");

  const { getCms } = await import("./payload/client");
  const payload = await getCms();
  if (usesPostgres && payload.db.name !== "postgres") throw new Error("The contract run is not on Postgres");
  return {
    payload,
    close: async () => {
      await payload.destroy();
      // Windows can't delete an open file, and the adapter's `destroy` leaves the SQLite client open.
      (payload.db as unknown as { client?: { close: () => void } }).client?.close();
      vi.unstubAllEnvs();
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch (error) {
        console.warn("temp folder not removed:", error instanceof Error ? error.message : error);
      }
    },
  };
};
