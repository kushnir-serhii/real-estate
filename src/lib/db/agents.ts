import "server-only";
import { unstable_cache } from "next/cache";
import { getCacheScope } from "@/lib/data-driver";
import type { AgentRow } from "./rows";
import { CACHE_TAGS } from "./cache-tags";
import type { AgentsDriver } from "./driver-types";

export type Agent = Pick<
  AgentRow,
  "id" | "name" | "phones" | "email" | "photo_url"
>;

const loadDriver = async (): Promise<AgentsDriver> =>
  (await import("./payload/agents")).payloadAgentsDriver;

/** Active agents, ordered by name. Cached under `agents`. */
export const getActiveAgents = (): Promise<Agent[]> =>
  unstable_cache(
    async () => (await loadDriver()).fetchActiveAgents(),
    ["active-agents", getCacheScope()],
    { tags: [CACHE_TAGS.agents] },
  )();
