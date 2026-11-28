import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, unauthorized, badRequest } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { verifyPassword, hashPassword } from '../lib/password';
import { renderMarkdown } from '../lib/markdown';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { organization: { select: { id: true, name: true, slug: true, plan: true } } },
    });
    if (!user) throw unauthorized();
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl,
      bioMarkdown: user.bioMarkdown,
      bioHtml: user.bioMarkdown ? renderMarkdown(user.bioMarkdown) : null,
      twoFactorEnabled: user.totpEnabled,
      organization: user.organization,
    });
  })
);

// Only self-service display fields are editable here; role and org are not.
const updateSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  bioMarkdown: z.string().max(4000).optional(),
});

router.patch(
  '/',
  asyncHandler(async (req, res) => {
    const data = parse(updateSchema, req.body);
    const user = await prisma.user.update({
      where: { id: req.auth!.userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.bioMarkdown !== undefined ? { bioMarkdown: data.bioMarkdown } : {}),
      },
      select: { id: true, name: true, bioMarkdown: true },
    });
    res.json(user);
  })
);

router.post(
  '/password',
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = parse(
      z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(200) }),
      req.body
    );
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw badRequest('Current password is incorrect');
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    res.json({ ok: true });
  })
);

export default router;
