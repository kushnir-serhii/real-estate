import type { Agent } from "./agents";
import type {
  AiConversation,
  AiHistoryMessage,
  AiMessage,
  AiUsageDelta,
  NewAiConversation,
  NewAiMessage,
  StoredProposalJson,
} from "./assistant";
import type {
  AlertChannel,
  CreateLeadResult,
  LeadAlertRow,
  LeadDeliveryUpdate,
  LeadForDelivery,
  ParsedLead,
  PropertyBrief,
} from "./leads";
import type { Page } from "./pages";
import type {
  PostDetail,
  PostFilters,
  PostListItem,
  PostPage,
  SitemapPost,
} from "./post-query";
import type {
  FavoriteProperty,
  PropertyBySlug,
  PropertyFilters,
  PropertyPage,
  PublishedPlaces,
  PublishedProperty,
  SimilarTo,
  SitemapProperty,
} from "./property-query";
import type { ExchangeRates, Settings } from "./settings";
import type {
  ExistingSyncAgent,
  ExistingSyncProperty,
  PropertyPhotosResult,
  SyncAgentWrite,
  SyncPhotoRequest,
  SyncPropertyInsert,
  SyncPropertyPatch,
} from "./sync";

/**
 * What the facades in `src/lib/db/<domain>.ts` expect from the CMS implementation in `src/lib/db/payload/`. Callers
 * never see this: they import the facades, which add caching.
 */
export type PropertiesDriver = {
  fetchPublishedProperties: (filters: PropertyFilters) => Promise<PropertyPage>;
  /** `price_usd` of the published rows matching `filters` that have a price (page and sort are ignored). The histogram bins them in `property-histogram.ts`. */
  fetchPublishedPrices: (filters: PropertyFilters) => Promise<number[]>;
  fetchPropertyBySlug: (slug: string) => Promise<PropertyBySlug | null>;
  fetchPropertiesByIds: (ids: string[]) => Promise<FavoriteProperty[]>;
  fetchSimilarProperties: (target: SimilarTo) => Promise<PublishedProperty[]>;
  /** Up to `limit` published properties for the home collection: `is_exclusive` ones first (newest first), then the most expensive published sale ones. */
  fetchExclusiveProperties: (limit: number) => Promise<PublishedProperty[]>;
  /** Distinct districts, neighbourhoods and metro stations of published properties, each sorted for Ukrainian. */
  fetchPublishedPlaces: () => Promise<PublishedPlaces>;
  fetchSitemapProperties: () => Promise<SitemapProperty[]>;
};

export type PagesDriver = {
  fetchPage: (slug: string) => Promise<Page | null>;
};

export type AgentsDriver = {
  fetchActiveAgents: () => Promise<Agent[]>;
};

export type SettingsDriver = {
  fetchSettings: () => Promise<Settings>;
  fetchExchangeRates: () => Promise<ExchangeRates>;
};

/** Leads and their delivery state. Server code only: leads are never public. */
export type LeadsDriver = {
  /** Idempotent on `client_request_id` (unique): a repeat returns the existing lead with `created: false`. */
  insertLead: (lead: ParsedLead) => Promise<CreateLeadResult>;
  fetchLeadForDelivery: (id: string) => Promise<LeadForDelivery | null>;
  updateLeadDelivery: (id: string, update: LeadDeliveryUpdate) => Promise<void>;
  fetchDueLeadIds: (params: { now: Date; staleBefore: Date; maxAttempts: number; limit: number }) => Promise<string[]>;
  /** `skipped` -> `pending` for one channel, only for leads created at or after `createdAfter`. Returns how many changed. */
  requeueSkippedLeads: (params: { channel: "plektan" | "telegram"; createdAfter: Date }) => Promise<number>;
  /**
   * Oldest first: leads with a channel `failed`, `attempts >= maxAttempts` and no `*_alerted_at` yet (either channel).
   * Raw columns; the facade decides which channels need the alert.
   */
  fetchLeadsToAlert: (params: { maxAttempts: number; limit: number }) => Promise<LeadAlertRow[]>;
  /** Sets `<channel>_alerted_at` for each listed channel. */
  markAlerted: (id: string, channels: AlertChannel[], at: Date) => Promise<void>;
  /** True only for a `published` property. */
  isPropertyPublished: (id: string) => Promise<boolean>;
  /** Any property by id (published or not), for the «similar to» wish. */
  fetchPropertyBrief: (id: string) => Promise<PropertyBrief | null>;
};

