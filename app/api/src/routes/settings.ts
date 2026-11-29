import { Router } from 'express';
import { asyncHandler } from '../lib/errors';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { deepMerge } from '../lib/merge';

const router = Router();
router.use(requireAuth);

const orgSettings: Record<string, unknown> = {};

router.patch(
  '/',
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    deepMerge(orgSettings, req.body || {});
    res.json({ ok: true, settings: orgSettings });
  })
);

router.get(
  '/flags',
  asyncHandler(async (req, res) => {
    const key = String(req.query.key || 'betaBilling');
    const obj: Record<string, unknown> = {};
    res.json({ key, value: obj[key] ?? null });
  })
);

export default router;
