import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { appendCookie, buildCookieAttributes, getSessionSecret } from './authMiddleware';

export const CSRF_COOKIE_NAME = 'msw_csrf';

function signCsrfToken(nonce: string): string {
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(nonce).digest('base64url');
  return `${nonce}.${sig}`;
}

export function verifyCsrfTokenSignature(token: string): boolean {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || nonce.length < 16) return false;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(nonce).digest('base64url');
  const a = Buffer.from(sig, 'utf-8');
  const b = Buffer.from(expected, 'utf-8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Ensures every HTML/page request has a valid signed CSRF token available
 * in both res.locals.csrfToken (for templates) and a cookie.
 */
export function attachCsrfToken(req: Request, res: Response, next: NextFunction): void {
  const existingCookie = req.cookies?.[CSRF_COOKIE_NAME];
  let token: string;

  if (existingCookie && verifyCsrfTokenSignature(String(existingCookie))) {
    token = String(existingCookie);
  } else {
    const nonce = crypto.randomBytes(18).toString('hex');
    token = signCsrfToken(nonce);
    const attrs = buildCookieAttributes(req, false, 8 * 60 * 60);
    appendCookie(res, `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}; ${attrs.join('; ')}`);
  }

  res.locals.csrfToken = token;
  next();
}

/**
 * Verifies same-origin Host/X-Forwarded-Host AND signed double-submit CSRF token
 * on state-changing routes.
 */
export function verifyCsrfProtection(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  // 1. Check Origin / Referer host match when present
  const originHeader = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (originHeader && expectedHost) {
    try {
      const originHost = new URL(originHeader).host;
      if (originHost !== expectedHost) {
        res.status(403).json({ error: 'Cross-origin request rejected.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid Origin header.' });
      return;
    }
  }

  // 2. Verify signed CSRF token from header or body against cookie & HMAC
  const cookieToken = String(req.cookies?.[CSRF_COOKIE_NAME] || '');
  const submittedToken = String(
    req.get('x-csrf-token') || (req.body && req.body._csrf) || ''
  );

  if (!submittedToken || !verifyCsrfTokenSignature(submittedToken)) {
    res.status(403).json({ error: 'Security token missing or expired. Please reload the page and try again.' });
    return;
  }

  // If cookie was sent by browser, ensure double-submit match
  if (cookieToken && cookieToken !== submittedToken) {
    res.status(403).json({ error: 'Security token mismatch. Please reload the page and try again.' });
    return;
  }

  next();
}
