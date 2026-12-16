// S3-compatible object storage (Railway bucket) for showcase films.
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

let client: S3Client | undefined;
export const storageReady = () =>
  !!(
    process.env.S3_ENDPOINT &&
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
  );
function s3() {
  if (!storageReady()) throw Error("Storage is not configured");
  client ??= new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || "auto",
    forcePathStyle: process.env.S3_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
  return client;
}
export async function putFile(key: string, path: string, type: string) {
  const { size } = await stat(path);
  await s3().send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: createReadStream(path),
      ContentLength: size,
      ContentType: type,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return size;
}
export function signedUrl(key: string, seconds = 3600) {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
    { expiresIn: seconds },
  );
}
export async function removeFile(key?: string | null) {
  if (!key) return;
  await s3().send(
    new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
  );
}
// Streams an object (or one byte range of it) so small media can be served from the site's own origin.
export async function getObject(key: string, range?: string | null) {
  const r = await s3().send(
    new GetObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      ...(range ? { Range: range } : {}),
    }),
  );
  return r;
}
