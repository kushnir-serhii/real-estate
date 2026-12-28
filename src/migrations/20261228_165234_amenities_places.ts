import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DATA TYPE text;
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_leads_plektan_status";
  CREATE TYPE "public"."enum_leads_plektan_status" AS ENUM('sent', 'pending', 'failed', 'skipped');
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DEFAULT 'pending'::"public"."enum_leads_plektan_status";
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DATA TYPE "public"."enum_leads_plektan_status" USING "plektan_status"::"public"."enum_leads_plektan_status";
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DATA TYPE text;
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_leads_telegram_status";
  CREATE TYPE "public"."enum_leads_telegram_status" AS ENUM('sent', 'pending', 'failed', 'skipped');
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DEFAULT 'pending'::"public"."enum_leads_telegram_status";
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DATA TYPE "public"."enum_leads_telegram_status" USING "telegram_status"::"public"."enum_leads_telegram_status";
  ALTER TABLE "pages" ALTER COLUMN "is_draft" DROP NOT NULL;
  ALTER TABLE "properties" ADD COLUMN "is_eoselya" boolean DEFAULT false;
  ALTER TABLE "properties" ADD COLUMN "has_shelter" boolean DEFAULT false;
  ALTER TABLE "properties" ADD COLUMN "has_backup_power" boolean DEFAULT false;
  ALTER TABLE "properties" ADD COLUMN "microdistrict" varchar;
  ALTER TABLE "properties" ADD COLUMN "metro" varchar;
  CREATE INDEX "properties_microdistrict_idx" ON "properties" USING btree ("microdistrict");
  CREATE INDEX "properties_metro_idx" ON "properties" USING btree ("metro");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DATA TYPE text;
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_leads_plektan_status";
  CREATE TYPE "public"."enum_leads_plektan_status" AS ENUM('pending', 'sent', 'failed', 'skipped');
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DEFAULT 'pending'::"public"."enum_leads_plektan_status";
  ALTER TABLE "leads" ALTER COLUMN "plektan_status" SET DATA TYPE "public"."enum_leads_plektan_status" USING "plektan_status"::"public"."enum_leads_plektan_status";
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DATA TYPE text;
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_leads_telegram_status";
  CREATE TYPE "public"."enum_leads_telegram_status" AS ENUM('pending', 'sent', 'failed', 'skipped');
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DEFAULT 'pending'::"public"."enum_leads_telegram_status";
  ALTER TABLE "leads" ALTER COLUMN "telegram_status" SET DATA TYPE "public"."enum_leads_telegram_status" USING "telegram_status"::"public"."enum_leads_telegram_status";
  DROP INDEX "properties_microdistrict_idx";
  DROP INDEX "properties_metro_idx";
  ALTER TABLE "pages" ALTER COLUMN "is_draft" SET NOT NULL;
  ALTER TABLE "properties" DROP COLUMN "is_eoselya";
  ALTER TABLE "properties" DROP COLUMN "has_shelter";
  ALTER TABLE "properties" DROP COLUMN "has_backup_power";
  ALTER TABLE "properties" DROP COLUMN "microdistrict";
  ALTER TABLE "properties" DROP COLUMN "metro";`)
}
