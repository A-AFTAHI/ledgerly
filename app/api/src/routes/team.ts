import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { asyncHandler, notFound, badRequest, forbidden } from '../lib/errors';
import { parse } from '../lib/validation';
import { requireAuth } from '../middleware/auth';
import { requireMinRole } from '../middleware/rbac';
import { atLeast, type RoleName } from '../lib/roles';
import { hashPassword } from '../lib/password';
import { secureToken } from '../lib/tokens';
import { enqueue } from '../lib/queue';

const router = Router();

const ROLES = ['owner', 'admin', 'accountant', 'employee'] as const;

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({
      where: { orgId: req.auth!.orgId },
      select: { id: true, name: true, email: true, role: true, createdAt: true, lastLoginAt: true },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ items: users });
  })
);

router.post(
  '/invite',
  requireAuth,
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const { email, role } = parse(
      z.object({ email: z.string().email(), role: z.enum(ROLES) }),
      req.body
    );
    // An inviter may not grant a role above their own.
    if (!atLeast(req.auth!.role, role as RoleName)) {
      throw forbidden('You cannot grant a role higher than your own');
    }
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) throw badRequest('A user with this email already exists');

    const token =
      Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    const invitation = await prisma.invitation.create({
      data: {
        orgId: req.auth!.orgId,
        email: email.toLowerCase(),
        role,
        token,
        invitedById: req.auth!.userId,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    await enqueue('send_email', {
      template: 'invitation',
      orgId: req.auth!.orgId,
      to: email.toLowerCase(),
      token,
    });
    res.status(201).json({ id: invitation.id, email: invitation.email, role: invitation.role });
  })
);

router.get(
  '/invitations',
  requireAuth,
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const items = await prisma.invitation.findMany({
      where: { orgId: req.auth!.orgId, acceptedAt: null },
      select: { id: true, email: true, role: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  })
);

// Public: accept an invitation and create the account.
router.post(
  '/accept',
  asyncHandler(async (req, res) => {
    const { email, token, name, password } = parse(
      z.object({
        email: z.string().email(),
        token: z.string().min(10),
        name: z.string().min(1).max(60),
        password: z.string().min(8).max(200),
      }),
      req.body
    );
    const invite = await prisma.invitation.findFirst({
      where: { email: email.toLowerCase(), acceptedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!invite || invite.token !== token || invite.expiresAt < new Date()) {
      throw badRequest('Invalid or expired invitation');
    }
    const existing = await prisma.user.findUnique({ where: { email: invite.email } });
    if (existing) throw badRequest('A user with this email already exists');

    const user = await prisma.user.create({
      data: {
        orgId: invite.orgId,
        email: invite.email,
        name,
        passwordHash: await hashPassword(password),
        role: invite.role,
      },
    });
    await prisma.invitation.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } });
    res.status(201).json({ id: user.id, email: user.email, role: user.role });
  })
);

router.patch(
  '/:userId/role',
  requireAuth,
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    const { role } = parse(z.object({ role: z.enum(ROLES) }), req.body);
    if (req.params.userId === req.auth!.userId) throw badRequest('You cannot change your own role');
    if (!atLeast(req.auth!.role, role as RoleName)) {
      throw forbidden('You cannot grant a role higher than your own');
    }
    const target = await prisma.user.findFirst({
      where: { id: req.params.userId, orgId: req.auth!.orgId },
    });
    if (!target) throw notFound('User not found');
    if (target.role === 'owner') {
      const owners = await prisma.user.count({ where: { orgId: req.auth!.orgId, role: 'owner' } });
      if (owners <= 1) throw badRequest('An organization must keep at least one owner');
    }
    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { role },
      select: { id: true, name: true, role: true },
    });
    res.json(updated);
  })
);

router.delete(
  '/:userId',
  requireAuth,
  requireMinRole('admin'),
  asyncHandler(async (req, res) => {
    if (req.params.userId === req.auth!.userId) throw badRequest('You cannot remove yourself');
    const target = await prisma.user.findFirst({
      where: { id: req.params.userId, orgId: req.auth!.orgId },
    });
    if (!target) throw notFound('User not found');
    if (target.role === 'owner') {
      const owners = await prisma.user.count({ where: { orgId: req.auth!.orgId, role: 'owner' } });
      if (owners <= 1) throw badRequest('An organization must keep at least one owner');
    }
    await prisma.user.delete({ where: { id: target.id } });
    res.status(204).end();
  })
);

export default router;
