import 'dotenv/config';
import { executeSql, initDatabase, nowSqlExpr, queryAll, queryOne } from '../models/database';
import { seedDatabase } from '../models/seedData';
import { dispatchLeadToLeadSmart, type LeadSmartPayload } from '../services/leadsmartAdapter';
import {
  buildCustomerConfirmationEmail,
  buildOwnerAlertEmail,
  buildReviewRequestEmail,
  buildStatusUpdateEmail,
  sendOutboundEmail,
} from '../services/emailService';

interface JobRow {
  id: number;
  job_type: string;
  payload_json: string;
  attempts: number;
  max_attempts: number;
}

export async function processSingleJob(job: JobRow): Promise<void> {
  const nextAttempt = Number(job.attempts || 0) + 1;
  const payload = JSON.parse(job.payload_json) as Record<string, unknown>;

  try {
    if (job.job_type === 'leadsmart_sync') {
      const leadId = Number(payload.leadId);
      const lead = await queryOne<{
        id: number;
        request_id: string;
        name: string;
        phone: string;
        email: string;
        purpose: string;
        street_address: string | null;
        zip: string | null;
        panel_count: number | null;
        roof_height: number | null;
        service_slug: string | null;
        preferred_date: string | null;
        preferred_time: string | null;
        estimated_min: number | null;
        estimated_max: number | null;
        message: string | null;
        source: string;
      }>('SELECT * FROM leads WHERE id = ?', [leadId]);

      if (!lead) {
        throw new Error(`Lead ${leadId} not found for LeadSmart sync`);
      }

      const lsPayload: LeadSmartPayload = {
        requestId: lead.request_id,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        purpose: lead.purpose,
        streetAddress: lead.street_address,
        zip: lead.zip,
        panelCount: lead.panel_count,
        roofHeight: lead.roof_height,
        serviceSlug: lead.service_slug,
        preferredDate: lead.preferred_date,
        preferredTime: lead.preferred_time,
        estimatedMin: lead.estimated_min,
        estimatedMax: lead.estimated_max,
        message: lead.message,
        source: lead.source,
      };

      const res = await dispatchLeadToLeadSmart(lead.id, lsPayload, nextAttempt);
      if (res.status === 'failed') {
        throw new Error(res.error || 'LeadSmart sync failed');
      }
    } else if (job.job_type === 'email_customer_confirmation') {
      const msg = buildCustomerConfirmationEmail(payload as unknown as Parameters<typeof buildCustomerConfirmationEmail>[0]);
      await sendOutboundEmail(msg);
    } else if (job.job_type === 'email_owner_alert') {
      const msg = buildOwnerAlertEmail(payload as unknown as Parameters<typeof buildOwnerAlertEmail>[0]);
      if (msg) await sendOutboundEmail(msg);
    } else if (job.job_type === 'email_status_update') {
      const msg = buildStatusUpdateEmail(payload as unknown as Parameters<typeof buildStatusUpdateEmail>[0]);
      await sendOutboundEmail(msg);
    } else if (job.job_type === 'email_review_request') {
      const msg = buildReviewRequestEmail(payload as unknown as Parameters<typeof buildReviewRequestEmail>[0]);
      await sendOutboundEmail(msg);
    } else if (job.job_type === 'email_password_reset') {
      const to = String(payload.to || '');
      const resetUrl = String(payload.resetUrl || '');
      await sendOutboundEmail({
        to,
        subject: 'McLean Solar Wash Admin Password Reset',
        text: `Reset your admin password using this 1-hour single-use link:\n${resetUrl}`,
        html: `<p>Reset your McLean Solar Wash admin password using this 1-hour single-use link:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      });
    }

    await executeSql(
      `UPDATE jobs SET status = 'completed', attempts = ?, last_error = NULL, completed_at = ${nowSqlExpr()}, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [nextAttempt, job.id]
    );
  } catch (err) {
    const errText = err instanceof Error ? err.message : String(err);
    const shouldRetry = nextAttempt < Number(job.max_attempts || 4);
    // Exponential backoff in minutes: 2, 4, 8...
    const delayMs = Math.pow(2, nextAttempt) * 60 * 1000;
    const nextRun = new Date(Date.now() + delayMs).toISOString();

    await executeSql(
      `UPDATE jobs SET status = ?, attempts = ?, next_run_at = ?, last_error = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [shouldRetry ? 'pending' : 'failed', nextAttempt, nextRun, errText.slice(0, 1000), job.id]
    );
  }
}

export async function dispatchDueAppointmentReminders(): Promise<number> {
  // Format current Eastern Date (America/New_York) cleanly with DST awareness
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const etDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(tomorrow);

  const dueBookings = await queryAll<{
    id: number;
    lead_id: number;
    scheduled_date: string;
    scheduled_time: string | null;
    name: string;
    email: string;
    request_id: string;
  }>(
    `SELECT b.id, b.lead_id, b.scheduled_date, b.scheduled_time, l.name, l.email, l.request_id
     FROM bookings b
     JOIN leads l ON l.id = b.lead_id
     WHERE b.status = 'Confirmed' AND b.reminder_sent = 0 AND b.scheduled_date = ?`,
    [etDateStr]
  );

  for (const b of dueBookings) {
    try {
      const email = buildStatusUpdateEmail({
        to: b.email,
        name: b.name,
        requestId: b.request_id,
        status: '24-Hour Appointment Reminder',
        scheduledDate: b.scheduled_date,
        scheduledTime: b.scheduled_time,
      });
      await sendOutboundEmail(email);
      await executeSql(`UPDATE bookings SET reminder_sent = 1, updated_at = ${nowSqlExpr()} WHERE id = ?`, [b.id]);
    } catch (err) {
      console.error(`[Worker] Reminder dispatch failed for booking ${b.id}:`, err);
    }
  }

  return dueBookings.length;
}

export async function runWorkerTick(limit = 20): Promise<{ processed: number; reminders: number }> {
  const nowIso = new Date().toISOString();
  const pendingJobs = await queryAll<JobRow>(
    `SELECT id, job_type, payload_json, attempts, max_attempts
     FROM jobs
     WHERE status = 'pending' AND next_run_at <= ?
     ORDER BY id ASC LIMIT ?`,
    [nowIso, limit]
  );

  let processed = 0;
  for (const job of pendingJobs) {
    const claim = await executeSql(
      `UPDATE jobs SET status = 'processing', updated_at = ${nowSqlExpr()} WHERE id = ? AND status = 'pending'`,
      [job.id]
    );
    if (claim.affectedRows !== 1) continue;
    await processSingleJob(job);
    processed += 1;
  }

  const reminders = await dispatchDueAppointmentReminders();
  return { processed, reminders };
}

// Execute continuous loop ONLY when invoked directly as the standalone worker process
const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  process.argv[1].endsWith('worker.ts');

if (isDirectExecution) {
  (async () => {
    const dialect = await initDatabase();
    await seedDatabase();
    console.log(`[Worker] McLean Solar Wash standalone background worker running (${dialect}).`);

    const tick = async () => {
      try {
        const result = await runWorkerTick(25);
        if (result.processed > 0 || result.reminders > 0) {
          console.log(`[Worker] Processed jobs=${result.processed}, reminders=${result.reminders}`);
        }
      } catch (err) {
        console.error('[Worker] Tick error:', err);
      }
    };

    await tick();
    setInterval(tick, 15_000);
  })();
}
