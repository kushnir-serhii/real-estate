import { afterEach, describe, expect, it, vi } from "vitest";

import { photoSrcSet, smallestPhotoUrl } from "./photo-src-set";

const SIZES = { "960": "properties/1/a-960.webp", "480": "properties/1/a-480.webp" };

afterEach(() => vi.unstubAllEnvs());

describe("Cloudflare image loader", () => {
  it("is off by default: the stored sizes", () => {
    vi.stubEnv("NEXT_PUBLIC_R2_PUBLIC_URL", "https://photos.example.com");
    expect(photoSrcSet(SIZES)).toBe(
      "https://photos.example.com/properties/1/a-480.webp 480w, https://photos.example.com/properties/1/a-960.webp 960w",
    );
  });
  it("resizes R2 photos from the widest stored file", () => {
    vi.stubEnv("NEXT_PUBLIC_R2_PUBLIC_URL", "https://photos.example.com/");
    vi.stubEnv("NEXT_PUBLIC_IMAGE_LOADER", "cloudflare");
    const widest = "https://photos.example.com/properties/1/a-960.webp";
    expect(photoSrcSet(SIZES)).toBe(
      `/cdn-cgi/image/width=480,quality=80,format=auto/${widest} 480w, /cdn-cgi/image/width=960,quality=80,format=auto/${widest} 960w`,
    );
    expect(smallestPhotoUrl({ r2_key: "x", sizes: SIZES })).toBe(
      "/cdn-cgi/image/width=480,quality=80,format=auto/https://photos.example.com/properties/1/a-480.webp",
    );
  });
  it("leaves CMS files and external photos alone", () => {
    vi.stubEnv("NEXT_PUBLIC_R2_PUBLIC_URL", "https://photos.example.com");
    vi.stubEnv("NEXT_PUBLIC_IMAGE_LOADER", "cloudflare");
    expect(photoSrcSet({ "480": "/api/cms/property-photos/file/a-480.webp" })).toBe("/api/cms/property-photos/file/a-480.webp 480w");
    expect(photoSrcSet({ "480": "https://other.example.com/a.jpg" })).toBe("https://other.example.com/a.jpg 480w");
  });
});
