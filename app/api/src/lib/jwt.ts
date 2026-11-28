import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface ApiTokenClaims {
  sub: string;
  orgId: string;
  role: string;
}

export function signApiToken(claims: ApiTokenClaims, expiresIn: string | number = '1h'): string {
  return jwt.sign(claims, config.jwtSecret, { algorithm: 'HS256', expiresIn });
}

export function verifyApiToken(token: string): ApiTokenClaims {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as ApiTokenClaims;
}
