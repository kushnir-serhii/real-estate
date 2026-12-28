"use client";

import { useFormFields } from "@payloadcms/ui";
import type { UIFieldClientProps } from "payload";
import { useSyncExternalStore } from "react";

import { trimOnWord } from "@/features/blog/blog-seo";
import { isPageSlug, PAGE_PATHS } from "@/features/pages/page-paths";
import { pageSeoDescription, pageSeoTitleText, SEO_RECOMMENDED } from "@/features/pages/page-seo";
import { SerpPreview } from "./serp-preview";

type SerpPreviewFieldProps = UIFieldClientProps & { kind: "post" | "page" };

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** The site's address: the public env in a deploy, else (after hydration) the address the admin is open on. */
const noSubscribe = () => () => {};
const useSiteUrl = () => {
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
  return process.env.NEXT_PUBLIC_SITE_URL || origin;
};

/** A `ui` field in the SEO group of a post or a page: the Google card with the values typed so far (spec 009). */
export const SerpPreviewField = ({ kind }: SerpPreviewFieldProps) => {
  const siteUrl = useSiteUrl();
  const values = useFormFields(([fields]) => ({
    title: text(fields.title?.value),
    slug: text(fields.slug?.value),
    excerpt: text(fields.excerpt?.value),
    seo_title: text(fields.seo_title?.value),
    seo_description: text(fields.seo_description?.value),
    noindex: fields.noindex?.value === true,
  }));
  const seo = { title: values.title || "Без заголовка", seo_title: values.seo_title, seo_description: values.seo_description };
  const path =
    kind === "post" ? `/blog/${values.slug || "…"}` : isPageSlug(values.slug) ? PAGE_PATHS[values.slug] : `/${values.slug}`;
  const description =
    kind === "post"
      ? trimOnWord(values.seo_description.trim() || values.excerpt, SEO_RECOMMENDED.description.max) ||
        "Порожньо: додайте короткий опис статті або опис для пошуку."
      : pageSeoDescription(seo);
  return (
    <SerpPreview siteUrl={siteUrl} path={path} title={pageSeoTitleText(seo)} description={description} noindex={values.noindex} />
  );
};
