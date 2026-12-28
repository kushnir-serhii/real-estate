// Pure: the Payload config loads this file too.

/** What a blog post may hold; the CMS enforces these on every write. */
export const POST_LIMITS = {
  title: 160,
  slug: 80,
  excerpt: 300,
  body: 100_000,
  seoTitle: 120,
  seoDescription: 320,
  tags: 10,
  tag: 30,
  coverAlt: 200,
} as const;

export const POST_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
