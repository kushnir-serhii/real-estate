import config from "@payload-config";
import { generatePageMetadata, RootPage } from "@payloadcms/next/views";
import type { Metadata } from "next";

import { importMap } from "../importMap";

type CmsPageProps = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};

export const generateMetadata = ({ params, searchParams }: CmsPageProps): Promise<Metadata> =>
  generatePageMetadata({ config, params, searchParams });

const CmsPage = ({ params, searchParams }: CmsPageProps) => RootPage({ config, params, searchParams, importMap });

export default CmsPage;
