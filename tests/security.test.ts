import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import sharp from 'sharp';
import { createSignedSessionToken, verifySignedSessionToken } from '../middleware/authMiddleware';
import { verifyCsrfTokenSignature } from '../middleware/csrfMiddleware';
import { formatEasternDateTime } from '../services/emailService';

test('session tokens sign and reject tampered payloads', () => {
  const token = createSignedSessionToken({
    sub: 1,
    email: 'owner@mcleansolarwash.com',
    name: 'Owner',
    role: 'admin',
    sv: 1,
  });

  const decoded = verifySignedSessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.email, 'owner@mcleansolarwash.com');

  const tampered = token.slice(0, -4) + 'AAAA';
  assert.equal(verifySignedSessionToken(tampered), null);
});

test('CSRF signature verification rejects forged tokens', () => {
  assert.equal(verifyCsrfTokenSignature('short.bad'), false);
  assert.equal(verifyCsrfTokenSignature('1234567890abcdef1234.forgedsig'), false);
});

test('Sharp strips EXIF metadata when converting uploaded images to WebP', async () => {
  const rawJpg = await sharp({
    create: { width: 32, height: 32, channels: 3, background: { r: 15, g: 23, b: 42 } },
  })
    .withMetadata({ exif: { IFD0: { Copyright: 'SECRET-CAMERA-ID-123' } } })
    .jpeg()
    .toBuffer();

  const strippedWebp = await sharp(rawJpg).rotate().webp({ quality: 84 }).toBuffer();
  const meta = await sharp(strippedWebp).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.exif, undefined);
});

test('America/New_York formatting includes Eastern Time marker across DST boundaries', () => {
  const summer = formatEasternDateTime('2026-07-15T14:00:00Z');
  const winter = formatEasternDateTime('2026-01-15T14:00:00Z');
  assert.match(summer, /10:00\sAM ET/);
  assert.match(winter, /9:00\sAM ET/);
  assert.ok(crypto.randomBytes(8).length === 8);
});
