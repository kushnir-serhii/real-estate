import config from "@payload-config";
import { generatePageMetadata, NotFoundPage } from "@payloadcms/next/views";
import type { Metadata } from "next";

import { importMap } from "../importMap";

type CmsNotFoundProps = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};

export const generateMetadata = ({ params, searchParams }: CmsNotFoundProps): Promise<Metadata> =>
  generatePageMetadata({ config, params, searchParams });

const CmsNotFound = ({ params, searchParams }: CmsNotFoundProps) => NotFoundPage({ config, params, searchParams, importMap });

export default CmsNotFound;
