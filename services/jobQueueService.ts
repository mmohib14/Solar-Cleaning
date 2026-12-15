import { executeSql } from '../models/database';

export type JobType =
  | 'leadsmart_sync'
  | 'email_customer_confirmation'
  | 'email_owner_alert'
  | 'email_status_update'
  | 'email_password_reset'
  | 'email_review_request';

export async function enqueueJob(
  jobType: JobType,
  payload: Record<string, unknown>,
  delaySeconds = 0,
  maxAttempts = 4
): Promise<number> {
  const nextRun = new Date(Date.now() + Math.max(0, delaySeconds) * 1000).toISOString();
  const res = await executeSql(
    `INSERT INTO jobs (job_type, payload_json, status, attempts, max_attempts, next_run_at)
     VALUES (?, ?, 'pending', 0, ?, ?)`,
    [jobType, JSON.stringify(payload), maxAttempts, nextRun]
  );
  return res.insertId;
}
