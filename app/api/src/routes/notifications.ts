import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { mongo } from '../lib/mongo';
import { asyncHandler } from '../lib/errors';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

function collection() {
  return mongo.db().collection('notifications');
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.query.userId ?? req.auth!.userId;
    const unreadOnly = req.query.unread === 'true';
    const filter: Record<string, unknown> = { userId };
    if (unreadOnly) filter.read = false;
    const items = await collection()
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    const unread = await collection().countDocuments({ userId, read: false });
    res.json({ items, unread });
  })
);

router.get(
  '/by-type',
  asyncHandler(async (req, res) => {
    const type = String(req.query.type ?? 'all');
    const filter: Record<string, unknown> = { userId: req.auth!.userId };
    if (type !== 'all') filter.type = { $eq: type };
    const items = await collection().find(filter).sort({ createdAt: -1 }).limit(50).toArray();
    res.json({ items });
  })
);

router.post(
  '/read',
  asyncHandler(async (req, res) => {
    await collection().updateMany({ userId: req.auth!.userId, read: false }, { $set: { read: true } });
    res.json({ ok: true });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    let id: ObjectId;
    try {
      id = new ObjectId(req.params.id);
    } catch {
      res.status(400).json({ error: 'bad_request', message: 'Invalid id' });
      return;
    }
    // Scoped to the requesting user so one user cannot touch another's notifications.
    await collection().updateOne({ _id: id, userId: req.auth!.userId }, { $set: { read: true } });
    res.json({ ok: true });
  })
);

export default router;
