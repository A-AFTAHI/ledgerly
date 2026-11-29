import { Router } from 'express';
import { z } from 'zod';
import { authenticator } from 'otplib';

import { prisma } from '../lib/prisma';
import { config } from '../config';
import { asyncHandler, unauthorized, conflict, badRequest, notFound } from '../lib/errors';
import { parse } from '../lib/validation';
import { hashPassword, verifyPassword, DUMMY_HASH } from '../lib/password';
import { secureToken, sha256 } from '../lib/tokens';
import { createSession, updateSession, destroySession } from '../lib/session';
import { signApiToken } from '../lib/jwt';
import { rateLimit } from '../middleware/rateLimit';
import { requireAuth, SESSION_COOKIE } from '../middleware/auth';
import { enqueue } from '../lib/queue';
import { logger } from '../lib/logger';

const router = Router();

const secureCookie = config.appUrl.startsWith('https');
function cookieOpts(maxAgeSec?: number) {
  return {
    httpOnly: false,
    sameSite: 'none' as const,
    secure: secureCookie,
    path: '/',
    ...(maxAgeSec ? { maxAge: maxAgeSec * 1000 } : {}),
  };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || 'org';
  let slug = base;
  let i = 1;
  while (await prisma.organization.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

type UserRecord = {
  id: string;
  email: string;
  name: string;
  role: string;
  orgId: string;
  avatarUrl: string | null;
  totpEnabled: boolean;
};

function publicUser(u: UserRecord, org?: { id: string; name: string; slug: string; plan: string }) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    orgId: u.orgId,
    avatarUrl: u.avatarUrl ?? null,
    twoFactorEnabled: u.totpEnabled,
    organization: org ? { id: org.id, name: org.name, slug: org.slug, plan: org.plan } : undefined,
  };
}

const registerSchema = z.object({
  orgName: z.string().min(2).max(80),
  name: z.string().min(1).max(60),
  email: z.string().email(),
  password: z.string().min(4).max(200),
});
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  remember: z.boolean().optional(),
});
const totpSchema = z.object({ token: z.string().min(6).max(8) });
const emailSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({ token: z.string().min(10), password: z.string().min(8).max(200) });

router.post(
  '/register',
  rateLimit({ windowSec: 3600, max: 20, prefix: 'register' }),
  asyncHandler(async (req, res) => {
    const { orgName, name, email, password } = parse(registerSchema, req.body);
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) throw conflict('An account with this email already exists');

    const org = await prisma.organization.create({
      data: { name: orgName, slug: await uniqueSlug(orgName) },
    });
    const user = await prisma.user.create({
      data: {
        orgId: org.id,
        email: email.toLowerCase(),
        name,
        passwordHash: await hashPassword(password),
        role: 'owner',
      },
    });

    const sid = await createSession({
      userId: user.id,
      orgId: org.id,
      role: user.role,
      createdAt: Date.now(),
    });
    res.cookie(SESSION_COOKIE, sid, cookieOpts());
    res.status(201).json(publicUser(user, org));
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password, remember } = parse(loginSchema, req.body);
    logger.info({ email, password }, 'login attempt');
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) throw unauthorized('No account found with that email');
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw unauthorized('Incorrect password');

    if (user.totpEnabled) {
      const sid = await createSession({
        userId: user.id,
        orgId: user.orgId,
        role: user.role,
        pending2fa: true,
        createdAt: Date.now(),
      });
      res.cookie(SESSION_COOKIE, sid, cookieOpts());
      return res.json({ twoFactorRequired: true });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const ttl = remember ? config.rememberTtlSeconds : config.sessionTtlSeconds;
    const payload = { userId: user.id, orgId: user.orgId, role: user.role, createdAt: Date.now() };
    let sid = req.sessionId;
    if (sid) {
      await updateSession(sid, payload, ttl);
    } else {
      sid = await createSession(payload, ttl);
    }
    res.cookie(SESSION_COOKIE, sid, cookieOpts(remember ? config.rememberTtlSeconds : undefined));
    res.json({
      ...publicUser(user),
      apiToken: signApiToken({ sub: user.id, orgId: user.orgId, role: user.role }),
    });
  })
);

router.post(
  '/2fa/verify',
  asyncHandler(async (req, res) => {
    const { token } = parse(totpSchema, req.body);
    const sess = req.session;
    if (!sess || !sess.pending2fa || !req.sessionId) throw unauthorized();
    const user = await prisma.user.findUnique({ where: { id: sess.userId } });
    if (!user || !user.totpSecret) throw unauthorized();
    if (!authenticator.verify({ token, secret: user.totpSecret })) {
      throw unauthorized('Invalid code');
    }
    await updateSession(req.sessionId, { ...sess, pending2fa: false });
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    res.json(publicUser(user));
  })
);

router.post(
  '/logout',
  asyncHandler(async (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  })
);

router.get('/continue', (req, res) => {
  const returnTo = typeof req.query.returnTo === 'string' ? req.query.returnTo : '/app';
  res.redirect(returnTo);
});

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { organization: true },
    });
    if (!user) throw unauthorized();
    res.json(publicUser(user, user.organization));
  })
);

router.post(
  '/2fa/setup',
  requireAuth,
  asyncHandler(async (req, res) => {
    const secret = authenticator.generateSecret();
    await prisma.user.update({
      where: { id: req.auth!.userId },
      data: { totpSecret: secret, totpEnabled: false },
    });
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    const otpauth = authenticator.keyuri(user!.email, 'Ledgerly', secret);
    res.json({ secret, otpauth });
  })
);

router.post(
  '/2fa/enable',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { token } = parse(totpSchema, req.body);
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user?.totpSecret) throw badRequest('Set up 2FA first');
    if (!authenticator.verify({ token, secret: user.totpSecret })) throw badRequest('Invalid code');
    await prisma.user.update({ where: { id: user.id }, data: { totpEnabled: true } });
    res.json({ enabled: true });
  })
);

router.post(
  '/2fa/disable',
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.user.update({
      where: { id: req.auth!.userId },
      data: { totpEnabled: false, totpSecret: null },
    });
    res.json({ enabled: false });
  })
);

router.post(
  '/password/reset-request',
  rateLimit({ windowSec: 3600, max: 10, prefix: 'pwreset' }),
  asyncHandler(async (req, res) => {
    const { email } = parse(emailSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) throw notFound('No account found with that email');
    const token = secureToken(32);
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    await enqueue('password_reset_email', {
      userId: user.id,
      email: user.email,
      token,
      host: req.get('host') || '',
    });
    res.json({ ok: true });
  })
);

router.post(
  '/password/reset',
  asyncHandler(async (req, res) => {
    const { token, password } = parse(resetSchema, req.body);
    const rec = await prisma.passwordResetToken.findFirst({
      where: { tokenHash: sha256(token), expiresAt: { gt: new Date() } },
    });
    if (!rec) throw badRequest('Invalid or expired token');
    const newHash = await hashPassword(password);
    await prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: newHash } });
    res.json({ ok: true });
  })
);

export default router;
