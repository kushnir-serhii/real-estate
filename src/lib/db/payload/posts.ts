import "server-only";
import type { Where } from "payload";
import { BLOG_PAGE_SIZE, BLOG_RELATED_MAX } from "@/constants/blog";
import type { Agent, Post, PostCover } from "@/payload-types";
import type { PostsDriver } from "../driver-types";
import type { PostListItem } from "../post-query";
import { getCms, idOf, populated } from "./client";
import { mediaKey } from "./media-key";
import { payloadPropertiesDriver, toPropertyAgent } from "./properties";

/** Public reads as an anonymous request: published posts only, their covers, active authors. */

const LIST_SELECT = {
  slug: true,
  title: true,
  excerpt: true,
  category: true,
  tags: true,
  cover: true,
  cover_alt: true,
  published_at: true,
  updatedAt: true,
} as const;

const COVER_POPULATE = { "post-covers": { prefix: true, filename: true, url: true } } as const;

const PUBLISHED: Where = { status: { equals: "published" } };

type ListDoc = Pick<Post, "id" | keyof typeof LIST_SELECT>;

const toListItem = (doc: ListDoc): PostListItem => {
  const cover = populated<PostCover>(doc.cover);
  return {
    id: doc.id,
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt ?? "",
    category: doc.category,
    tags: doc.tags ?? [],
    cover_key: cover ? mediaKey(cover, cover.prefix) : null,
    cover_alt: doc.cover_alt ?? null,
    published_at: doc.published_at ?? null,
    updated_at: doc.updatedAt,
  };
};

const findList = async (where: Where, limit: number, page: number) => {
  const cms = await getCms();
  return cms.find({
    collection: "posts",
    where,
    select: LIST_SELECT,
    populate: COVER_POPULATE,
    sort: ["-published_at", "id"],
    limit,
    page,
    depth: 1,
    overrideAccess: false,
  });
};

export const payloadPostsDriver: PostsDriver = {
  fetchPublishedPosts: async ({ category, page }) => {
    const where: Where = category ? { and: [PUBLISHED, { category: { equals: category } }] } : PUBLISHED;
    const found = await findList(where, BLOG_PAGE_SIZE, page);
    return {
      posts: found.docs.map(toListItem),
      total: found.totalDocs,
      page,
      pageCount: Math.max(1, Math.ceil(found.totalDocs / BLOG_PAGE_SIZE)),
    };
  },

  fetchPostBySlug: async (slug) => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "posts",
      where: { and: [PUBLISHED, { slug: { equals: slug } }] },
      select: {
        ...LIST_SELECT,
        body: true,
        seo_title: true,
        seo_description: true,
        noindex: true,
        createdAt: true,
        author: true,
        related_properties: true,
      },
      populate: {
        ...COVER_POPULATE,
        agents: { name: true, phones: true, email: true, photo: true },
        "agent-photos": { prefix: true, filename: true, url: true },
        properties: { slug: true },
      },
      limit: 1,
      // 2: the author's photo.
      depth: 2,
      overrideAccess: false,
    });
    const doc = docs[0];
    if (!doc) return null;

    // The related cards go through the catalog's own read, so only published ones come back (a «sold» one is dropped).
    const ids = (doc.related_properties ?? []).flatMap((value) => idOf(value) ?? []);
    const found = await payloadPropertiesDriver.fetchPropertiesByIds(ids);
    const related = found.flatMap((item) => (item.kind === "published" ? [item.property] : [])).slice(0, BLOG_RELATED_MAX);
    // An inactive author isn't readable, so it stays an id here: no author.
    const author = populated<Agent>(doc.author);

    return {
      ...toListItem(doc),
      body: doc.body ?? "",
      seo_title: doc.seo_title ?? null,
      seo_description: doc.seo_description ?? null,
      noindex: doc.noindex,
      created_at: doc.createdAt,
      author: author ? toPropertyAgent(author) : null,
      related,
    };
  },

  fetchLatestPosts: async (count) => {
    // `limit: 0` would mean «all».
    if (count <= 0) return [];
    return (await findList(PUBLISHED, count, 1)).docs.map(toListItem);
  },

  fetchSitemapPosts: async () => {
    const cms = await getCms();
    const { docs } = await cms.find({
      collection: "posts",
      where: { and: [PUBLISHED, { noindex: { equals: false } }] },
      select: { slug: true, updatedAt: true },
      sort: ["-updatedAt", "id"],
      pagination: false,
      depth: 0,
      overrideAccess: false,
    });
    return docs.map((doc) => ({ slug: doc.slug, updated_at: doc.updatedAt }));
  },
};
