import "server-only";
import type { AiConversation as ConversationDoc, AiMessage as MessageDoc } from "@/payload-types";
import type { AiConversation, AiHistoryMessage, AiUsageDelta } from "../assistant";
import type { AssistantDriver } from "../driver-types";
import { getCms, idOf } from "./client";

/** The assistant's storage: server code only, so access rules are bypassed, as the service role did. */

const MESSAGE_ROLES = ["user", "assistant", "tool"] as const;
type MessageRole = (typeof MESSAGE_ROLES)[number];

const isMessageRole = (value: string): value is MessageRole => MESSAGE_ROLES.some((role) => role === value);

// What a json field holds: the generated types and the old `Json` type both describe plain JSON.
type Json = AiConversation["proposal"];
const toJson = (value: unknown): Json => (value ?? null) as Json;
const toField = (value: unknown) => (value ?? null) as Record<string, unknown> | null;

const toConversation = (doc: ConversationDoc): AiConversation => ({
  id: doc.id,
  created_at: doc.createdAt,
  updated_at: doc.updatedAt,
  page_url: doc.page_url ?? null,
  property_id: idOf(doc.property),
  lead_id: idOf(doc.lead),
  proposal: toJson(doc.proposal),
  message_count: doc.message_count,
  input_tokens: doc.input_tokens,
  output_tokens: doc.output_tokens,
  cost_usd: doc.cost_usd,
  ip_hash: doc.ip_hash ?? null,
  turnstile_ok: doc.turnstile_ok,
});

const toHistory = (doc: MessageDoc): AiHistoryMessage => ({
  id: doc.id,
  role: doc.role,
  content: doc.content ?? "",
  data: toJson(doc.data),
  created_at: doc.createdAt,
});

