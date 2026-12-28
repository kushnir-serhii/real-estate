import type { Agent, AiConversation, AiMessage, Lead, Post, Property } from "../../payload-types";

/**
 * Row shapes the facades hand out: the columns of the generated Payload types (`src/payload-types.ts`) under the site's
 * names (`created_at`, `<relation>_id`), with every column present (`null` when empty). Types only; relative import so
 * files the Payload CLI loads can use them.
 */

type Row<Doc, Keys extends keyof Doc> = { [Key in Keys]-?: Exclude<Doc[Key], undefined> };
type Timestamps = { created_at: string; updated_at: string };

/** What a json column holds. */
export type Json = Exclude<Property["raw"], undefined>;

export type Deal = Property["deal"];
export type PropertyType = Property["property_type"];
export type PropertyCurrency = NonNullable<Property["currency"]>;
export type PropertySource = Property["source"];
export type PropertyStatus = Property["status"];
export type LeadKind = Lead["kind"];
export type DeliveryStatus = Lead["plektan_status"];

export type PropertyRow = Row<
  Property,
  | "id"
  | "source"
  | "external_id"
  | "status"
  | "deal"
  | "property_type"
  | "prop_kind"
  | "price_amount"
  | "currency"
  | "price_usd"
  | "price_per_m2"
  | "area_total"
  | "area_life"
  | "area_kitchen"
  | "area_lot"
  | "room_count"
  | "storey"
  | "storeys"
  | "repair"
  | "wall_material"
  | "housing_class"
  | "is_newbuilding"
  | "is_exclusive"
  | "locality"
  | "district"
  | "microdistrict"
  | "metro"
  | "street"
  | "house"
  | "lat"
  | "lng"
  | "title"
  | "description"
  | "slug"
  | "raw"
  | "seo_title"
  | "seo_description"
  | "published_at"
  | "hidden_at"
  | "source_updated_at"
  | "synced_at"
> &
  Timestamps & {
    agent_id: string | null;
    // Nullable in the database (the CMS shows them only for a fitting deal and type); empty reads as «not marked».
    is_eoselya: boolean;
    has_shelter: boolean;
    has_backup_power: boolean;
  };

export type PropertyPhotoRow = {
  id: string;
  property_id: string;
  position: number;
  /** The storage key (or URL) `photoUrl()` takes. */
  r2_key: string;
  width: number | null;
  height: number | null;
  /** `{ "<width>": "<key>" }`. */
  sizes: Json;
  source_url: string | null;
  created_at: string;
};

export type AgentRow = Row<Agent, "id" | "source" | "external_id" | "name" | "email" | "is_active"> &
  Timestamps & { phones: string[]; photo_url: string | null };

export type PageRow = Timestamps & {
  slug: string;
  title: string;
  body: string;
  seo_title: string | null;
  seo_description: string | null;
  is_draft: boolean;
  noindex: boolean;
};

export type PostRow = Row<
  Post,
  "id" | "slug" | "title" | "category" | "status" | "cover_alt" | "published_at" | "seo_title" | "seo_description" | "noindex"
> &
  Timestamps & {
    excerpt: string;
    body: string;
    tags: string[];
    cover_key: string | null;
    author_agent_id: string | null;
  };

export type LeadRow = Row<
  Lead,
  | "id"
  | "kind"
  | "name"
  | "phone"
  | "email"
  | "message"
  | "payload"
  | "page_url"
  | "utm"
  | "consent_at"
  | "client_request_id"
  | "plektan_status"
  | "plektan_attempts"
  | "plektan_error"
  | "plektan_next_attempt_at"
  | "plektan_alerted_at"
  | "plektan_item_id"
  | "telegram_status"
  | "telegram_attempts"
  | "telegram_error"
  | "telegram_next_attempt_at"
  | "telegram_alerted_at"
> &
  Timestamps & { property_id: string | null };

export type AiConversationRow = Row<
  AiConversation,
  | "id"
  | "page_url"
  | "proposal"
  | "message_count"
  | "input_tokens"
  | "output_tokens"
  | "cost_usd"
  | "ip_hash"
  | "turnstile_ok"
> &
  Timestamps & { property_id: string | null; lead_id: string | null };

export type AiMessageRow = Row<AiMessage, "id" | "role" | "data" | "client_message_id"> & {
  conversation_id: string;
  content: string;
  created_at: string;
};

export type AiUsageRow = {
  month: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  updated_at: string;
};
