import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { prisma } from '../lib/prisma';
import { asyncHandler, badRequest, notFound } from '../lib/errors';
import { requireAuth } from '../middleware/auth';
import { atLeast } from '../lib/roles';
import { uploadReceipt, uploadAvatar, receiptsDir, avatarsDir, MIME_BY_EXT } from '../lib/upload';

const router = Router();
router.use(requireAuth);

router.post(
  '/receipt',
  uploadReceipt.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('No file uploaded');
    res.status(201).json({ path: req.file.filename });
  })
);

router.post(
  '/avatar',
  uploadAvatar.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('No file uploaded');
    const url = `/api/v1/uploads/avatar/${req.file.filename}`;
    await prisma.user.update({ where: { id: req.auth!.userId }, data: { avatarUrl: url } });
    res.status(201).json({ avatarUrl: url });
  })
);

function streamFile(res: import('express').Response, dir: string, name: string): void {
  const safe = path.basename(name);
  const full = path.join(dir, safe);
  if (!full.startsWith(dir) || !fs.existsSync(full)) {
    res.status(404).json({ error: 'not_found', message: 'File not found' });
    return;
  }
  const mime = MIME_BY_EXT[path.extname(safe).toLowerCase()] || 'application/octet-stream';
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `attachment; filename="${safe}"`);
  fs.createReadStream(full).pipe(res);
}

router.get(
  '/receipt',
  asyncHandler(async (req, res) => {
    const file = String(req.query.path || '');
    const full = path.join(receiptsDir, file);
    res.sendFile(full, (err) => {
      if (err) res.status(404).json({ error: 'not_found', message: 'Receipt not found' });
    });
  })
);

router.get(
  '/avatar/:name',
  asyncHandler(async (req, res) => {
    streamFile(res, avatarsDir, req.params.name);
  })
);

export default router;
