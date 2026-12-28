import "server-only";
import sharp from "sharp";
import type { AgentPhoto, Property, PropertyPhoto } from "@/payload-types";
import { describeError, download, shortHash } from "@/lib/sync/photo-download";
import type { SyncDriver } from "../driver-types";
import type { PropertyPhotosResult, SyncPhotoRequest, SyncPropertyPatch } from "../sync";
import { getCms, idOf, populated } from "./client";

/** The Plektan sync on the Local API: server code only, so access rules are bypassed, as the service role did. */

/** The column names are the same, except the agent relation. */
const toData = ({ agent_id, ...columns }: SyncPropertyPatch): Partial<Property> => ({
  // `raw` is JSON-parsed Plektan data and the codes are validated by the mapper; the generated types are narrower.
  ...(columns as Partial<Property>),
  ...(agent_id === undefined ? {} : { agent: agent_id }),
});

const updateProperty = async (id: string, data: Partial<Property>): Promise<void> => {
  await (await getCms()).update({ collection: "properties", id, data, depth: 0, overrideAccess: true });
};

/** A file the upload accepts: JPEG, PNG and WebP as they are (the CMS makes the WebP sizes), anything else as WebP. */
const toUpload = async (original: Buffer, name: string) => {
  const { format } = await sharp(original).metadata();
  const kept = format === "jpeg" || format === "png" || format === "webp" ? format : null;
  const data = kept ? original : await sharp(original).rotate().webp().toBuffer();
  const extension = kept === "jpeg" ? "jpg" : (kept ?? "webp");
  return { data, name: `${name}.${extension}`, mimetype: `image/${kept ?? "webp"}`, size: data.byteLength };
};

const filesOf = (photo: PropertyPhoto): number =>
  new Set([photo.filename, ...Object.values(photo.sizes ?? {}).map((size) => size.filename)].filter(Boolean)).size;

