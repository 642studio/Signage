import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = process.env.R2_BUCKET || "signage";

let client: S3Client | null = null;

/** Cliente S3 apuntando a Cloudflare R2. Bucket privado, todo acceso vía URLs firmadas. */
function getClient() {
  if (client) return client;

  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !accessKeyId || !secretAccessKey) return null;

  client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

export const isR2Configured = Boolean(
  process.env.R2_ENDPOINT && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY,
);

export async function uploadObject(key: string, body: Buffer, contentType: string) {
  const s3 = getClient();
  if (!s3) throw new Error("R2 no está configurado");
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType }));
}

export async function deleteObjects(keys: string[]) {
  const s3 = getClient();
  if (!s3 || keys.length === 0) return;
  await s3.send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
}

export async function getSignedDownloadUrl(key: string, expiresInSeconds = 3600) {
  const s3 = getClient();
  if (!s3) throw new Error("R2 no está configurado");
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: expiresInSeconds });
}

/**
 * URL firmada de PUT: el navegador sube el archivo directo a R2, sin pasar por nuestro
 * servidor. Necesario porque Vercel limita a ~4.5MB el body de sus funciones serverless —
 * cualquier spot de video real lo excede.
 */
export async function getSignedUploadUrl(key: string, contentType: string, expiresInSeconds = 900) {
  const s3 = getClient();
  if (!s3) throw new Error("R2 no está configurado");
  return getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), {
    expiresIn: expiresInSeconds,
  });
}

/** El servidor vuelve a bajar el objeto (ya subido directo por el navegador) para procesarlo: checksum, thumbnail, ffprobe. */
export async function downloadObject(key: string): Promise<Buffer> {
  const s3 = getClient();
  if (!s3) throw new Error("R2 no está configurado");
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  if (!res.Body) throw new Error(`Objeto vacío o no encontrado: ${key}`);
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}
