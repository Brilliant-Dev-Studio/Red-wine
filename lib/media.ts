import "server-only";
import { randomUUID } from "node:crypto";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

export type MediaKind = "products" | "logos" | "profiles";
const bucket = process.env.EASYPOS_S3_BUCKET;
const s3 = new S3Client({ region: process.env.EASYPOS_S3_REGION ?? "ap-southeast-1" });

// Resolve the owner from the session, never from a URL. Branches share catalog photos.
function location(owner: string, kind: MediaKind, name: string) {
  if (!bucket) throw new Error("Missing media bucket");
  return { Bucket: bucket, Key: `easypos/${encodeURIComponent(owner)}/${kind}/${name}` };
}

export async function uploadPhoto(owner: string, kind: MediaKind, file: File) {
  if (!(file instanceof File) || !file.size || file.size > 800_000) {
    throw new Error("Invalid image size");
  }
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000 });
  const meta = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1) throw new Error("Invalid image");
  const size = kind === "products" ? 960 : 512;
  const Body = await image.rotate().resize(size, size, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  const name = randomUUID() + ".webp";
  await s3.send(new PutObjectCommand({ ...location(owner, kind, name), Body, ContentType: "image/webp" }));
  return `/api/media/${kind}/${name}`;
}

export async function readPhoto(owner: string, kind: MediaKind, name: string) {
  const { Body } = await s3.send(new GetObjectCommand(location(owner, kind, name)));
  return Body?.transformToWebStream();
}
