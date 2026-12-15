import crypto from 'crypto';
import type { Request, Response } from 'express';
import multer from 'multer';
import { siteConfig, type FormPurpose } from '../config/siteConfig';
import { executeSql, nowSqlExpr, queryOne } from '../models/database';
import { enqueueJob } from '../services/jobQueueService';
import { stripExifAndStorePhoto } from '../services/storageService';
import { verifyTurnstileToken } from '../services/turnstileService';
import {
  formatUsPhone,
  leadSubmissionSchema,
  sanitizePlainText,
} from '../services/validationSchemas';

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per image
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or WebP images are allowed (max 5 MB each).'));
    }
  },
});

export function submitLeadHandler(req: Request, res: Response): void {
  memoryUpload.array('photos', 3)(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Invalid photo upload.' });
      return;
    }

    try {
      const body = req.body || {};

      // 1. Cloudflare Turnstile check (when configured)
      const turnstileToken = String(body['cf-turnstile-response'] || body.turnstileToken || '');
      const tsCheck = await verifyTurnstileToken(turnstileToken, req.ip);
      if (!tsCheck.success) {
        res.status(400).json({ error: tsCheck.error || 'Human verification failed.' });
        return;
      }

      // 2. Strict Zod server-side validation
      const parsed = leadSubmissionSchema.safeParse(body);
      if (!parsed.success) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] || 'form');
          if (!fieldErrors[key]) fieldErrors[key] = issue.message;
        }
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check the highlighted fields.',
          fieldErrors,
        });
        return;
      }

      const data = parsed.data;
      const purpose: FormPurpose = data.purpose;
      const formattedPhone = formatUsPhone(data.phone);
      const cleanName = sanitizePlainText(data.name, 150);
      const cleanEmail = data.email.trim().toLowerCase();
      const cleanAddress = sanitizePlainText(data.streetAddress, 255) || null;
      const cleanZip = sanitizePlainText(data.zip, 10) || null;
      const cleanMessage = sanitizePlainText(data.message, 3000) || null;
      const panelCount = data.panelCount ? Number(data.panelCount) : null;
      const roofHeight = data.roofHeight ? Number(data.roofHeight) : null;
      const accessibility = sanitizePlainText(data.accessibility, 64) || null;
      const serviceSlug = sanitizePlainText(data.serviceSlug, 120) || null;
      const preferredDate = sanitizePlainText(data.preferredDate, 32) || null;
      const preferredTime = sanitizePlainText(data.preferredTime, 64) || null;
      const estimatedMin = data.estimatedMin ? Number(data.estimatedMin) : null;
      const estimatedMax = data.estimatedMax ? Number(data.estimatedMax) : null;
      const source = data.source === 'calculator' ? 'calculator' : 'web_form';

      // 3. Duplicate submission guard within 5 minutes
      const hashInput = [
        formattedPhone,
        cleanEmail,
        purpose,
        (cleanAddress || '').toLowerCase(),
        (cleanMessage || '').toLowerCase(),
      ].join('|');
      const submissionHash = crypto.createHash('sha256').update(hashInput).digest('hex');

      const recentDup = await queryOne<{ request_id: string; created_at: string }>(
        'SELECT request_id, created_at FROM leads WHERE submission_hash = ? ORDER BY id DESC LIMIT 1',
        [submissionHash]
      );

      if (recentDup) {
        const tsStr = String(recentDup.created_at);
        const createdMs = new Date(tsStr.includes('Z') ? tsStr : `${tsStr.replace(' ', 'T')}Z`).getTime();
        if (Number.isFinite(createdMs) && Date.now() - createdMs < 5 * 60 * 1000) {
          res.status(409).json({
            error: `A matching request (${recentDup.request_id}) was already submitted moments ago.`,
            existingRequestId: recentDup.request_id,
          });
          return;
        }
      }

      // 4. Upsert customer
      const existingCustomer = await queryOne<{ id: number }>(
        'SELECT id FROM customers WHERE phone = ? OR email = ? LIMIT 1',
        [formattedPhone, cleanEmail]
      );
      let customerId: number;
      if (existingCustomer) {
        customerId = existingCustomer.id;
        await executeSql(
          `UPDATE customers SET name = ?, street_address = COALESCE(?, street_address), zip = COALESCE(?, zip), updated_at = ${nowSqlExpr()} WHERE id = ?`,
          [cleanName, cleanAddress, cleanZip, customerId]
        );
      } else {
        const custRes = await executeSql(
          'INSERT INTO customers (name, phone, email, street_address, zip) VALUES (?, ?, ?, ?, ?)',
          [cleanName, formattedPhone, cleanEmail, cleanAddress, cleanZip]
        );
        customerId = custRes.insertId;
      }

      // 5. Create lead record
      const requestId = `MSW-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const leadRes = await executeSql(
        `INSERT INTO leads (
          request_id, customer_id, purpose, status, name, phone, email,
          street_address, zip, panel_count, roof_height, accessibility,
          service_slug, preferred_date, preferred_time, estimated_min, estimated_max,
          message, submission_hash, source, callback_pending
        ) VALUES (?, ?, ?, 'New', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          requestId,
          customerId,
          purpose,
          cleanName,
          formattedPhone,
          cleanEmail,
          cleanAddress,
          cleanZip,
          panelCount,
          roofHeight,
          accessibility,
          serviceSlug,
          preferredDate,
          preferredTime,
          estimatedMin,
          estimatedMax,
          cleanMessage,
          submissionHash,
          source,
        ]
      );
      const leadId = leadRes.insertId;

      // 6. Store exact TCPA consent audit row
      await executeSql(
        `INSERT INTO consents (lead_id, consent_type, consent_text, consented, ip_address, user_agent)
         VALUES (?, 'tcpa_contact', ?, 1, ?, ?)`,
        [
          leadId,
          siteConfig.tcpaConsentText,
          String(req.ip || '').slice(0, 64),
          String(req.get('user-agent') || '').slice(0, 250),
        ]
      );

      // 7. Strip EXIF metadata via Sharp & store in S3-compatible storage (or preview DB blob)
      const files = (req.files as Express.Multer.File[]) || [];
      for (const f of files) {
        await stripExifAndStorePhoto(leadId, {
          buffer: f.buffer,
          originalname: f.originalname,
          mimetype: f.mimetype,
        });
      }

      // 8. Conditional Booking or Pending Review insert
      if (purpose === 'Booking') {
        await executeSql(
          `INSERT INTO bookings (lead_id, customer_id, service_slug, scheduled_date, scheduled_time, timezone, status, notes)
           VALUES (?, ?, ?, ?, ?, 'America/New_York', 'Pending', ?)`,
          [leadId, customerId, serviceSlug || 'residential-cleaning', preferredDate, preferredTime, cleanMessage]
        );
      }

      if (purpose === 'Review') {
        await executeSql(
          `INSERT INTO reviews (lead_id, author_name, neighborhood, zip, rating, comment, status, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', 1)`,
          [
            leadId,
            cleanName,
            cleanZip ? `McLean (${cleanZip})` : 'McLean, VA',
            cleanZip,
            Number(data.rating),
            cleanMessage || '',
          ]
        );
      }

      // 9. Enqueue background jobs for standalone worker (emails + LeadSmart sync)
      await enqueueJob('email_customer_confirmation', {
        requestId,
        name: cleanName,
        email: cleanEmail,
        purpose,
        zip: cleanZip,
        preferredDate,
        preferredTime,
        estimatedMin,
        estimatedMax,
      });

      await enqueueJob('email_owner_alert', {
        requestId,
        name: cleanName,
        phone: formattedPhone,
        email: cleanEmail,
        purpose,
        zip: cleanZip,
        streetAddress: cleanAddress,
        panelCount,
        serviceSlug,
        message: cleanMessage,
      });

      await enqueueJob('leadsmart_sync', { leadId });

      res.status(201).json({
        success: true,
        requestId,
        purpose,
        callbackExpectation: siteConfig.hours.callbackExpectation,
        message:
          purpose === 'Review'
            ? 'Thank you! Your review has been received and will appear once verified by our admin team.'
            : `Request ${requestId} received. ${siteConfig.hours.callbackExpectation}`,
      });
    } catch (err) {
      console.error('[POST /api/leads] Failed:', err);
      res.status(500).json({ error: 'Unable to save your request right now. Please call us directly.' });
    }
  });
}
