import "server-only";
import sharp from "sharp";
import type { SyncDriver } from "@/lib/db/driver-types";
import { deleteObjects, putObject } from "@/lib/r2";
import { describeError, download, shortHash, type PhotoStats } from "./photo-download";

/**
 * Agent photos of the sync: `agents/<agent_id>-<hash>.webp`, 256 px, in R2 (or `public/r2-local/`).
 * Property photos belong to each data driver (`syncPropertyPhotos`).
 */

const AGENT_WIDTH = 256;
const WEBP_QUALITY = 80;

type Log = (message: string) => void;
type AgentPhotoStore = Pick<SyncDriver, "fetchAgentPhotos" | "setAgentPhoto">;

export type AgentPhotoInput = { id: string; url: string | null };

/**
 * Copies each agent's Plektan photo once: the key carries a hash of the source URL, so an unchanged
 * URL is skipped and a changed one produces a new key (the old object is removed).
 * Returns true when any agent's `photo_url` changed.
 */
export const syncAgentPhotos = async (
  store: AgentPhotoStore,
  agents: readonly AgentPhotoInput[],
  stats: PhotoStats,
  log: Log,
): Promise<boolean> => {
  const withUrl = agents.filter((agent): agent is { id: string; url: string } => agent.url !== null && agent.url !== "");
  if (withUrl.length === 0) return false;
  const current = await store.fetchAgentPhotos(withUrl.map((agent) => agent.id));

  let changed = false;
  for (const agent of withUrl) {
    const key = `agents/${agent.id}-${shortHash(agent.url)}.webp`;
    const previous = current.get(agent.id) ?? null;
    if (previous === key) continue;
    try {
      const original = await download(agent.url);
      stats.downloaded += 1;
      const body = await sharp(original)
        .rotate()
        .resize({ width: AGENT_WIDTH, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
      await putObject(key, body, "image/webp");
      stats.uploaded += 1;
      await store.setAgentPhoto(agent.id, key);
      changed = true;
      if (previous !== null && previous.startsWith("agents/")) await deleteObjects([previous]);
    } catch (photoError) {
      stats.failed += 1;
      log(`sync: photo of agent ${agent.id} failed: ${describeError(photoError)}`);
    }
  }
  return changed;
};
