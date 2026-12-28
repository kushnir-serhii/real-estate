// Relative imports only: the Payload CLI loads this file too.
import { createHash, randomBytes } from "node:crypto";
import { copyFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { CollectionSlug, DataFromCollectionSlug, Payload, RequiredDataFromCollectionSlug, Where } from "payload";

import { buildDemoSeed } from "../lib/demo/seed";
import { PHOTO_WIDTHS, PREPARED_UPLOAD } from "./collections/image-upload";
import { SKIP_REVALIDATE } from "./hooks/revalidate";
import { getMediaDir, readR2Config } from "./storage";

/**
 * Loads the typed demo seed through the Local API, in foreign-key order. Idempotent: a row that exists (by id, or by
 * its natural key) is left as it is, so edits survive a restart. SQLite demo: from `onInit`. Postgres: only by hand
 * (`pnpm payload:seed`).
 */

export type SeedReport = Partial<Record<CollectionSlug, number>>;

// The demo seed loads while a page renders, where Next forbids revalidating (and nothing is cached yet).
const QUIET = { [SKIP_REVALIDATE]: true };

/** The cover file of a post has its own id: the post id in another block. */
const coverId = (postId: string): string => postId.replace("-8003-", "-8008-");

const token = (id: string): string => createHash("sha1").update(id).digest("hex").slice(0, 10);

const placeholder = async (key: string, name: string) => {
  const data = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", key));
  return { data, name: `${name}.webp`, mimetype: "image/webp", size: data.byteLength };
};

type PropertyPhoto = DataFromCollectionSlug<"property-photos">;

/**
 * The same file under a new name, without sharp. The demo has hundreds of photo rows over a dozen placeholder files,
 * and four WebP files a row would make the first start take a minute. Local storage only.
 */
const copyUpload = async (payload: Payload, template: PropertyPhoto, name: string) => {
  const dir = getMediaDir("property-photos");
  const oldName = path.parse(template.filename ?? "").name;
  const copy = async (filename: string): Promise<string> => {
    const renamed = filename.replace(oldName, name);
    await copyFile(path.join(dir, filename), path.join(dir, renamed));
    return renamed;
  };
  const sizes: NonNullable<PropertyPhoto["sizes"]> = {};
  for (const width of PHOTO_WIDTHS) {
    const size = template.sizes?.[`w${width}`];
    if (!size?.filename) continue;
    sizes[`w${width}`] = { ...size, url: undefined, filename: await copy(size.filename) };
  }
  const { mimeType, filesize, width, height } = template;
  payload.logger.debug(`[seed] photo ${name} copied from ${oldName}`);
  return { filename: await copy(template.filename ?? ""), mimeType, filesize, width, height, sizes };
};

export const seedDemoData = async (payload: Payload, { resetSettings = false } = {}): Promise<SeedReport> => {
  const seed = buildDemoSeed(Date.now());
  const created: SeedReport = {};

  const exists = async (collection: CollectionSlug, where: Where): Promise<boolean> =>
    (await payload.count({ collection, where })).totalDocs > 0;

  /** Creates the row unless one matches `where` (default: the same id). Returns true when it created it. */
  const ensure = async <Slug extends CollectionSlug>(
    collection: Slug,
    data: RequiredDataFromCollectionSlug<Slug>,
    options: { where?: Where; file?: () => Promise<Awaited<ReturnType<typeof placeholder>>> } = {},
  ): Promise<boolean> => {
    const where = options.where ?? { id: { equals: (data as { id?: string }).id } };
    if (await exists(collection, where)) return false;
    const file = options.file ? { file: await options.file() } : {};
    await payload.create({ collection, data, depth: 0, context: QUIET, ...file });
    created[collection] = (created[collection] ?? 0) + 1;
    return true;
  };

  const stamps = (row: { created_at: string; updated_at: string }) => ({
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  for (const { id, created_at, updated_at, ...agent } of seed.agents) {
    await ensure("agents", { id, ...agent, ...stamps({ created_at, updated_at }) });
  }

  // Photo files first: a property is then created once, with its photos in order, and links them to itself.
  const photos = [...seed.property_photos].sort((a, b) => a.position - b.position);
  const canCopy = readR2Config() === null;
  const templates = new Map<string, PropertyPhoto>();
  for (const photo of photos) {
    if (await exists("property-photos", { id: { equals: photo.id } })) continue;
    const data = { id: photo.id, prefix: `properties/${photo.property_id}`, createdAt: photo.created_at };
    const template = templates.get(photo.r2_key);
    if (template) {
      await payload.create({
        collection: "property-photos",
        data: { ...data, ...(await copyUpload(payload, template, token(photo.id))) },
        // Lets a row in without a file in the request (`requireFile` in collections/image-upload.ts).
        context: { [PREPARED_UPLOAD]: true, ...QUIET },
        depth: 0,
      });
    } else {
      const doc = await payload.create({
        collection: "property-photos",
        data,
        file: await placeholder(photo.r2_key, token(photo.id)),
        context: QUIET,
        depth: 0,
      });
      if (canCopy) templates.set(photo.r2_key, doc);
    }
    created["property-photos"] = (created["property-photos"] ?? 0) + 1;
  }

  for (const { agent_id, created_at, updated_at, raw, ...property } of seed.properties) {
    await ensure("properties", {
      ...property,
      // Json columns are `Json`; Payload's type wants an object or a plain value, which it is.
      raw: raw as Record<string, unknown> | null,
      agent: agent_id,
      photos: photos.filter((photo) => photo.property_id === property.id).map((photo) => photo.id),
      ...stamps({ created_at, updated_at }),
    });
  }

  for (const { property_id, created_at, updated_at, payload: wishes, utm, ...lead } of seed.leads) {
    await ensure("leads", {
      ...lead,
      property: property_id,
      payload: wishes as Record<string, unknown> | null,
      utm: utm as Record<string, unknown> | null,
      ...stamps({ created_at, updated_at }),
    });
  }

  for (const { property_id, lead_id, created_at, updated_at, proposal, ...conversation } of seed.ai_conversations) {
    await ensure("ai-conversations", {
      ...conversation,
      property: property_id,
      lead: lead_id,
      proposal: proposal as Record<string, unknown> | null,
      ...stamps({ created_at, updated_at }),
    });
  }

  for (const { conversation_id, created_at, data, role, ...message } of seed.ai_messages) {
    await ensure("ai-messages", {
      ...message,
      // The old check constraint allows exactly these values.
      role: role as "user" | "assistant" | "tool",
      conversation: conversation_id,
      data: data as Record<string, unknown> | null,
      createdAt: created_at,
    });
  }

  for (const page of seed.pages) {
    const { slug, created_at, updated_at, ...fields } = page;
    await ensure("pages", { slug, ...fields, ...stamps({ created_at, updated_at }) }, { where: { slug: { equals: slug } } });
  }

  for (const post of seed.posts) {
    const { author_agent_id, cover_key, created_at, updated_at, category, status, ...fields } = post;
    const related = seed.post_properties
      .filter((link) => link.post_id === post.id)
      .sort((a, b) => a.position - b.position)
      .map((link) => link.property_id);
    const cover = cover_key === null ? null : coverId(post.id);
    if (cover !== null && cover_key !== null) {
      await ensure("post-covers", { id: cover, prefix: `posts/${post.id}` }, { file: () => placeholder(cover_key, token(cover)) });
    }
    await ensure("posts", {
      ...fields,
      // The old check constraints allow exactly these values.
      category: category as RequiredDataFromCollectionSlug<"posts">["category"],
      status: status as RequiredDataFromCollectionSlug<"posts">["status"],
      author: author_agent_id,
      cover,
      related_properties: related,
      ...stamps({ created_at, updated_at }),
    });
  }

  for (const visitor of seed.visitors) {
    const isNew = await ensure(
      "customers",
      {
        id: visitor.userId,
        email: visitor.email,
        name: visitor.name,
        session_version: visitor.sessionVersion,
        // Visitors sign in with Google (spec 024): nobody knows or uses this password.
        password: randomBytes(32).toString("hex"),
      },
      { where: { id: { equals: visitor.userId } } },
    );
    // Only with a new account: a property the visitor removed stays removed.
    if (!isNew) continue;
    for (const favorite of seed.favorites.filter((row) => row.user_id === visitor.userId)) {
      await ensure(
        "favorites",
        { customer: favorite.user_id, property: favorite.property_id, createdAt: favorite.created_at },
        { where: { and: [{ customer: { equals: favorite.user_id } }, { property: { equals: favorite.property_id } }] } },
      );
    }
  }

  // The global has no row until it is saved for the first time.
  const settings = await payload.findGlobal({ slug: "settings", depth: 0 });
  if (!settings.createdAt || resetSettings) {
    const { exchange_rates, properties_source, last_sync_at, sync_cursor } = seed.settings;
    await payload.updateGlobal({
      slug: "settings",
      context: QUIET,
      data: {
        // `{ UAH, EUR }` in the seed.
        exchange_rates: exchange_rates as { UAH: number; EUR: number },
        properties_source,
        last_sync_at,
        sync_cursor,
      },
    });
  }

  return created;
};
