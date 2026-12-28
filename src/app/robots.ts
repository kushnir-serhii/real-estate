import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/lib/site-url";

// `/_next/` stays crawlable: Google needs the CSS/JS to render pages. Filtered catalog URLs are not blocked
// either, so crawlers can read their `noindex, follow`. Photos the CMS serves itself (no public R2 URL) live under
// `/api/`: the longer `allow` wins for them.
const robots = (): MetadataRoute.Robots => {
  const siteUrl = getSiteUrl();
  return {
    rules: { userAgent: "*", allow: ["/", "/api/cms/*/file/"], disallow: ["/admin", "/api"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
};

export default robots;
