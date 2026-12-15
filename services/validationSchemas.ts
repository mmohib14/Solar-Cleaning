import { z } from 'zod';
import { FORM_PURPOSES, siteConfig, type FormPurpose } from '../config/siteConfig';

export const ALLOWED_MCLEAN_ZIPS = ['22101', '22102'] as const;

export function normalizeDigits(input: string): string {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidUsPhone(input: string): boolean {
  return normalizeDigits(input).length === 10;
}

export function formatUsPhone(input: string): string {
  const digits = normalizeDigits(input);
  if (digits.length !== 10) return String(input || '').trim();
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function isValidMcLeanZip(zip: string): boolean {
  const clean = String(zip || '').trim();
  return (ALLOWED_MCLEAN_ZIPS as readonly string[]).includes(clean);
}

export function sanitizePlainText(input: unknown, maxLen = 2000): string {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = raw.trimStart();
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const leadSubmissionSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your full name.').max(150),
    phone: z
      .string()
      .trim()
      .refine((val) => isValidUsPhone(val), {
        message: 'Please enter a valid 10-digit US phone number so we can call you back.',
      }),
    email: z.string().trim().email('Please enter a valid email address for confirmations.').max(190),
    purpose: z.enum(FORM_PURPOSES as [FormPurpose, ...FormPurpose[]]),
    message: z.string().trim().max(3000).optional().default(''),
    streetAddress: z.string().trim().max(255).optional().default(''),
    zip: z.string().trim().max(10).optional().default(''),
    panelCount: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    roofHeight: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    accessibility: z.string().trim().max(64).optional().default(''),
    serviceSlug: z.string().trim().max(120).optional().default(''),
    preferredDate: z.string().trim().max(32).optional().default(''),
    preferredTime: z.string().trim().max(64).optional().default(''),
    estimatedMin: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    estimatedMax: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    rating: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
    source: z.string().trim().max(64).optional().default('web_form'),
    tcpaConsent: z.union([z.boolean(), z.string()]),
    _hp: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data._hp && data._hp.trim().length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['_hp'],
        message: 'Spam submission blocked.',
      });
    }

    const consentGiven =
      data.tcpaConsent === true ||
      data.tcpaConsent === 'true' ||
      data.tcpaConsent === 'on' ||
      data.tcpaConsent === '1';

    if (!consentGiven) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tcpaConsent'],
        message: `Required: please confirm "${siteConfig.tcpaConsentText}".`,
      });
    }

    if (data.purpose === 'Quote / Call-Back Request' || data.purpose === 'Booking') {
      if (!data.streetAddress || data.streetAddress.trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['streetAddress'],
          message: 'Please provide the McLean street address for this property.',
        });
      }
      if (!isValidMcLeanZip(data.zip)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['zip'],
          message: 'We serve only McLean, VA (ZIP 22101 or 22102).',
        });
      }
      const panels = Number(data.panelCount);
      if (!Number.isFinite(panels) || panels < 1 || panels > 500) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['panelCount'],
          message: 'Please enter an estimated panel count between 1 and 500.',
        });
      }
    }

    if (data.purpose === 'Booking') {
      if (!data.preferredDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['preferredDate'],
          message: 'Please choose your preferred date (the owner confirms by phone).',
        });
      }
    }

    if (data.purpose === 'Review') {
      const ratingNum = Number(data.rating);
      if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rating'],
          message: 'Please choose a rating between 1 and 5 stars.',
        });
      }
      if (!data.message || data.message.trim().length < 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['message'],
          message: 'Please write a short review describing your experience.',
        });
      }
    }

    if (
      (data.purpose === 'Complaint' || data.purpose === 'Other') &&
      (!data.message || data.message.trim().length < 8)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'Please include brief details so we can address your call-back properly.',
      });
    }
  });

export const callLogSchema = z.object({
  callerName: z.string().trim().min(2, 'Caller name is required.').max(150),
  callerPhone: z
    .string()
    .trim()
    .refine((v) => isValidUsPhone(v), { message: 'Enter a valid 10-digit US phone number.' }),
  email: z.string().trim().email().optional().or(z.literal('')),
  streetAddress: z.string().trim().max(255).optional().default(''),
  zip: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => !v || isValidMcLeanZip(v), {
      message: 'ZIP must be 22101 or 22102 when provided.',
    }),
  serviceSlug: z.string().trim().max(120).optional().default('residential-cleaning'),
  outcome: z.string().trim().min(2).max(80),
  followupNeeded: z.union([z.boolean(), z.string()]).optional().default(false),
  durationMinutes: z.coerce.number().int().min(0).max(240).default(0),
  quotedPrice: z.union([z.coerce.number().min(0).max(100000), z.literal(''), z.null()]).optional(),
  notes: z.string().trim().max(2000).optional().default(''),
});
