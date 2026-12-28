import "server-only";
import type { AgentsDriver } from "../driver-types";
import { getCms } from "./client";
import { toPropertyAgent } from "./properties";

const nameCollator = new Intl.Collator("uk");

export const payloadAgentsDriver: AgentsDriver = {
  fetchActiveAgents: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "agents",
      where: { is_active: { equals: true } },
      select: { name: true, phones: true, email: true, photo: true },
      populate: { "agent-photos": { prefix: true, filename: true, url: true } },
      pagination: false,
      depth: 1,
      overrideAccess: false,
    });
    return docs.map(toPropertyAgent).sort((a, b) => nameCollator.compare(a.name, b.name));
  },
};
