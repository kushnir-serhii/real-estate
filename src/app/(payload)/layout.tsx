import config from "@payload-config";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import type { ServerFunctionClient } from "payload";
import "@payloadcms/next/css";

import { cormorantSc } from "@/app/fonts/cormorant-sc";
import { sofiaSansCyrillic, sofiaSansLatin } from "@/app/fonts/sofia-sans";
import { importMap } from "./admin/importMap";
// After Payload's own CSS: the brand theme (colours, radii, no shadows) and our admin components. Never the site's
// `globals.css`: Tailwind's reset would fight Payload's styles.
import "./admin.css";

const serverFunction: ServerFunctionClient = async (args) => {
  "use server";
  return handleServerFunctions({ ...args, config, importMap });
};

// Sofia Sans for the whole admin, Cormorant SC for the logo wordmark (the same self-hosted files as the site).
const FONT_VARIABLES = [sofiaSansLatin.variable, sofiaSansCyrillic.variable, cormorantSc.variable].join(" ");

const PayloadLayout = ({ children }: { children: React.ReactNode }) => (
  <RootLayout config={config} importMap={importMap} serverFunction={serverFunction} htmlProps={{ className: FONT_VARIABLES }}>
    {children}
  </RootLayout>
);

export default PayloadLayout;