const findConversation = async (id: string): Promise<ConversationDoc | null> => {
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "ai-conversations",
    where: { id: { equals: id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  return docs[0] ?? null;
};

/** `where` on the id, so an unknown conversation changes nothing (like an SQL update). */
const updateConversation = async (id: string, data: Partial<ConversationDoc>): Promise<void> => {
  const cms = await getCms();
  await cms.update({ collection: "ai-conversations", where: { id: { equals: id } }, data, depth: 0, overrideAccess: true });
};

type Counters = Record<"input_tokens" | "output_tokens" | "cost_usd", number>;

/** `column = column + n` in the database, so parallel turns don't lose counts. False when no row matched. */
const increment = async (
  collection: "ai-conversations" | "ai-usage",
  where: { id: { equals: string } } | { month: { equals: string } },
  usage: AiUsageDelta,
): Promise<boolean> => {
  const cms = await getCms();
  const delta: Counters = { input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, cost_usd: usage.costUsd };
  const updated = await cms.db.updateOne({
    collection,
    where,
    data: {
      input_tokens: { $inc: delta.input_tokens },
      output_tokens: { $inc: delta.output_tokens },
      cost_usd: { $inc: delta.cost_usd },
      updatedAt: new Date().toISOString(),
    },
    options: { atomic: true },
  });
  return updated !== null;
};

export const payloadAssistantDriver: AssistantDriver = {
  createConversation: async (input) => {
    const cms = await getCms();
    const doc = await cms.create({
      collection: "ai-conversations",
      data: {
        page_url: input.pageUrl ?? null,
        property: input.propertyId ?? null,
        ip_hash: input.ipHash ?? null,
        turnstile_ok: input.turnstileOk ?? false,
        message_count: 0,
        input_tokens: 0,
        output_tokens: 0,
        cost_usd: 0,
      },
      depth: 0,
      overrideAccess: true,
    });
    return toConversation(doc);
  },

  fetchConversation: async (id) => {
    const doc = await findConversation(id);
    return doc ? toConversation(doc) : null;
  },

  markConversationTurnstileOk: async (id, ipHash) => updateConversation(id, { turnstile_ok: true, ip_hash: ipHash }),

  findUserMessageByClientId: async (conversationId, clientMessageId) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "ai-messages",
      where: {
        and: [
          { conversation: { equals: conversationId } },
          { client_message_id: { equals: clientMessageId } },
          { role: { equals: "user" } },
        ],
      },
      select: { createdAt: true },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    const doc = docs[0];
    return doc ? { id: doc.id, created_at: doc.createdAt } : null;
  },

  countUserMessages: async (conversationId) => {
    const cms = await getCms();
    const { totalDocs } = await cms.count({
      collection: "ai-messages",
      where: { and: [{ conversation: { equals: conversationId } }, { role: { equals: "user" } }] },
      overrideAccess: true,
    });
    return totalDocs;
  },

  countUserMessagesByIp: async (ipHash, sinceIso) => {
    const cms = await getCms();
    const { totalDocs } = await cms.count({
      collection: "ai-messages",
      where: {
        and: [
          { role: { equals: "user" } },
          { createdAt: { greater_than_equal: sinceIso } },
          { "conversation.ip_hash": { equals: ipHash } },
        ],
      },
      overrideAccess: true,
    });
    return totalDocs;
  },

  fetchMonthCostUsd: async (month) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "ai-usage",
      where: { month: { equals: month } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    return docs[0]?.cost_usd ?? 0;
  },

  addMonthlyUsage: async (month, usage) => {
    const where = { month: { equals: month } };
    if (await increment("ai-usage", where, usage)) return;
    const cms = await getCms();
    try {
      await cms.create({
        collection: "ai-usage",
        data: { month, input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, cost_usd: usage.costUsd },
        depth: 0,
        overrideAccess: true,
      });
    } catch (error) {
      // Another turn made the month's row first (`month` is unique): add to it.
      if (!(await increment("ai-usage", where, usage))) throw error;
    }
  },

  deleteConversationsBefore: async (cutoffIso) => {
    const cms = await getCms();
    const { docs, errors } = await cms.delete({
      collection: "ai-conversations",
      where: { createdAt: { less_than: cutoffIso } },
      depth: 0,
      overrideAccess: true,
    });
    if (errors.length > 0) throw new Error(`deleteConversationsBefore failed: ${errors.length} conversation(s) not deleted`);
    return docs.length;
  },

  deleteUsageBefore: async (cutoffMonth) => {
    const cms = await getCms();
    // `YYYY-MM-DD` strings sort like dates.
    const { docs, errors } = await cms.delete({
      collection: "ai-usage",
      where: { month: { less_than: cutoffMonth } },
      depth: 0,
      overrideAccess: true,
    });
    if (errors.length > 0) throw new Error(`deleteUsageBefore failed: ${errors.length} row(s) not deleted`);
    return docs.length;
  },

  fetchConversationMessages: async (conversationId, limit) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "ai-messages",
      where: { conversation: { equals: conversationId } },
      sort: ["-createdAt", "-id"],
      limit,
      depth: 0,
      overrideAccess: true,
    });
    return docs.map(toHistory).reverse();
  },

  appendMessages: async (conversationId, messages) => {
    const cms = await getCms();
    const conversation = await findConversation(conversationId);
    if (!conversation) throw new Error("appendMessages failed: conversation not found");

    // The whole batch is checked before anything is stored (the SQL insert was one statement).
    const existing = await cms.find({
      collection: "ai-messages",
      where: { conversation: { equals: conversationId } },
      select: { client_message_id: true, createdAt: true },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    });
    const seen = new Set(existing.docs.flatMap((doc) => doc.client_message_id ?? []));
    const rows = messages.map((message) => {
      if (!isMessageRole(message.role)) throw new Error("appendMessages failed: invalid message role");
      const clientId = message.client_message_id ?? null;
      if (clientId !== null) {
        if (seen.has(clientId)) throw new Error("appendMessages failed: duplicate client_message_id");
        seen.add(clientId);
      }
      return { role: message.role, content: message.content ?? "", data: toField(message.data), client_message_id: clientId };
    });

    // Distinct, increasing timestamps keep the order stable, also across two calls within one millisecond.
    const latest = existing.docs.reduce((max, doc) => Math.max(max, Date.parse(doc.createdAt)), 0);
    const base = Math.max(Date.now(), latest + 1);
    for (const [index, row] of rows.entries()) {
      await cms.create({
        collection: "ai-messages",
        data: { ...row, conversation: conversationId, createdAt: new Date(base + index).toISOString() },
        depth: 0,
        overrideAccess: true,
      });
    }
    await updateConversation(conversationId, { message_count: conversation.message_count + messages.length });
  },

  addConversationUsage: async (conversationId, usage) => {
    if (!(await increment("ai-conversations", { id: { equals: conversationId } }, usage))) {
      throw new Error("addConversationUsage failed: conversation not found");
    }
  },

  setConversationProposal: async (conversationId, proposal) =>
    updateConversation(conversationId, { proposal: toField(proposal) }),

  setConversationLead: async (conversationId, leadId) => updateConversation(conversationId, { lead: leadId }),

  findLeadConversationId: async (leadId) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "ai-conversations",
      where: { lead: { equals: leadId } },
      sort: "-createdAt",
      select: { createdAt: true },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    return docs[0]?.id ?? null;
  },
};
