import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { queryOne } from '../models/database';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function getSessionSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  return configured || EPHEMERAL_SESSION_SECRET;
}

export const ADMIN_COOKIE_NAME = 'msw_admin_session';

export interface AdminSessionPayload {
  sub: number;
  email: string;
  name: string;
  role: string;
  sv: number;
  exp: number;
}

export interface AdminRequest extends Request {
  adminUser?: AdminSessionPayload;
}

function signData(encoded: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
}

export function createSignedSessionToken(payload: Omit<AdminSessionPayload, 'exp'>): string {
  const full: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + 8 * 60 * 60 * 1000, // 8 hours
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = signData(encoded);
  return `${encoded}.${sig}`;
}

export function verifySignedSessionToken(token: string): AdminSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, providedSig] = parts;
    const expectedSig = signData(encoded);
    const a = Buffer.from(providedSig, 'utf-8');
    const b = Buffer.from(expectedSig, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as AdminSessionPayload;
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function buildCookieAttributes(req: Request, httpOnly: boolean, maxAgeSec: number): string[] {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const attrs = [`Path=/`, `Max-Age=${maxAgeSec}`];
  if (httpOnly) attrs.push('HttpOnly');
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs;
}

export function appendCookie(res: Response, cookieStr: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

export function setAdminSessionCookie(req: Request, res: Response, payload: Omit<AdminSessionPayload, 'exp'>): void {
  const token = createSignedSessionToken(payload);
  const attrs = buildCookieAttributes(req, true, 8 * 60 * 60);
  appendCookie(res, `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs.join('; ')}`);
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const attrs = buildCookieAttributes(req, true, 0);
  appendCookie(res, `${ADMIN_COOKIE_NAME}=; ${attrs.join('; ')}`);
}

async function resolveAdminSession(req: Request): Promise<AdminSessionPayload | null> {
  const raw = req.cookies?.[ADMIN_COOKIE_NAME];
  if (!raw || typeof raw !== 'string') return null;

  const decoded = verifySignedSessionToken(raw);
  if (!decoded) return null;

  if (decoded.sub === 0) {
    // Active only if ADMIN_PASSCODE is configured
    return (process.env.ADMIN_PASSCODE || '').trim() ? decoded : null;
  }

  const user = await queryOne<{ id: number; session_version: number; role: string }>(
    'SELECT id, session_version, role FROM users WHERE id = ?',
    [decoded.sub]
  );

  if (!user || Number(user.session_version) !== Number(decoded.sv)) {
    return null;
  }

  return decoded;
}

export async function requireAdminPage(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  const session = await resolveAdminSession(req);
  if (!session) {
    res.redirect('/admin/login');
    return;
  }
  req.adminUser = session;
  next();
}

export async function requireAdminApi(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  const session = await resolveAdminSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.adminUser = session;
  next();
}
