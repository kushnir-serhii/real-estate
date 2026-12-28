import type { Metadata } from "next";

import { APP_METADATA, AppDocument } from "@/app/app-document";
import NotFound, { metadata as notFoundMetadata } from "@/app/(app)/not-found";
import { BRAND } from "@/constants/brand";

// 404 for URLs that match no route. With two root layouts (the site and the Payload admin) there is no single layout
// to render `not-found.tsx` in, so Next serves this whole document instead; it looks the same as `(app)/not-found.tsx`.
export const metadata: Metadata = {
  ...APP_METADATA,
  ...notFoundMetadata,
  // No title template here: nothing is nested under this file.
  title: `${String(notFoundMetadata.title)} — ${BRAND.name}`,
};

const GlobalNotFound = () => (
  <AppDocument>
    <NotFound />
  </AppDocument>
);

export default GlobalNotFound;
