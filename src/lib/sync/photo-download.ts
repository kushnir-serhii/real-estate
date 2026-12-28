import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { FIXTURE_PHOTO_BASE_URL } from "@/lib/plektan/fixtures/data";

/** The parts of the photo step both data drivers share: fetching from Plektan (or the fixtures) and counting. */

const DOWNLOAD_TIMEOUT_MS = 20_000;
const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const AGENT_FIXTURE_BASE_URL = "https://plektan.example/agents";

export type PhotoStats = {
  /** Photos fetched from Plektan (or the local fixture files). */
  downloaded: number;
  /** Files written to the storage (R2 or the local folder). */
  uploaded: number;
  /** Photos removed because Plektan no longer lists them. */
  deleted: number;
  /** Photos that could not be fetched / converted / stored; retried next run. */
  failed: number;
};

export const createPhotoStats = (): PhotoStats => ({ downloaded: 0, uploaded: 0, deleted: 0, failed: 0 });

export const shortHash = (value: string): string => createHash("sha1").update(value).digest("hex").slice(0, 10);

export const describeError = (error: unknown): string => (error instanceof Error ? error.message : "unknown error");

const isPlektanFixtureMode = (): boolean => (process.env.PLEKTAN_API_KEY?.trim() ?? "") === "";

// ---- download ---------------------------------------------------------------

const readFixtureFile = async (url: string): Promise<Buffer | null> => {
  if (url.startsWith(`${FIXTURE_PHOTO_BASE_URL}/`)) {
    const name = path.basename(url.slice(FIXTURE_PHOTO_BASE_URL.length + 1)).replace(/\.[a-z]+$/i, "");
    if (!/^[a-z0-9-]+$/i.test(name)) throw new Error("unexpected fixture photo name");
    return readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", "placeholders", `${name}.webp`));
  }
  if (url.startsWith(`${AGENT_FIXTURE_BASE_URL}/`)) {
    // No local file for people: a plain square stands in.
    return sharp({ create: { width: 512, height: 512, channels: 3, background: "#9aa5b1" } })
      .png()
      .toBuffer();
  }
  return null;
};

export const download = async (url: string): Promise<Buffer> => {
  if (isPlektanFixtureMode()) {
    const local = await readFixtureFile(url);
    if (local !== null) return local;
  }
  if (!/^https?:\/\//i.test(url)) throw new Error("not an http(s) URL");
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const type = response.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("image/")) throw new Error("not an image");
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_DOWNLOAD_BYTES) throw new Error("image too large");
  const body = Buffer.from(await response.arrayBuffer());
  if (body.length > MAX_DOWNLOAD_BYTES) throw new Error("image too large");
  return body;
};
