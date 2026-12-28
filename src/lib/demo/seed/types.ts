import type {
  AgentRow,
  AiConversationRow,
  AiMessageRow,
  LeadRow,
  PageRow,
  PostRow,
  PropertyPhotoRow,
  PropertyRow,
  PropertySource,
} from "../../db/rows";

/** The demo data as `buildDemoSeed` returns it; `src/payload/seed.ts` loads it into the CMS. */
export type DemoData = {
  properties: PropertyRow[];
  property_photos: PropertyPhotoRow[];
  agents: Omit<AgentRow, "photo_url">[];
  pages: PageRow[];
  posts: PostRow[];
  post_properties: { post_id: string; property_id: string; position: number }[];
  settings: {
    exchange_rates: { UAH: number; EUR: number };
    properties_source: PropertySource;
    last_sync_at: string | null;
    sync_cursor: string | null;
  };
  leads: LeadRow[];
  ai_conversations: AiConversationRow[];
  ai_messages: AiMessageRow[];
  favorites: { user_id: string; property_id: string; created_at: string }[];
  visitors: { userId: string; email: string; name: string; sessionVersion: number }[];
};
