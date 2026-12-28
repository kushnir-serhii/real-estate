// Relative imports only: the Payload CLI loads this file too.
import { mkdir, rm, stat, utimes } from "node:fs/promises";
import path from "node:path";

/**
 * One process at a time prepares the SQLite demo file: `next build` renders pages in several processes, and each one
 * initializes the CMS. A lock folder (atomic to create) with a heartbeat; a lock left by a dead process goes stale.
 */

const POLL_MS = 200;
const BEAT_MS = 5_000;
const STALE_MS = 30_000;

export const withInitLock = async <Result>(dir: string, task: () => Promise<Result>): Promise<Result> => {
  const lock = path.join(/* turbopackIgnore: true */ dir, "init.lock");
  for (;;) {
    try {
      await mkdir(lock);
      break;
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
      const held = await stat(lock).catch(() => null);
      if (held && Date.now() - held.mtimeMs > STALE_MS) await rm(lock, { recursive: true, force: true });
      else await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
  }
  const beat = setInterval(() => void utimes(lock, new Date(), new Date()).catch(() => {}), BEAT_MS);
  try {
    return await task();
  } finally {
    clearInterval(beat);
    await rm(lock, { recursive: true, force: true });
  }
};
