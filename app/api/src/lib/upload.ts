import multer from 'multer';
import path from 'node:path';
import type { Request } from 'express';
import { UPLOAD_ROOT, allowedMime, extForMime, ensureDir, randomFileName } from './storage';

export const receiptsDir = path.join(UPLOAD_ROOT, 'receipts');
export const avatarsDir = path.join(UPLOAD_ROOT, 'avatars');
ensureDir(receiptsDir);
ensureDir(avatarsDir);

function makeUploader(dir: string) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dir),
    // Server-generated name with an extension derived from an allow-list, never
    // the client-supplied filename.
    filename: (_req, file, cb) => cb(null, randomFileName(extForMime(file.mimetype))),
  });
  return multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req: Request, file, cb) => {
      if (allowedMime(file.mimetype)) cb(null, true);
      else cb(new Error('Unsupported file type'));
    },
  });
}

export const uploadReceipt = makeUploader(receiptsDir);
export const uploadAvatar = makeUploader(avatarsDir);

export const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
