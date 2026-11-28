import bcrypt from 'bcryptjs';

const ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

// A precomputed hash used to keep login timing uniform when an account is not
// found, so response time does not reveal whether an email exists.
export const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO3f1x3Qp3mQv3S4pO1E2n3o4p5q6r7sS';
