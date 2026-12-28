import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "agent_photos" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"source_url" varchar,
  	"prefix" varchar DEFAULT 'agents',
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
  	"focal_y" numeric
  );
  
  ALTER TABLE "agents" ADD COLUMN "photo_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agent_photos_id" uuid;
  CREATE INDEX "agent_photos_updated_at_idx" ON "agent_photos" USING btree ("updated_at");
  CREATE INDEX "agent_photos_created_at_idx" ON "agent_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "agent_photos_filename_idx" ON "agent_photos" USING btree ("filename");
  ALTER TABLE "agents" ADD CONSTRAINT "agents_photo_id_agent_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."agent_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agent_photos_fk" FOREIGN KEY ("agent_photos_id") REFERENCES "public"."agent_photos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "agents_photo_idx" ON "agents" USING btree ("photo_id");
  CREATE INDEX "payload_locked_documents_rels_agent_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("agent_photos_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "agent_photos" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "agent_photos" CASCADE;
  ALTER TABLE "agents" DROP CONSTRAINT "agents_photo_id_agent_photos_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_agent_photos_fk";
  
  DROP INDEX "agents_photo_idx";
  DROP INDEX "payload_locked_documents_rels_agent_photos_id_idx";
  ALTER TABLE "agents" DROP COLUMN "photo_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "agent_photos_id";`)
}
