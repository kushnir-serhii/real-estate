import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_properties_deal" AS ENUM('sell', 'rent_long', 'rent_day');
  CREATE TYPE "public"."enum_properties_property_type" AS ENUM('flat', 'house', 'commercial', 'plot');
  CREATE TYPE "public"."enum_properties_currency" AS ENUM('UAH', 'USD', 'EUR');
  CREATE TYPE "public"."enum_properties_status" AS ENUM('published', 'hidden');
  CREATE TYPE "public"."enum_properties_source" AS ENUM('plektan', 'admin');
  CREATE TYPE "public"."enum_agents_source" AS ENUM('plektan', 'admin');
  CREATE TYPE "public"."enum_leads_kind" AS ENUM('property_request', 'general', 'ai');
  CREATE TYPE "public"."enum_leads_plektan_status" AS ENUM('pending', 'sent', 'failed', 'skipped');
  CREATE TYPE "public"."enum_leads_telegram_status" AS ENUM('pending', 'sent', 'failed', 'skipped');
  CREATE TYPE "public"."enum_ai_messages_role" AS ENUM('user', 'assistant', 'tool');
  CREATE TYPE "public"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_posts_category" AS ENUM('buyers', 'sellers', 'rent', 'market', 'tips');
  CREATE TYPE "public"."enum_settings_properties_source" AS ENUM('plektan', 'admin');
  CREATE TABLE "properties" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"deal" "enum_properties_deal" NOT NULL,
  	"property_type" "enum_properties_property_type" NOT NULL,
  	"prop_kind" varchar,
  	"price_amount" numeric,
  	"currency" "enum_properties_currency",
  	"price_usd" numeric,
  	"price_per_m2" numeric,
  	"area_total" numeric,
  	"area_life" numeric,
  	"area_kitchen" numeric,
  	"area_lot" numeric,
  	"room_count" numeric,
  	"storey" numeric,
  	"storeys" numeric,
  	"repair" varchar,
  	"wall_material" varchar,
  	"housing_class" varchar,
  	"is_newbuilding" boolean DEFAULT false NOT NULL,
  	"locality" varchar,
  	"district" varchar,
  	"street" varchar,
  	"house" varchar,
  	"lat" numeric,
  	"lng" numeric,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"status" "enum_properties_status" DEFAULT 'hidden' NOT NULL,
  	"is_exclusive" boolean DEFAULT false NOT NULL,
  	"agent_id" uuid,
  	"published_at" timestamp(3) with time zone,
  	"hidden_at" timestamp(3) with time zone,
  	"source" "enum_properties_source" DEFAULT 'admin' NOT NULL,
  	"external_id" varchar,
  	"source_updated_at" timestamp(3) with time zone,
  	"synced_at" timestamp(3) with time zone,
  	"raw" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "properties_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"property_photos_id" uuid
  );
  
  CREATE TABLE "property_photos" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"alt" varchar,
  	"property_id" uuid,
  	"source_url" varchar,
  	"prefix" varchar DEFAULT 'properties',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_w480_url" varchar,
  	"sizes_w480_width" numeric,
  	"sizes_w480_height" numeric,
  	"sizes_w480_mime_type" varchar,
  	"sizes_w480_filesize" numeric,
  	"sizes_w480_filename" varchar,
  	"sizes_w960_url" varchar,
  	"sizes_w960_width" numeric,
  	"sizes_w960_height" numeric,
  	"sizes_w960_mime_type" varchar,
  	"sizes_w960_filesize" numeric,
  	"sizes_w960_filename" varchar,
  	"sizes_w1600_url" varchar,
  	"sizes_w1600_width" numeric,
  	"sizes_w1600_height" numeric,
  	"sizes_w1600_mime_type" varchar,
  	"sizes_w1600_filesize" numeric,
  	"sizes_w1600_filename" varchar
  );
  
  CREATE TABLE "agents" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"photo_url" varchar,
  	"is_active" boolean DEFAULT true NOT NULL,
  	"source" "enum_agents_source" DEFAULT 'admin' NOT NULL,
  	"external_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "agents_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "leads" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"kind" "enum_leads_kind" NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"email" varchar,
  	"message" varchar,
  	"property_id" uuid,
  	"payload" jsonb,
  	"page_url" varchar,
  	"utm" jsonb,
  	"consent_at" timestamp(3) with time zone NOT NULL,
  	"client_request_id" varchar NOT NULL,
  	"plektan_status" "enum_leads_plektan_status" DEFAULT 'pending' NOT NULL,
  	"plektan_attempts" numeric DEFAULT 0 NOT NULL,
  	"plektan_error" varchar,
  	"plektan_next_attempt_at" timestamp(3) with time zone,
  	"plektan_alerted_at" timestamp(3) with time zone,
  	"plektan_item_id" varchar,
  	"telegram_status" "enum_leads_telegram_status" DEFAULT 'pending' NOT NULL,
  	"telegram_attempts" numeric DEFAULT 0 NOT NULL,
  	"telegram_error" varchar,
  	"telegram_next_attempt_at" timestamp(3) with time zone,
  	"telegram_alerted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ai_conversations" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"page_url" varchar,
  	"property_id" uuid,
  	"lead_id" uuid,
  	"proposal" jsonb,
  	"message_count" numeric DEFAULT 0 NOT NULL,
  	"input_tokens" numeric DEFAULT 0 NOT NULL,
  	"output_tokens" numeric DEFAULT 0 NOT NULL,
  	"cost_usd" numeric DEFAULT 0 NOT NULL,
  	"ip_hash" varchar,
  	"turnstile_ok" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ai_messages" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"conversation_id" uuid NOT NULL,
  	"role" "enum_ai_messages_role" NOT NULL,
  	"content" varchar DEFAULT '',
  	"data" jsonb,
  	"client_message_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ai_usage" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"month" varchar NOT NULL,
  	"input_tokens" numeric DEFAULT 0 NOT NULL,
  	"output_tokens" numeric DEFAULT 0 NOT NULL,
  	"cost_usd" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"excerpt" varchar DEFAULT '',
  	"body" varchar DEFAULT '',
  	"cover_id" uuid,
  	"cover_alt" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"noindex" boolean DEFAULT false NOT NULL,
  	"status" "enum_posts_status" DEFAULT 'draft' NOT NULL,
  	"published_at" timestamp(3) with time zone,
  	"category" "enum_posts_category" NOT NULL,
  	"author_id" uuid,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "posts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"properties_id" uuid
  );
  
  CREATE TABLE "post_covers" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"post_id" uuid,
  	"prefix" varchar DEFAULT 'posts',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_w480_url" varchar,
  	"sizes_w480_width" numeric,
  	"sizes_w480_height" numeric,
  	"sizes_w480_mime_type" varchar,
  	"sizes_w480_filesize" numeric,
  	"sizes_w480_filename" varchar,
  	"sizes_w960_url" varchar,
  	"sizes_w960_width" numeric,
  	"sizes_w960_height" numeric,
  	"sizes_w960_mime_type" varchar,
  	"sizes_w960_filesize" numeric,
  	"sizes_w960_filename" varchar,
  	"sizes_w1600_url" varchar,
  	"sizes_w1600_width" numeric,
  	"sizes_w1600_height" numeric,
  	"sizes_w1600_mime_type" varchar,
  	"sizes_w1600_filesize" numeric,
  	"sizes_w1600_filename" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"body" varchar DEFAULT '',
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"noindex" boolean DEFAULT false NOT NULL,
  	"is_draft" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "customers_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "customers" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"name" varchar,
  	"session_version" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "favorites" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"customer_id" uuid NOT NULL,
  	"property_id" uuid NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "settings" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"properties_source" "enum_settings_properties_source" DEFAULT 'plektan' NOT NULL,
  	"exchange_rates_uah" numeric DEFAULT 41.5 NOT NULL,
  	"exchange_rates_eur" numeric DEFAULT 0.92 NOT NULL,
  	"last_sync_at" timestamp(3) with time zone,
  	"sync_cursor" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  -- Hand-written (the generated statements can't cast integer ids to uuid). Sessions, locks, preferences and the
  -- key-value cache are thrown away; staff accounts are kept and get new ids.
  DELETE FROM "users_sessions";
  DELETE FROM "payload_locked_documents";
  DELETE FROM "payload_preferences";
  DELETE FROM "payload_kv";
  ALTER TABLE "users_sessions" DROP CONSTRAINT "users_sessions_parent_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_parent_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_users_fk";
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_parent_fk";
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_users_fk";
  ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "users" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();
  ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
  DROP SEQUENCE IF EXISTS "users_id_seq";
  ALTER TABLE "payload_kv" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_kv" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();
  ALTER TABLE "payload_kv" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
  DROP SEQUENCE IF EXISTS "payload_kv_id_seq";
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
  DROP SEQUENCE IF EXISTS "payload_locked_documents_id_seq";
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
  DROP SEQUENCE IF EXISTS "payload_preferences_id_seq";
  ALTER TABLE "payload_migrations" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_migrations" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();
  ALTER TABLE "payload_migrations" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
  DROP SEQUENCE IF EXISTS "payload_migrations_id_seq";
  ALTER TABLE "users_sessions" ALTER COLUMN "_parent_id" SET DATA TYPE uuid USING NULL;
  ALTER TABLE "payload_locked_documents_rels" ALTER COLUMN "parent_id" SET DATA TYPE uuid USING NULL;
  ALTER TABLE "payload_locked_documents_rels" ALTER COLUMN "users_id" SET DATA TYPE uuid USING NULL;
  ALTER TABLE "payload_preferences_rels" ALTER COLUMN "parent_id" SET DATA TYPE uuid USING NULL;
  ALTER TABLE "payload_preferences_rels" ALTER COLUMN "users_id" SET DATA TYPE uuid USING NULL;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users" ALTER COLUMN "role" DROP NOT NULL;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "properties_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "property_photos_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agents_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "leads_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "posts_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_covers_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pages_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "customers_id" uuid;
  ALTER TABLE "payload_preferences_rels" ADD COLUMN "customers_id" uuid;
  ALTER TABLE "properties" ADD CONSTRAINT "properties_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "properties_rels" ADD CONSTRAINT "properties_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "properties_rels" ADD CONSTRAINT "properties_rels_property_photos_fk" FOREIGN KEY ("property_photos_id") REFERENCES "public"."property_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "property_photos" ADD CONSTRAINT "property_photos_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agents_texts" ADD CONSTRAINT "agents_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "leads" ADD CONSTRAINT "leads_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_ai_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."ai_conversations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_cover_id_post_covers_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."post_covers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_agents_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_texts" ADD CONSTRAINT "posts_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_properties_fk" FOREIGN KEY ("properties_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "post_covers" ADD CONSTRAINT "post_covers_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "customers_sessions" ADD CONSTRAINT "customers_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "favorites" ADD CONSTRAINT "favorites_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "favorites" ADD CONSTRAINT "favorites_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "properties_slug_idx" ON "properties" USING btree ("slug");
  CREATE INDEX "properties_price_usd_idx" ON "properties" USING btree ("price_usd");
  CREATE INDEX "properties_area_total_idx" ON "properties" USING btree ("area_total");
  CREATE INDEX "properties_room_count_idx" ON "properties" USING btree ("room_count");
  CREATE INDEX "properties_district_idx" ON "properties" USING btree ("district");
  CREATE INDEX "properties_agent_idx" ON "properties" USING btree ("agent_id");
  CREATE INDEX "properties_published_at_idx" ON "properties" USING btree ("published_at");
  CREATE INDEX "properties_updated_at_idx" ON "properties" USING btree ("updated_at");
  CREATE INDEX "properties_created_at_idx" ON "properties" USING btree ("created_at");
  CREATE UNIQUE INDEX "source_external_id_idx" ON "properties" USING btree ("source","external_id");
  CREATE INDEX "status_deal_property_type_idx" ON "properties" USING btree ("status","deal","property_type");
  CREATE INDEX "properties_rels_order_idx" ON "properties_rels" USING btree ("order");
  CREATE INDEX "properties_rels_parent_idx" ON "properties_rels" USING btree ("parent_id");
  CREATE INDEX "properties_rels_path_idx" ON "properties_rels" USING btree ("path");
  CREATE INDEX "properties_rels_property_photos_id_idx" ON "properties_rels" USING btree ("property_photos_id");
  CREATE INDEX "property_photos_property_idx" ON "property_photos" USING btree ("property_id");
  CREATE INDEX "property_photos_updated_at_idx" ON "property_photos" USING btree ("updated_at");
  CREATE INDEX "property_photos_created_at_idx" ON "property_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "property_photos_filename_idx" ON "property_photos" USING btree ("filename");
  CREATE INDEX "property_photos_sizes_w480_sizes_w480_filename_idx" ON "property_photos" USING btree ("sizes_w480_filename");
  CREATE INDEX "property_photos_sizes_w960_sizes_w960_filename_idx" ON "property_photos" USING btree ("sizes_w960_filename");
  CREATE INDEX "property_photos_sizes_w1600_sizes_w1600_filename_idx" ON "property_photos" USING btree ("sizes_w1600_filename");
  CREATE INDEX "agents_updated_at_idx" ON "agents" USING btree ("updated_at");
  CREATE INDEX "agents_created_at_idx" ON "agents" USING btree ("created_at");
  CREATE UNIQUE INDEX "source_external_id_1_idx" ON "agents" USING btree ("source","external_id");
  CREATE INDEX "agents_texts_order_parent" ON "agents_texts" USING btree ("order","parent_id");
  CREATE INDEX "leads_kind_idx" ON "leads" USING btree ("kind");
  CREATE INDEX "leads_property_idx" ON "leads" USING btree ("property_id");
  CREATE UNIQUE INDEX "leads_client_request_id_idx" ON "leads" USING btree ("client_request_id");
  CREATE INDEX "leads_plektan_status_idx" ON "leads" USING btree ("plektan_status");
  CREATE INDEX "leads_plektan_next_attempt_at_idx" ON "leads" USING btree ("plektan_next_attempt_at");
  CREATE INDEX "leads_telegram_status_idx" ON "leads" USING btree ("telegram_status");
  CREATE INDEX "leads_telegram_next_attempt_at_idx" ON "leads" USING btree ("telegram_next_attempt_at");
  CREATE INDEX "leads_updated_at_idx" ON "leads" USING btree ("updated_at");
  CREATE INDEX "leads_created_at_idx" ON "leads" USING btree ("created_at");
  CREATE INDEX "ai_conversations_property_idx" ON "ai_conversations" USING btree ("property_id");
  CREATE INDEX "ai_conversations_lead_idx" ON "ai_conversations" USING btree ("lead_id");
  CREATE INDEX "ai_conversations_updated_at_idx" ON "ai_conversations" USING btree ("updated_at");
  CREATE INDEX "ai_conversations_created_at_idx" ON "ai_conversations" USING btree ("created_at");
  CREATE INDEX "ip_hash_createdAt_idx" ON "ai_conversations" USING btree ("ip_hash","created_at");
  CREATE INDEX "ai_messages_conversation_idx" ON "ai_messages" USING btree ("conversation_id");
  CREATE INDEX "ai_messages_updated_at_idx" ON "ai_messages" USING btree ("updated_at");
  CREATE INDEX "ai_messages_created_at_idx" ON "ai_messages" USING btree ("created_at");
  CREATE INDEX "conversation_createdAt_idx" ON "ai_messages" USING btree ("conversation_id","created_at");
  CREATE UNIQUE INDEX "conversation_client_message_id_idx" ON "ai_messages" USING btree ("conversation_id","client_message_id");
  CREATE UNIQUE INDEX "ai_usage_month_idx" ON "ai_usage" USING btree ("month");
  CREATE INDEX "ai_usage_updated_at_idx" ON "ai_usage" USING btree ("updated_at");
  CREATE INDEX "ai_usage_created_at_idx" ON "ai_usage" USING btree ("created_at");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "posts" USING btree ("slug");
  CREATE INDEX "posts_cover_idx" ON "posts" USING btree ("cover_id");
  CREATE INDEX "posts_status_idx" ON "posts" USING btree ("status");
  CREATE INDEX "posts_published_at_idx" ON "posts" USING btree ("published_at");
  CREATE INDEX "posts_category_idx" ON "posts" USING btree ("category");
  CREATE INDEX "posts_author_idx" ON "posts" USING btree ("author_id");
  CREATE INDEX "posts_updated_at_idx" ON "posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");
  CREATE INDEX "posts_texts_order_parent" ON "posts_texts" USING btree ("order","parent_id");
  CREATE INDEX "posts_rels_order_idx" ON "posts_rels" USING btree ("order");
  CREATE INDEX "posts_rels_parent_idx" ON "posts_rels" USING btree ("parent_id");
  CREATE INDEX "posts_rels_path_idx" ON "posts_rels" USING btree ("path");
  CREATE INDEX "posts_rels_properties_id_idx" ON "posts_rels" USING btree ("properties_id");
  CREATE INDEX "post_covers_post_idx" ON "post_covers" USING btree ("post_id");
  CREATE INDEX "post_covers_updated_at_idx" ON "post_covers" USING btree ("updated_at");
  CREATE INDEX "post_covers_created_at_idx" ON "post_covers" USING btree ("created_at");
  CREATE UNIQUE INDEX "post_covers_filename_idx" ON "post_covers" USING btree ("filename");
  CREATE INDEX "post_covers_sizes_w480_sizes_w480_filename_idx" ON "post_covers" USING btree ("sizes_w480_filename");
  CREATE INDEX "post_covers_sizes_w960_sizes_w960_filename_idx" ON "post_covers" USING btree ("sizes_w960_filename");
  CREATE INDEX "post_covers_sizes_w1600_sizes_w1600_filename_idx" ON "post_covers" USING btree ("sizes_w1600_filename");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "customers_sessions_order_idx" ON "customers_sessions" USING btree ("_order");
  CREATE INDEX "customers_sessions_parent_id_idx" ON "customers_sessions" USING btree ("_parent_id");
  CREATE INDEX "customers_updated_at_idx" ON "customers" USING btree ("updated_at");
  CREATE INDEX "customers_created_at_idx" ON "customers" USING btree ("created_at");
  CREATE UNIQUE INDEX "customers_email_idx" ON "customers" USING btree ("email");
  CREATE INDEX "favorites_customer_idx" ON "favorites" USING btree ("customer_id");
  CREATE INDEX "favorites_property_idx" ON "favorites" USING btree ("property_id");
  CREATE INDEX "favorites_updated_at_idx" ON "favorites" USING btree ("updated_at");
  CREATE INDEX "favorites_created_at_idx" ON "favorites" USING btree ("created_at");
  CREATE UNIQUE INDEX "customer_property_idx" ON "favorites" USING btree ("customer_id","property_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_properties_fk" FOREIGN KEY ("properties_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_property_photos_fk" FOREIGN KEY ("property_photos_id") REFERENCES "public"."property_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agents_fk" FOREIGN KEY ("agents_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leads_fk" FOREIGN KEY ("leads_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_covers_fk" FOREIGN KEY ("post_covers_id") REFERENCES "public"."post_covers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customers_fk" FOREIGN KEY ("customers_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_customers_fk" FOREIGN KEY ("customers_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_properties_id_idx" ON "payload_locked_documents_rels" USING btree ("properties_id");
  CREATE INDEX "payload_locked_documents_rels_property_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("property_photos_id");
  CREATE INDEX "payload_locked_documents_rels_agents_id_idx" ON "payload_locked_documents_rels" USING btree ("agents_id");
  CREATE INDEX "payload_locked_documents_rels_leads_id_idx" ON "payload_locked_documents_rels" USING btree ("leads_id");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_post_covers_id_idx" ON "payload_locked_documents_rels" USING btree ("post_covers_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_customers_id_idx" ON "payload_locked_documents_rels" USING btree ("customers_id");
  CREATE INDEX "payload_preferences_rels_customers_id_idx" ON "payload_preferences_rels" USING btree ("customers_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "properties" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "properties_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "property_photos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "leads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ai_conversations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ai_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ai_usage" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_covers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customers_sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "favorites" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "properties" CASCADE;
  DROP TABLE "properties_rels" CASCADE;
  DROP TABLE "property_photos" CASCADE;
  DROP TABLE "agents" CASCADE;
  DROP TABLE "agents_texts" CASCADE;
  DROP TABLE "leads" CASCADE;
  DROP TABLE "ai_conversations" CASCADE;
  DROP TABLE "ai_messages" CASCADE;
  DROP TABLE "ai_usage" CASCADE;
  DROP TABLE "posts" CASCADE;
  DROP TABLE "posts_texts" CASCADE;
  DROP TABLE "posts_rels" CASCADE;
  DROP TABLE "post_covers" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "customers_sessions" CASCADE;
  DROP TABLE "customers" CASCADE;
  DROP TABLE "favorites" CASCADE;
  DROP TABLE "settings" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_properties_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_property_photos_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_agents_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_leads_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_posts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_post_covers_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_pages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_customers_fk";
  
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT IF EXISTS "payload_preferences_rels_customers_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_properties_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_property_photos_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_agents_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_leads_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_posts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_post_covers_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_pages_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_customers_id_idx";
  DROP INDEX IF EXISTS "payload_preferences_rels_customers_id_idx";
  -- Hand-written (the generated statements can't cast integer ids to uuid). Sessions, locks, preferences and the
  -- key-value cache are thrown away; staff accounts are kept and get new ids.
  DELETE FROM "users_sessions";
  DELETE FROM "payload_locked_documents";
  DELETE FROM "payload_preferences";
  DELETE FROM "payload_kv";
  ALTER TABLE "users_sessions" DROP CONSTRAINT "users_sessions_parent_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_parent_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_users_fk";
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_parent_fk";
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_users_fk";
  CREATE SEQUENCE "users_id_seq";
  ALTER TABLE "users" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "users" ALTER COLUMN "id" SET DATA TYPE integer USING nextval('"users_id_seq"');
  ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT nextval('"users_id_seq"');
  ALTER SEQUENCE "users_id_seq" OWNED BY "users"."id";
  CREATE SEQUENCE "payload_kv_id_seq";
  ALTER TABLE "payload_kv" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_kv" ALTER COLUMN "id" SET DATA TYPE integer USING nextval('"payload_kv_id_seq"');
  ALTER TABLE "payload_kv" ALTER COLUMN "id" SET DEFAULT nextval('"payload_kv_id_seq"');
  ALTER SEQUENCE "payload_kv_id_seq" OWNED BY "payload_kv"."id";
  CREATE SEQUENCE "payload_locked_documents_id_seq";
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" SET DATA TYPE integer USING nextval('"payload_locked_documents_id_seq"');
  ALTER TABLE "payload_locked_documents" ALTER COLUMN "id" SET DEFAULT nextval('"payload_locked_documents_id_seq"');
  ALTER SEQUENCE "payload_locked_documents_id_seq" OWNED BY "payload_locked_documents"."id";
  CREATE SEQUENCE "payload_preferences_id_seq";
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" DROP DEFAULT;
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" SET DATA TYPE integer USING nextval('"payload_preferences_id_seq"');
  ALTER TABLE "payload_preferences" ALTER COLUMN "id" SET DEFAULT nextval('"payload_preferences_id_seq"');
  ALTER SEQUENCE "payload_preferences_id_seq" OWNED BY "payload_preferences"."id";
  -- "payload_migrations" keeps its uuid ids: the runner that reverts this file still reads them as uuid.
  ALTER TABLE "users_sessions" ALTER COLUMN "_parent_id" SET DATA TYPE integer USING NULL;
  ALTER TABLE "payload_locked_documents_rels" ALTER COLUMN "parent_id" SET DATA TYPE integer USING NULL;
  ALTER TABLE "payload_locked_documents_rels" ALTER COLUMN "users_id" SET DATA TYPE integer USING NULL;
  ALTER TABLE "payload_preferences_rels" ALTER COLUMN "parent_id" SET DATA TYPE integer USING NULL;
  ALTER TABLE "payload_preferences_rels" ALTER COLUMN "users_id" SET DATA TYPE integer USING NULL;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users" ALTER COLUMN "role" SET NOT NULL;
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "properties_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "property_photos_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "agents_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "leads_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "posts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_covers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "customers_id";
  ALTER TABLE "payload_preferences_rels" DROP COLUMN "customers_id";
  DROP TYPE "public"."enum_properties_deal";
  DROP TYPE "public"."enum_properties_property_type";
  DROP TYPE "public"."enum_properties_currency";
  DROP TYPE "public"."enum_properties_status";
  DROP TYPE "public"."enum_properties_source";
  DROP TYPE "public"."enum_agents_source";
  DROP TYPE "public"."enum_leads_kind";
  DROP TYPE "public"."enum_leads_plektan_status";
  DROP TYPE "public"."enum_leads_telegram_status";
  DROP TYPE "public"."enum_ai_messages_role";
  DROP TYPE "public"."enum_posts_status";
  DROP TYPE "public"."enum_posts_category";
  DROP TYPE "public"."enum_settings_properties_source";`)
}