/** What the Plektan sync reads and writes (spec 003). Server code only; every method touches `source = plektan` rows. */
export type SyncDriver = {
  fetchProperties: () => Promise<ExistingSyncProperty[]>;
  insertProperty: (
    row: SyncPropertyInsert,
    slug: string,
  ) => Promise<{ ok: true; id: string; slug: string } | { ok: false; reason: "slug_taken" }>;
  updateProperty: (id: string, patch: SyncPropertyPatch) => Promise<void>;
  /** `published` -> `hidden`; the «sold» window starts now. */
  hideProperties: (ids: readonly string[]) => Promise<void>;
  /**
   * Makes the property's photos match `sources`: a stored `source_url` is kept untouched, new ones are converted and
   * stored, missing ones deleted. A photo that fails is left out and counted, never thrown.
   */
  syncPropertyPhotos: (request: SyncPhotoRequest) => Promise<PropertyPhotosResult>;
  fetchAgents: () => Promise<ExistingSyncAgent[]>;
  insertAgent: (externalId: string, agent: SyncAgentWrite) => Promise<string>;
  updateAgent: (id: string, agent: SyncAgentWrite) => Promise<void>;
  deactivateAgents: (ids: readonly string[]) => Promise<void>;
  /** Agent id -> the Plektan URL its stored photo was copied from (null: none, or uploaded by hand). */
  fetchAgentPhotoSources: (ids: readonly string[]) => Promise<Map<string, string | null>>;
  /** Stores the photo (a new upload) and drops the previous synced one. */
  setAgentPhoto: (id: string, photo: { sourceUrl: string; data: Buffer }) => Promise<void>;
  saveSyncState: (state: { last_sync_at: string; sync_cursor: string }) => Promise<void>;
};

/** AI assistant storage: conversations, messages, usage counter. Server code only. */
export type AssistantDriver = {
  createConversation: (input: NewAiConversation) => Promise<AiConversation>;
  fetchConversation: (id: string) => Promise<AiConversation | null>;
  markConversationTurnstileOk: (id: string, ipHash: string) => Promise<void>;
  findUserMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<Pick<AiMessage, "id" | "created_at"> | null>;
  countUserMessages: (conversationId: string) => Promise<number>;
  countUserMessagesByIp: (ipHash: string, sinceIso: string) => Promise<number>;
  fetchMonthCostUsd: (month: string) => Promise<number>;
  /** Atomic add to the month's counter. */
  addMonthlyUsage: (month: string, usage: AiUsageDelta) => Promise<void>;
  deleteConversationsBefore: (cutoffIso: string) => Promise<number>;
  deleteUsageBefore: (cutoffMonth: string) => Promise<number>;
  fetchConversationMessages: (conversationId: string, limit: number) => Promise<AiHistoryMessage[]>;
  appendMessages: (conversationId: string, messages: readonly NewAiMessage[]) => Promise<void>;
  addConversationUsage: (conversationId: string, usage: AiUsageDelta) => Promise<void>;
  setConversationProposal: (conversationId: string, proposal: StoredProposalJson) => Promise<void>;
  setConversationLead: (conversationId: string, leadId: string) => Promise<void>;
  /** The newest conversation linked to the lead, or null (cleaned up). */
  findLeadConversationId: (leadId: string) => Promise<string | null>;
};

/** Public blog reads (spec 015): published posts only. */
export type PostsDriver = {
  fetchPublishedPosts: (filters: PostFilters) => Promise<PostPage>;
  fetchPostBySlug: (slug: string) => Promise<PostDetail | null>;
  fetchLatestPosts: (count: number) => Promise<PostListItem[]>;
  fetchSitemapPosts: () => Promise<SitemapPost[]>;
};

/**
 * A signed-in visitor's saved properties (spec 019). Ids only, newest first, at most 100; a hidden property past its
 * sold window stays in the list (unreadable, not joined). Properties that don't exist are skipped, never an error.
 */
export type UserFavoritesDriver = {
  fetchUserFavorites(userId: string): Promise<string[] | null>;
  addUserFavorite(userId: string, propertyId: string): Promise<string[] | null>;
  removeUserFavorite(userId: string, propertyId: string): Promise<string[] | null>;
  mergeUserFavorites(userId: string, browserIds: readonly string[]): Promise<string[]>;
};