/** The order lives in `properties.photos`, the files in `property-photos` (deleting a document removes its files). */
const syncPropertyPhotos = async ({ propertyId, sources, stats, log }: SyncPhotoRequest): Promise<PropertyPhotosResult> => {
  const cms = await getCms();
  const [property, { docs }] = await Promise.all([
    cms.findByID({ collection: "properties", id: propertyId, select: { photos: true }, depth: 0, overrideAccess: true }),
    cms.find({
      collection: "property-photos",
      where: { property: { equals: propertyId } },
      select: { source_url: true },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
  ]);
  const before = (property.photos ?? []).flatMap((photo) => idOf(photo) ?? []);
  const stored = new Map<string, string>();
  for (const photo of docs) if (photo.source_url && !stored.has(photo.source_url)) stored.set(photo.source_url, photo.id);

  const after: string[] = [];
  let failed = 0;
  for (const source of new Set(sources)) {
    const kept = stored.get(source);
    if (kept !== undefined) {
      after.push(kept);
      continue;
    }
    try {
      const original = await download(source);
      stats.downloaded += 1;
      const photo = await cms.create({
        collection: "property-photos",
        data: { property: propertyId, source_url: source, prefix: `properties/${propertyId}` },
        // The local folder is flat, so the name carries the property too.
        file: await toUpload(original, shortHash(`${propertyId}:${source}`)),
        depth: 0,
        overrideAccess: true,
      });
      stats.uploaded += filesOf(photo);
      after.push(photo.id);
    } catch (error) {
      failed += 1;
      stats.failed += 1;
      log(`sync: photo of property ${propertyId} failed: ${describeError(error)}`);
    }
  }

  const changed = before.join() !== after.join();
  if (changed) await updateProperty(propertyId, { photos: after });

  const removed = [...new Set([...before, ...docs.map((photo) => photo.id)])].filter((id) => !after.includes(id));
  if (removed.length > 0) {
    const result = await cms.delete({
      collection: "property-photos",
      where: { id: { in: removed } },
      depth: 0,
      overrideAccess: true,
    });
    if (result.errors.length > 0) throw new Error(`sync: deleting ${result.errors.length} photo(s) failed`);
    stats.deleted += result.docs.length;
  }
  return { changed: changed || removed.length > 0, failed };
};

export const payloadSyncDriver: SyncDriver = {
  fetchProperties: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "properties",
      where: { source: { equals: "plektan" } },
      select: {
        external_id: true,
        slug: true,
        status: true,
        source_updated_at: true,
        published_at: true,
        agent: true,
        locality: true,
        district: true,
        street: true,
        house: true,
        lat: true,
        lng: true,
      },
      sort: "id",
      pagination: false,
      depth: 0,
      overrideAccess: true,
    });
    return docs.map((doc) => ({
      id: doc.id,
      external_id: doc.external_id ?? null,
      slug: doc.slug,
      status: doc.status,
      source_updated_at: doc.source_updated_at ?? null,
      published_at: doc.published_at ?? null,
      agent_id: idOf(doc.agent),
      locality: doc.locality ?? null,
      district: doc.district ?? null,
      street: doc.street ?? null,
      house: doc.house ?? null,
      lat: doc.lat ?? null,
      lng: doc.lng ?? null,
    }));
  },

  insertProperty: async (row, slug) => {
    const cms = await getCms();
    const taken = async (): Promise<boolean> =>
      (await cms.count({ collection: "properties", where: { slug: { equals: slug } }, overrideAccess: true })).totalDocs > 0;
    if (await taken()) return { ok: false, reason: "slug_taken" };
    const doc = await cms.create({
      collection: "properties",
      // The mapper always sets the required fields; `toData` types them as a partial patch.
      data: { ...toData(row), slug } as Property,
      depth: 0,
      overrideAccess: true,
    });
    return { ok: true, id: doc.id, slug: doc.slug };
  },

  updateProperty: async (id, patch) => updateProperty(id, toData(patch)),

  hideProperties: async (ids) => {
    // One by one: the `hidden_at` hook looks at each document's previous state.
    for (const id of ids) await updateProperty(id, { status: "hidden" });
  },

  syncPropertyPhotos,

  fetchAgents: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "agents",
      where: { source: { equals: "plektan" } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    });
    return docs.map((doc) => ({
      id: doc.id,
      external_id: doc.external_id ?? null,
      name: doc.name,
      phones: doc.phones ?? [],
      email: doc.email ?? null,
      is_active: doc.is_active,
    }));
  },

  insertAgent: async (externalId, agent) => {
    const cms = await getCms();
    const doc = await cms.create({
      collection: "agents",
      data: { ...agent, source: "plektan", external_id: externalId },
      depth: 0,
      overrideAccess: true,
    });
    return doc.id;
  },

  updateAgent: async (id, agent) => {
    await (await getCms()).update({ collection: "agents", id, data: agent, depth: 0, overrideAccess: true });
  },

  deactivateAgents: async (ids) => {
    const cms = await getCms();
    const { errors } = await cms.update({
      collection: "agents",
      where: { id: { in: [...ids] } },
      data: { is_active: false },
      depth: 0,
      overrideAccess: true,
    });
    if (errors.length > 0) throw new Error(`sync: deactivating ${errors.length} agent(s) failed`);
  },

  fetchAgentPhotoSources: async (ids) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "agents",
      where: { id: { in: [...ids] } },
      select: { photo: true },
      populate: { "agent-photos": { source_url: true } },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    });
    return new Map(docs.map((doc) => [doc.id, populated<AgentPhoto>(doc.photo)?.source_url ?? null]));
  },

  setAgentPhoto: async (id, { sourceUrl, data }) => {
    const cms = await getCms();
    const agent = await cms.findByID({
      collection: "agents",
      id,
      select: { photo: true },
      populate: { "agent-photos": { source_url: true } },
      depth: 1,
      overrideAccess: true,
    });
    const previous = populated<AgentPhoto>(agent.photo);
    const photo = await cms.create({
      collection: "agent-photos",
      data: { source_url: sourceUrl, prefix: "agents" },
      file: await toUpload(data, `${id}-${shortHash(sourceUrl)}`),
      depth: 0,
      overrideAccess: true,
    });
    await cms.update({ collection: "agents", id, data: { photo: photo.id }, depth: 0, overrideAccess: true });
    // A photo uploaded by hand is kept (it has no source); a synced one goes with its files.
    if (previous?.source_url) await cms.delete({ collection: "agent-photos", id: previous.id, depth: 0, overrideAccess: true });
  },

  saveSyncState: async (state) => {
    await (await getCms()).updateGlobal({ slug: "settings", data: state, depth: 0, overrideAccess: true });
  },
};
