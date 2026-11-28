import { randomBytes } from 'node:crypto';
import fs from 'node:fs';

export const UPLOAD_ROOT = process.env.UPLOAD_DIR || '/app/uploads';

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export function allowedMime(mime: string): boolean {
  return mime in EXT_BY_MIME;
}

export function extForMime(mime: string): string {
  return EXT_BY_MIME[mime] || '';
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function randomFileName(ext: string): string {
  return randomBytes(16).toString('hex') + ext;
}
