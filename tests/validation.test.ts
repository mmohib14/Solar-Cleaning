import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUsPhone,
  isValidMcLeanZip,
  isValidUsPhone,
  leadSubmissionSchema,
  sanitizeCsvCell,
} from '../services/validationSchemas';
import { siteConfig } from '../config/siteConfig';

test('accepts strictly McLean VA 22101 and 22102 ZIP codes', () => {
  assert.equal(isValidMcLeanZip('22101'), true);
  assert.equal(isValidMcLeanZip('22102'), true);
  assert.equal(isValidMcLeanZip('22103'), false);
  assert.equal(isValidMcLeanZip('20001'), false);
});

test('normalizes and validates US 10-digit phone numbers', () => {
  assert.equal(isValidUsPhone('(703) 555-0148'), true);
  assert.equal(isValidUsPhone('+1 703 555 0199'), true);
  assert.equal(isValidUsPhone('703555'), false);
  assert.equal(formatUsPhone('17035550148'), '(703) 555-0148');
});

test('leadSubmissionSchema enforces TCPA consent and McLean ZIPs for Quote requests', () => {
  const missingConsent = leadSubmissionSchema.safeParse({
    name: 'Claire Donovan',
    phone: '7035550142',
    email: 'claire@example.com',
    purpose: 'Quote / Call-Back Request',
    streetAddress: '1420 Kirby Rd',
    zip: '22101',
    panelCount: 22,
    tcpaConsent: false,
  });
  assert.equal(missingConsent.success, false);

  const nonMclean = leadSubmissionSchema.safeParse({
    name: 'Claire Donovan',
    phone: '7035550142',
    email: 'claire@example.com',
    purpose: 'Quote / Call-Back Request',
    streetAddress: '123 Main St',
    zip: '22042',
    panelCount: 22,
    tcpaConsent: true,
  });
  assert.equal(nonMclean.success, false);

  const valid = leadSubmissionSchema.safeParse({
    name: 'Claire Donovan',
    phone: '7035550142',
    email: 'claire@example.com',
    purpose: 'Quote / Call-Back Request',
    streetAddress: '1420 Kirby Rd',
    zip: '22101',
    panelCount: 22,
    tcpaConsent: true,
  });
  assert.equal(valid.success, true);
});

test('blocks honeypot spam and validates 1-5 rating on Reviews', () => {
  const spam = leadSubmissionSchema.safeParse({
    name: 'Bot',
    phone: '7035550199',
    email: 'bot@example.com',
    purpose: 'Other',
    message: 'Spam link',
    tcpaConsent: true,
    _hp: 'http://spam.invalid',
  });
  assert.equal(spam.success, false);

  const badReview = leadSubmissionSchema.safeParse({
    name: 'Homeowner',
    phone: '7035550199',
    email: 'home@example.com',
    purpose: 'Review',
    rating: 6,
    message: 'Great job',
    tcpaConsent: true,
  });
  assert.equal(badReview.success, false);
});

test('neutralizes spreadsheet formula injection in CSV export cells', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1-703-555-0148'), '"\'+1-703-555-0148"');
  assert.equal(sanitizeCsvCell('Normal McLean Lead'), '"Normal McLean Lead"');
  assert.match(siteConfig.phoneDisplay, /555-01/);
});
