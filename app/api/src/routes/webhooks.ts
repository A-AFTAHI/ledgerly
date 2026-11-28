import { Router } from 'express';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { assertSafeUrl } from '../lib/urlGuard';

const router = Router();
router.use(requireAuth, requireMinRole('admin'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await prisma.webhook.findMany({
      where: { orgId: req.auth!.orgId },
      select: { id: true, url: true, events: true, active: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { url, events } = parse(
      z.object({ url: z.string().url(), events: z.string().max(200).default('*') }),
      req.body
    );
    await assertSafeUrl(url);
    const webhook = await prisma.webhook.create({
      data: {
        orgId: req.auth!.orgId,
        url,
        events,
        secret: randomBytes(16).toString('hex'),
      },
      select: { id: true, url: true, events: true, active: true },
    });
    res.status(201).json(webhook);
  })
);

router.post(
  '/:id/test',
  asyncHandler(async (req, res) => {
    const webhook = await prisma.webhook.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!webhook) throw notFound('Webhook not found');

    const target = await assertSafeUrl(webhook.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(target, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-ledgerly-event': 'ping' },
        body: JSON.stringify({ event: 'ping', at: new Date().toISOString() }),
        signal: controller.signal,
      });
      res.json({ ok: true, status: response.status });
    } catch {
      res.json({ ok: false, status: 0 });
    } finally {
      clearTimeout(timer);
    }
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.webhook.findFirst({
      where: { id: req.params.id, orgId: req.auth!.orgId },
    });
    if (!existing) throw notFound('Webhook not found');
    await prisma.webhook.delete({ where: { id: existing.id } });
    res.status(204).end();
  })
);

export default router;
