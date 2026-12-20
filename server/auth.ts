import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const JWT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET debe configurarse con al menos 16 caracteres en producción.');
    }
    return 'obraflow-dev-only-secret-change-me';
  }
  return secret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export interface AuthTokenPayload {
  uid: string;
  email: string;
  displayName: string;
  iat: number;
  exp: number;
}

export function signAuthToken(user: {
  uid: string;
  email: string;
  displayName: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      iat: now,
      exp: now + JWT_TTL_SECONDS,
    })
  );
  const sig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest();
  return `${header}.${payload}.${base64UrlEncode(sig)}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Token de sesión con formato inválido.');
  }
  const [header, payload, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest();
  const actualSig = base64UrlDecode(sigB64);
  if (
    expectedSig.length !== actualSig.length ||
    !crypto.timingSafeEqual(expectedSig, actualSig)
  ) {
    throw new Error('Token de sesión no válido.');
  }
  const decoded = JSON.parse(base64UrlDecode(payload).toString('utf-8')) as AuthTokenPayload;
  const now = Math.floor(Date.now() / 1000);
  if (!decoded.exp || decoded.exp <= now || !decoded.uid) {
    throw new Error('La sesión ha expirado. Vuelve a iniciar sesión.');
  }
  return decoded;
}

export interface AuthedRequest extends Request {
  authUser?: AuthTokenPayload;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Inicia sesión para acceder a esta función.' });
    return;
  }
  try {
    req.authUser = verifyAuthToken(match[1].trim());
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Sesión no válida.',
    });
  }
}
