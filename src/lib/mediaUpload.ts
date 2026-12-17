import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { COLLECTIONS, SCHEMA_LIMITS } from '../config/schema';
import { uploadMediaFile } from './api';
import { db } from './firebase';
import type { MediaAsset, UserProfile } from '../types';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const IMAGE_FILE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif';
export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 5.5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2048;

const EXT_TO_MIME: Record<string, AllowedImageMimeType> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function inferImageMimeType(file: File): AllowedImageMimeType | null {
  const rawType = (file.type || '').toLowerCase().trim();
  if (rawType === 'image/jpg' || rawType === 'image/pjpeg') return 'image/jpeg';
  if ((ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(rawType)) {
    return rawType as AllowedImageMimeType;
  }
  const ext = file.name.split('.').pop()?.toLowerCase().trim() || '';
  return EXT_TO_MIME[ext] ?? null;
}

export function validateLocalImageFile(file: File): { ok: true; mimeType: AllowedImageMimeType } | { ok: false; error: string } {
  const mimeType = inferImageMimeType(file);
  if (!mimeType) {
    return { ok: false, error: 'Unsupported image format. Please choose JPG, PNG, WebP, or GIF.' };
  }
  if (file.size === 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  if (mimeType === 'image/gif' && file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, error: 'GIF files must be 8 MB or smaller.' };
  }
  return { ok: true, mimeType };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

async function compressRasterDataUrl(
  dataUrl: string,
  preferredMime: 'image/jpeg' | 'image/webp' | 'image/png'
): Promise<{ dataUrl: string; mimeType: AllowedImageMimeType }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl, mimeType: preferredMime };
  }

  // Output JPEG for oversized PNG/JPG so high-res camera photos stay well below 8 MB
  const outputMime: AllowedImageMimeType = preferredMime === 'image/webp' ? 'image/webp' : 'image/jpeg';
  if (outputMime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  const qualities = [0.86, 0.74, 0.6];
  for (const quality of qualities) {
    const encoded = canvas.toDataURL(outputMime, quality);
    if (estimateBase64Bytes(encoded) <= MAX_IMAGE_UPLOAD_BYTES) {
      return { dataUrl: encoded, mimeType: outputMime };
    }
  }

  throw new Error('Image is still larger than 8 MB after compression. Please pick a smaller photo.');
}

function parseDataUrlMime(dataUrl: string): AllowedImageMimeType {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(dataUrl);
  const raw = (match?.[1] || '').toLowerCase();
  if (raw === 'image/jpg' || raw === 'image/pjpeg') return 'image/jpeg';
  if ((ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(raw)) {
    return raw as AllowedImageMimeType;
  }
  return 'image/jpeg';
}

export interface UploadedImageResult {
  url: string;
  mimeType: string;
  kind: 'image' | 'video';
  sizeBytes: number;
  title: string;
  asset?: MediaAsset;
}

async function registerMediaDoc(params: {
  title: string;
  url: string;
  mimeType: string;
  kind: 'image' | 'video';
  sizeBytes: number;
  folder: string;
  profile?: UserProfile | null;
}): Promise<MediaAsset | undefined> {
  if (!params.profile?.uid) return undefined;
  try {
    const cleanTitle = params.title.trim().slice(0, SCHEMA_LIMITS.mediaTitleMax) || 'uploaded-image';
    const cleanFolder = params.folder.trim().slice(0, 80) || 'general';
    const ref = await addDoc(collection(db, COLLECTIONS.media), {
      title: cleanTitle,
      url: params.url,
      mimeType: params.mimeType,
      kind: params.kind,
      sizeBytes: params.sizeBytes,
      folder: cleanFolder,
      uploadedBy: params.profile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      title: cleanTitle,
      url: params.url,
      mimeType: params.mimeType,
      kind: params.kind,
      sizeBytes: params.sizeBytes,
      folder: cleanFolder,
      uploadedBy: params.profile.uid,
    };
  } catch {
    // Non-fatal: the image file itself is already safely stored in /uploads
    return undefined;
  }
}

export async function uploadAndRegisterImage(params: {
  file: File;
  folder: string;
  profile?: UserProfile | null;
  title?: string;
}): Promise<UploadedImageResult> {
  const { file, folder, profile, title } = params;
  const validation = validateLocalImageFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  let mimeType: AllowedImageMimeType = validation.mimeType;
  let dataUrl = await readFileAsDataUrl(file);

  if (mimeType !== 'image/gif' && file.size > COMPRESS_THRESHOLD_BYTES) {
    const compressed = await compressRasterDataUrl(dataUrl, mimeType);
    dataUrl = compressed.dataUrl;
    mimeType = compressed.mimeType;
  }

  if (estimateBase64Bytes(dataUrl) > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Image exceeds the 8 MB upload limit.');
  }

  const uploaded = await uploadMediaFile({
    filename: file.name || 'image.jpg',
    mimeType,
    dataBase64: dataUrl,
  });

  const finalTitle = (title || file.name || 'uploaded-image').slice(0, SCHEMA_LIMITS.mediaTitleMax);
  const asset = await registerMediaDoc({
    title: finalTitle,
    url: uploaded.url,
    mimeType: uploaded.mimeType,
    kind: uploaded.kind,
    sizeBytes: uploaded.sizeBytes,
    folder,
    profile,
  });

  return { ...uploaded, title: finalTitle, asset };
}

export async function uploadCroppedAndRegisterImage(params: {
  dataUrl: string;
  filename: string;
  folder: string;
  profile?: UserProfile | null;
  title?: string;
}): Promise<UploadedImageResult> {
  const { dataUrl, filename, folder, profile, title } = params;
  let mimeType = parseDataUrlMime(dataUrl);
  let payloadUrl = dataUrl;

  if (mimeType !== 'image/gif' && estimateBase64Bytes(payloadUrl) > MAX_IMAGE_UPLOAD_BYTES) {
    const compressed = await compressRasterDataUrl(payloadUrl, mimeType);
    payloadUrl = compressed.dataUrl;
    mimeType = compressed.mimeType;
  }

  const uploaded = await uploadMediaFile({
    filename: filename || 'cropped-image.jpg',
    mimeType,
    dataBase64: payloadUrl,
  });

  const finalTitle = (title || filename || 'cropped-image.jpg').slice(0, SCHEMA_LIMITS.mediaTitleMax);
  const asset = await registerMediaDoc({
    title: finalTitle,
    url: uploaded.url,
    mimeType: uploaded.mimeType,
    kind: uploaded.kind,
    sizeBytes: uploaded.sizeBytes,
    folder,
    profile,
  });

  return { ...uploaded, title: finalTitle, asset };
}
