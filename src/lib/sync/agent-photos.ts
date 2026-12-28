import "server-only";
import type { SyncDriver } from "@/lib/db/driver-types";
import { describeError, download, type PhotoStats } from "./photo-download";

/** Agent photos of the sync (property photos: `syncPropertyPhotos` of the sync driver). */

type Log = (message: string) => void;
type AgentPhotoStore = Pick<SyncDriver, "fetchAgentPhotoSources" | "setAgentPhoto">;

export type AgentPhotoInput = { id: string; url: string | null };

/**
 * Copies each agent's Plektan photo once: the stored photo remembers its source URL, so an unchanged URL is skipped
 * and a changed one replaces the photo. Returns true when any agent's photo changed.
 */
export const syncAgentPhotos = async (
  store: AgentPhotoStore,
  agents: readonly AgentPhotoInput[],
  stats: PhotoStats,
  log: Log,
): Promise<boolean> => {
  const withUrl = agents.filter((agent): agent is { id: string; url: string } => agent.url !== null && agent.url !== "");
  if (withUrl.length === 0) return false;
  const current = await store.fetchAgentPhotoSources(withUrl.map((agent) => agent.id));

  let changed = false;
  for (const agent of withUrl) {
    if (current.get(agent.id) === agent.url) continue;
    try {
      const data = await download(agent.url);
      stats.downloaded += 1;
      await store.setAgentPhoto(agent.id, { sourceUrl: agent.url, data });
      stats.uploaded += 1;
      changed = true;
    } catch (photoError) {
      stats.failed += 1;
      log(`sync: photo of agent ${agent.id} failed: ${describeError(photoError)}`);
    }
  }
  return changed;
};
