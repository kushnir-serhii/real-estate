import { EyeOff } from "lucide-react";

type SerpPreviewProps = {
  /** Site origin, e.g. `https://diplomathall.example`. */
  siteUrl: string;
  /** Public path of the page (`/`, `/about`). */
  path: string;
  title: string;
  description: string;
  noindex: boolean;
};

/** `https://site.example/about` -> `site.example › about`, the way Google prints it. */
const displayUrl = (siteUrl: string, path: string) => {
  let host = siteUrl;
  try {
    host = new URL(siteUrl).host;
  } catch {
    // keep the raw value
  }
  const parts = path.split("/").filter(Boolean);
  return [host, ...parts].join(" › ");
};

/** An approximate Google result card for the current values (Google may still rewrite the text). */
export const SerpPreview = ({ siteUrl, path, title, description, noindex }: SerpPreviewProps) => (
  <figure className="dh-serp">
    <figcaption className="dh-label">Як це може виглядати в Google</figcaption>
    <div className="dh-serp__card">
      {noindex && (
        <p className="dh-result dh-serp__noindex">
          <EyeOff size={16} aria-hidden="true" />
          Увімкнено «Не показувати в пошуку»: у Google цієї сторінки не буде.
        </p>
      )}
      <p className="dh-serp__url" title={`${siteUrl}${path}`}>
        {displayUrl(siteUrl, path)}
      </p>
      <p className="dh-serp__title">{title}</p>
      <p className="dh-serp__description">{description}</p>
    </div>
  </figure>
);
