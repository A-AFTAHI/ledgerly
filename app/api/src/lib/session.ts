import { redis } from './redis';
import { secureToken } from './tokens';
import { config } from '../config';

const PREFIX = 'sess:';

export interface SessionData {
  userId: string;
  orgId: string;
  role: string;
  pending2fa?: boolean;
  createdAt: number;
}

export async function createSession(data: SessionData, ttlSeconds = config.sessionTtlSeconds): Promise<string> {
  const id = secureToken(32);
  await redis.set(PREFIX + id, JSON.stringify(data), 'EX', ttlSeconds);
  return id;
}

export async function getSession(id: string | undefined): Promise<SessionData | null> {
  if (!id) return null;
  const raw = await redis.get(PREFIX + id);
  return raw ? (JSON.parse(raw) as SessionData) : null;
}

export async function updateSession(id: string, data: SessionData, ttlSeconds = config.sessionTtlSeconds): Promise<void> {
  await redis.set(PREFIX + id, JSON.stringify(data), 'EX', ttlSeconds);
}

export async function destroySession(id: string | undefined): Promise<void> {
  if (id) await redis.del(PREFIX + id);
}
