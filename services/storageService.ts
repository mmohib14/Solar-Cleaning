import crypto from 'crypto';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { executeSql, queryOne } from '../models/database';

export interface StoredUploadResult {
  uploadId: number;
  objectKey: string;
  storageProvider: 's3' | 'db_preview';
  byteSize: number;
  mimeType: string;
}

function getS3Config() {
  const bucket = (process.env.S3_BUCKET || '').trim();
  const accessKeyId = (process.env.S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || '').trim();
  const endpoint = (process.env.S3_ENDPOINT || '').trim();
  const region = (process.env.S3_REGION || 'us-east-1').trim();
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === 'true';

  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    bucket,
    region,
    endpoint,
    forcePathStyle,
    client: new S3Client({
      region,
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

/**
 * Strips EXIF / GPS metadata using Sharp, converts to clean WebP,
 * and uploads to S3-compatible object storage (never writing uploads to local disk).
 */
export async function stripExifAndStorePhoto(
  leadId: number,
  file: { buffer: Buffer; originalname: string; mimetype: string }
): Promise<StoredUploadResult> {
  // Re-encode image buffer without metadata (strips GPS, camera serial, EXIF, XMP, IPTC)
  const cleanBuffer = await sharp(file.buffer)
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();

  const randomKey = `leads/${leadId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const s3 = getS3Config();

  if (s3) {
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: randomKey,
        Body: cleanBuffer,
        ContentType: 'image/webp',
        Metadata: {
          leadId: String(leadId),
          exifStripped: 'true',
        },
      })
    );

    const ins = await executeSql(
      `INSERT INTO uploads (lead_id, storage_provider, object_key, original_name, mime_type, byte_size, exif_stripped, preview_blob)
       VALUES (?, 's3', ?, ?, 'image/webp', ?, 1, NULL)`,
      [leadId, randomKey, file.originalname.slice(0, 200), cleanBuffer.length]
    );

    return {
      uploadId: ins.insertId,
      objectKey: randomKey,
      storageProvider: 's3',
      byteSize: cleanBuffer.length,
      mimeType: 'image/webp',
    };
  }

  // Preview fallback when S3 credentials are unset: keep EXIF-stripped WebP in DB blob (zero local disk writes)
  const ins = await executeSql(
    `INSERT INTO uploads (lead_id, storage_provider, object_key, original_name, mime_type, byte_size, exif_stripped, preview_blob)
     VALUES (?, 'db_preview', ?, ?, 'image/webp', ?, 1, ?)`,
    [leadId, randomKey, file.originalname.slice(0, 200), cleanBuffer.length, cleanBuffer]
  );

  return {
    uploadId: ins.insertId,
    objectKey: randomKey,
    storageProvider: 'db_preview',
    byteSize: cleanBuffer.length,
    mimeType: 'image/webp',
  };
}

export async function readUploadedPhoto(uploadId: number): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const row = await queryOne<{
    storage_provider: string;
    object_key: string;
    mime_type: string;
    preview_blob: Buffer | Uint8Array | null;
  }>('SELECT storage_provider, object_key, mime_type, preview_blob FROM uploads WHERE id = ?', [uploadId]);

  if (!row) return null;

  if (row.storage_provider === 's3') {
    const s3 = getS3Config();
    if (!s3) return null;
    const obj = await s3.client.send(
      new GetObjectCommand({
        Bucket: s3.bucket,
        Key: row.object_key,
      })
    );
    if (!obj.Body) return null;
    const bytes = await obj.Body.transformToByteArray();
    return { buffer: Buffer.from(bytes), mimeType: row.mime_type || 'image/webp' };
  }

  if (row.preview_blob) {
    return { buffer: Buffer.from(row.preview_blob), mimeType: row.mime_type || 'image/webp' };
  }

  return null;
}
