// Relative imports only: the Payload CLI loads this file too.
import path from "node:path";
import { s3Storage } from "@payloadcms/storage-s3";

/**
 * Where the CMS keeps files. R2 (S3 API) only when every `R2_*` value is set; otherwise a local, git-ignored folder
 * next to the demo database. Vercel: only /tmp is writable (per instance).
 */

type Env = Record<string, string | undefined>;

export const getDataDir = (env: Env = process.env): string =>
  env.PAYLOAD_DATA_DIR?.trim() || (env.VERCEL ? "/tmp" : ".data");

export const getMediaDir = (collection: string): string =>
  path.resolve(/* turbopackIgnore: true */ process.cwd(), getDataDir(), "media", collection);

export type R2Config = { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string };

export const readR2Config = (env: Env = process.env): R2Config | null => {
  const accountId = env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = env.R2_BUCKET?.trim() ?? "";
  if (accountId === "" || accessKeyId === "" || secretAccessKey === "" || bucket === "") return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
};

/**
 * `alwaysInsertFields` keeps the columns (`prefix`, …) the same with and without R2, so one Postgres migration fits
 * both. The prefixes are today's key layout (`properties/<id>/…`, `posts/<id>/…`, `agents/…`).
 */
export const getStoragePlugin = (r2: R2Config | null = readR2Config()) =>
  s3Storage({
    enabled: r2 !== null,
    alwaysInsertFields: true,
    bucket: r2?.bucket ?? "",
    config: r2
      ? {
          region: "auto",
          endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
          credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
          // R2 doesn't accept the SDK's default CRC checksums on every call.
          requestChecksumCalculation: "WHEN_REQUIRED",
          responseChecksumValidation: "WHEN_REQUIRED",
        }
      : {},
    collections: {
      "property-photos": { prefix: "properties" },
      "post-covers": { prefix: "posts" },
      "agent-photos": { prefix: "agents" },
    },
  });
