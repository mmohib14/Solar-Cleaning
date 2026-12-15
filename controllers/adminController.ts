import crypto from 'crypto';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import * as OTPAuth from 'otpauth';
import { FORM_PURPOSES, siteConfig } from '../config/siteConfig';
import {
  type AdminRequest,
  clearAdminSessionCookie,
  setAdminSessionCookie,
} from '../middleware/authMiddleware';
import {
  getAllServicesAdmin,
  getPricingRules,
  getPublicSettingsMap,
  getActivePlans,
} from '../models/contentModel';
import { executeSql, getDialect, nowSqlExpr, queryAll, queryOne } from '../models/database';
import { runWorkerTick } from '../jobs/worker';
import { buildReviewRequestEmail, sendOutboundEmail } from '../services/emailService';
import { enqueueJob } from '../services/jobQueueService';
import { dispatchLeadToLeadSmart, getSyncLogsForLead } from '../services/leadsmartAdapter';
import { resolveBaseUrl } from '../services/seoService';
import { readUploadedPhoto } from '../services/storageService';
import {
  callLogSchema,
  formatUsPhone,
  sanitizeCsvCell,
  sanitizePlainText,
} from '../services/validationSchemas';

const LOCKOUT_MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

interface UserRow {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: string;
  failed_attempts: number;
  locked_until: string | null;
  session_version: number;
  totp_secret: string | null;
  totp_enabled: number;
  reset_token_hash: string | null;
  reset_expires_at: string | null;
}

export async function renderAdminLoginPage(req: Request, res: Response): Promise<void> {
  const countRow = await queryOne<{ count: number }>('SELECT COUNT(*) as count FROM users');
  const envPasscodeActive = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const needsSetup = Number(countRow?.count || 0) === 0 && !envPasscodeActive;
  const settings = await getPublicSettingsMap();
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);

  res.render('admin/login', {
    siteConfig,
    settings,
    baseUrl,
    needsSetup,
    envPasscodeActive,
    dialect: getDialect(),
    meta: {
      title: `Admin Sign In | ${siteConfig.businessName}`,
      description: 'Protected administration portal.',
      path: '/admin/login',
      noindex: true,
    },
  });
}

export async function renderResetPasswordPage(req: Request, res: Response): Promise<void> {
  const token = String(req.query.token || '').trim();
  const settings = await getPublicSettingsMap();
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);

  res.render('admin/reset-password', {
    siteConfig,
    settings,
    baseUrl,
    token,
    meta: {
      title: `Reset Admin Password | ${siteConfig.businessName}`,
      description: 'Admin password reset.',
      path: '/admin/reset-password',
      noindex: true,
    },
  });
}

export async function renderAdminDashboardPage(req: AdminRequest, res: Response): Promise<void> {
  const [settings, services, pricingRules, plans, reviews, calls, jobs] = await Promise.all([
    getPublicSettingsMap(),
    getAllServicesAdmin(),
    getPricingRules(),
    getActivePlans(),
    queryAll('SELECT * FROM reviews ORDER BY id DESC LIMIT 100'),
    queryAll(
      `SELECT c.*, l.request_id, l.status as lead_status
       FROM call_logs c LEFT JOIN leads l ON l.id = c.lead_id
       ORDER BY c.id DESC LIMIT 100`
    ),
    queryAll('SELECT id, job_type, status, attempts, max_attempts, next_run_at, last_error, created_at FROM jobs ORDER BY id DESC LIMIT 50'),
  ]);

  const userRow =
    req.adminUser && req.adminUser.sub > 0
      ? await queryOne<{ totp_enabled: number }>('SELECT totp_enabled FROM users WHERE id = ?', [req.adminUser.sub])
      : null;

  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);

  res.render('admin/dashboard', {
    siteConfig,
    settings,
    baseUrl,
    adminUser: req.adminUser,
    totpEnabled: Boolean(userRow?.totp_enabled),
    dialect: getDialect(),
    services,
    pricingRules,
    plans,
    reviews,
    calls,
    jobs,
    meta: {
      title: `Admin Operations | ${siteConfig.businessName}`,
      description: 'McLean Solar Wash admin dashboard.',
      path: '/admin',
      noindex: true,
    },
  });
}

export async function adminBootstrap(req: Request, res: Response): Promise<void> {
  const countRow = await queryOne<{ count: number }>('SELECT COUNT(*) as count FROM users');
  if (Number(countRow?.count || 0) > 0 || (process.env.ADMIN_PASSCODE || '').trim()) {
    res.status(403).json({ error: 'Initial admin setup is already completed.' });
    return;
  }

  const name = sanitizePlainText(req.body?.name, 120);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    res.status(400).json({ error: 'Enter a valid name, email address, and password (min 8 characters).' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const ins = await executeSql(
    `INSERT INTO users (email, name, password_hash, role, session_version) VALUES (?, ?, ?, 'admin', 1)`,
    [email, name, passwordHash]
  );

  setAdminSessionCookie(req, res, {
    sub: ins.insertId,
    email,
    name,
    role: 'admin',
    sv: 1,
  });

  res.status(201).json({ success: true, redirect: '/admin' });
}

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const totpCode = String(req.body?.totpCode || '').trim();

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode && password === envPasscode) {
    setAdminSessionCookie(req, res, {
      sub: 0,
      email: email || 'admin@mcleansolarwash.com',
      name: 'McLean Solar Admin',
      role: 'admin',
      sv: 1,
    });
    res.json({ success: true, redirect: '/admin' });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = await queryOne<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  // Enforce lockout window
  if (user.locked_until) {
    const lockTime = new Date(user.locked_until).getTime();
    if (Number.isFinite(lockTime) && lockTime > Date.now()) {
      const minsLeft = Math.ceil((lockTime - Date.now()) / 60000);
      res.status(423).json({
        error: `Account temporarily locked due to repeated failed logins. Try again in ${minsLeft} minute(s).`,
      });
      return;
    }
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    const nextFailed = Number(user.failed_attempts || 0) + 1;
    const lockedUntil =
      nextFailed >= LOCKOUT_MAX_ATTEMPTS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
        : null;
    await executeSql(
      `UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [nextFailed, lockedUntil, user.id]
    );
    res.status(401).json({
      error: lockedUntil
        ? `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`
        : 'Invalid email or password.',
    });
    return;
  }

  // Optional 2FA (TOTP) check
  if (user.totp_enabled && user.totp_secret) {
    if (!totpCode) {
      res.status(200).json({ requires2fa: true });
      return;
    }
    const totp = new OTPAuth.TOTP({
      issuer: siteConfig.businessName,
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(user.totp_secret),
    });
    const delta = totp.validate({ token: totpCode, window: 1 });
    if (delta === null) {
      const nextFailed = Number(user.failed_attempts || 0) + 1;
      await executeSql(`UPDATE users SET failed_attempts = ? WHERE id = ?`, [nextFailed, user.id]);
      res.status(401).json({ error: 'Invalid 6-digit authenticator code.', requires2fa: true });
      return;
    }
  }

  await executeSql(
    `UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ${nowSqlExpr()} WHERE id = ?`,
    [user.id]
  );

  setAdminSessionCookie(req, res, {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sv: user.session_version,
  });

  res.json({ success: true, redirect: '/admin' });
}

export function adminLogout(req: Request, res: Response): void {
  clearAdminSessionCookie(req, res);
  res.json({ success: true });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = await queryOne<UserRow>('SELECT id, email FROM users WHERE email = ?', [email]);

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await executeSql(
      `UPDATE users SET reset_token_hash = ?, reset_expires_at = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [tokenHash, expiresAt, user.id]
    );

    const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);
    const resetUrl = `${baseUrl}/admin/reset-password?token=${rawToken}`;
    await enqueueJob('email_password_reset', { to: user.email, resetUrl });
  }

  // Always respond identically to avoid email enumeration
  res.json({
    success: true,
    message:
      'If that admin email exists and outbound email is configured, a single-use password reset link has been queued.',
  });
}

export async function resetPasswordWithToken(req: Request, res: Response): Promise<void> {
  const token = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.password || '');

  if (!token || newPassword.length < 8) {
    res.status(400).json({ error: 'Valid reset token and password (min 8 characters) are required.' });
    return;
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await queryOne<UserRow>('SELECT * FROM users WHERE reset_token_hash = ?', [tokenHash]);
  if (!user || !user.reset_expires_at || new Date(user.reset_expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset link is invalid or expired.' });
    return;
  }

  const nextHash = await bcrypt.hash(newPassword, 12);
  await executeSql(
    `UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL, failed_attempts = 0, locked_until = NULL, session_version = session_version + 1, updated_at = ${nowSqlExpr()} WHERE id = ?`,
    [nextHash, user.id]
  );

  res.json({ success: true, message: 'Password updated. You can now sign in.' });
}

export async function setup2fa(req: AdminRequest, res: Response): Promise<void> {
  if (!req.adminUser || req.adminUser.sub === 0) {
    res.status(400).json({ error: '2FA requires a database admin user account.' });
    return;
  }
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: siteConfig.businessName,
    label: req.adminUser.email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });

  await executeSql('UPDATE users SET totp_secret = ? WHERE id = ?', [secret.base32, req.adminUser.sub]);
  res.json({ secretBase32: secret.base32, otpauthUri: totp.toString() });
}

export async function enable2fa(req: AdminRequest, res: Response): Promise<void> {
  if (!req.adminUser || req.adminUser.sub === 0) {
    res.status(400).json({ error: '2FA requires a database admin user account.' });
    return;
  }
  const code = String(req.body?.code || '').trim();
  const user = await queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [req.adminUser.sub]);
  if (!user || !user.totp_secret) {
    res.status(400).json({ error: 'Run 2FA setup first.' });
    return;
  }
  const totp = new OTPAuth.TOTP({
    issuer: siteConfig.businessName,
    label: user.email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(user.totp_secret),
  });
  if (totp.validate({ token: code, window: 1 }) === null) {
    res.status(400).json({ error: 'Invalid 6-digit code. Check your authenticator app time and try again.' });
    return;
  }
  await executeSql('UPDATE users SET totp_enabled = 1 WHERE id = ?', [user.id]);
  res.json({ enabled: true });
}

export async function disable2fa(req: AdminRequest, res: Response): Promise<void> {
  if (!req.adminUser || req.adminUser.sub === 0) {
    res.status(400).json({ error: '2FA requires a database admin user account.' });
    return;
  }
  await executeSql('UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE id = ?', [req.adminUser.sub]);
  res.json({ enabled: false });
}

export async function getOverviewStats(_req: Request, res: Response): Promise<void> {
  const [leads, callFollowups] = await Promise.all([
    queryAll<{
      status: string;
      quoted_price: number | null;
      estimated_min: number | null;
      purpose: string;
      created_at: string;
    }>('SELECT status, quoted_price, estimated_min, purpose, created_at FROM leads'),
    queryOne<{ count: number }>(
      'SELECT COUNT(*) as count FROM call_logs WHERE followup_needed = 1 AND followup_completed = 0'
    ),
  ]);

  const totalLeads = leads.length;
  const newCount = leads.filter((l) => l.status === 'New').length;
  const contactedCount = leads.filter((l) => l.status === 'Contacted').length;
  const bookedCount = leads.filter((l) => l.status === 'Booked').length;
  const completedCount = leads.filter((l) => l.status === 'Completed').length;

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const monthlyRevenue = leads
    .filter(
      (l) =>
        (l.status === 'Booked' || l.status === 'Completed') &&
        String(l.created_at || '').startsWith(monthPrefix)
    )
    .reduce((acc, l) => acc + Number(l.quoted_price || l.estimated_min || 0), 0);

  const convertible = leads.filter(
    (l) => l.purpose === 'Quote / Call-Back Request' || l.purpose === 'Booking'
  ).length;
  const conversionRate =
    convertible > 0 ? Math.round(((bookedCount + completedCount) / convertible) * 1000) / 10 : 0;

  res.json({
    overview: {
      totalLeads,
      newCount,
      contactedCount,
      bookedCount,
      completedCount,
      monthlyRevenue,
      conversionRate,
      missedCallFollowups: Number(callFollowups?.count || 0),
    },
  });
}

export async function listLeads(req: Request, res: Response): Promise<void> {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();

  let sql = 'SELECT * FROM leads WHERE 1=1';
  const params: (string | number)[] = [];

  if (status && status !== 'All') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (q) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR phone LIKE ? OR LOWER(request_id) LIKE ? OR zip LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  sql += ' ORDER BY id DESC LIMIT 200';

  const leads = await queryAll(sql, params);
  res.json({ leads });
}

export async function exportLeadsCsv(_req: Request, res: Response): Promise<void> {
  const leads = await queryAll<Record<string, unknown>>('SELECT * FROM leads ORDER BY id DESC');
  const headers = [
    'request_id',
    'purpose',
    'status',
    'name',
    'phone',
    'email',
    'street_address',
    'zip',
    'panel_count',
    'roof_height',
    'service_slug',
    'preferred_date',
    'preferred_time',
    'estimated_min',
    'estimated_max',
    'quoted_price',
    'leadsmart_status',
    'source',
    'notes',
    'created_at',
  ];
  const lines = [headers.join(',')];
  for (const row of leads) {
    lines.push(headers.map((h) => sanitizeCsvCell(row[h])).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mclean-solar-wash-leads.csv"');
  res.send(lines.join('\n'));
}

export async function updateLead(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid lead ID.' });
    return;
  }

  const existing = await queryOne<{
    id: number;
    request_id: string;
    status: string;
    name: string;
    email: string;
    customer_id: number | null;
    service_slug: string | null;
    preferred_date: string | null;
    preferred_time: string | null;
    quoted_price: number | null;
    notes: string | null;
  }>('SELECT * FROM leads WHERE id = ?', [id]);

  if (!existing) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }

  const validStatuses = ['New', 'Contacted', 'Quoted', 'Booked', 'Completed', 'Cancelled'];
  const nextStatus = validStatuses.includes(req.body?.status) ? req.body.status : existing.status;
  const nextNotes = req.body?.notes !== undefined ? sanitizePlainText(req.body.notes, 2000) : existing.notes;
  const nextPrice =
    req.body?.quotedPrice !== undefined && req.body.quotedPrice !== '' && req.body.quotedPrice !== null
      ? Number(req.body.quotedPrice)
      : existing.quoted_price;
  const nextDate =
    req.body?.preferredDate !== undefined
      ? sanitizePlainText(req.body.preferredDate, 32) || null
      : existing.preferred_date;
  const nextTime =
    req.body?.preferredTime !== undefined
      ? sanitizePlainText(req.body.preferredTime, 64) || null
      : existing.preferred_time;

  await executeSql(
    `UPDATE leads SET status = ?, notes = ?, quoted_price = ?, preferred_date = ?, preferred_time = ?, callback_pending = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
    [nextStatus, nextNotes, nextPrice, nextDate, nextTime, nextStatus === 'New' ? 1 : 0, id]
  );

  const existingBooking = await queryOne<{ id: number }>('SELECT id FROM bookings WHERE lead_id = ?', [id]);
  const bookingStatus =
    nextStatus === 'Booked'
      ? 'Confirmed'
      : nextStatus === 'Completed'
        ? 'Completed'
        : nextStatus === 'Cancelled'
          ? 'Cancelled'
          : 'Pending';

  if (existingBooking) {
    await executeSql(
      `UPDATE bookings SET scheduled_date = ?, scheduled_time = ?, quoted_price = ?, status = ?, notes = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [nextDate, nextTime, nextPrice, bookingStatus, nextNotes, existingBooking.id]
    );
  } else if (nextStatus === 'Booked' || nextStatus === 'Completed') {
    await executeSql(
      `INSERT INTO bookings (lead_id, customer_id, service_slug, scheduled_date, scheduled_time, timezone, status, quoted_price, notes)
       VALUES (?, ?, ?, ?, ?, 'America/New_York', ?, ?, ?)`,
      [id, existing.customer_id, existing.service_slug || 'residential-cleaning', nextDate, nextTime, bookingStatus, nextPrice, nextNotes]
    );
  }

  if (nextStatus !== existing.status && ['Quoted', 'Booked', 'Completed', 'Cancelled'].includes(nextStatus)) {
    await enqueueJob('email_status_update', {
      to: existing.email,
      name: existing.name,
      requestId: existing.request_id,
      status: nextStatus,
      scheduledDate: nextDate,
      scheduledTime: nextTime,
      quotedPrice: nextPrice,
    });
  }

  const updated = await queryOne('SELECT * FROM leads WHERE id = ?', [id]);
  res.json({ lead: updated });
}

export async function deleteLead(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const del = await executeSql('DELETE FROM leads WHERE id = ?', [id]);
  if (del.affectedRows === 0) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }
  res.json({ deleted: true });
}

export async function retryLeadSmart(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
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
    leadsmart_attempts: number;
  }>('SELECT * FROM leads WHERE id = ?', [id]);

  if (!lead) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }

  const result = await dispatchLeadToLeadSmart(
    lead.id,
    {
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
    },
    Number(lead.leadsmart_attempts || 0) + 1
  );

  const updated = await queryOne('SELECT * FROM leads WHERE id = ?', [id]);
  res.json({ syncResult: result, lead: updated });
}

export async function getLeadSyncLogs(req: Request, res: Response): Promise<void> {
  const logs = await getSyncLogsForLead(Number(req.params.id));
  res.json({ logs });
}

export async function listLeadUploads(req: Request, res: Response): Promise<void> {
  const uploads = await queryAll(
    'SELECT id, lead_id, storage_provider, object_key, original_name, mime_type, byte_size, exif_stripped, created_at FROM uploads WHERE lead_id = ?',
    [Number(req.params.id)]
  );
  res.json({ uploads });
}

export async function serveAdminUpload(req: Request, res: Response): Promise<void> {
  const uploadId = Number(req.params.uploadId);
  const file = await readUploadedPhoto(uploadId);
  if (!file) {
    res.status(404).json({ error: 'Uploaded photo not found.' });
    return;
  }
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(file.buffer);
}

export async function sendCompletedJobReviewRequest(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const lead = await queryOne<{ id: number; name: string; email: string; status: string }>(
    'SELECT id, name, email, status FROM leads WHERE id = ?',
    [id]
  );
  if (!lead) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }

  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);
  const reviewUrl = `${baseUrl}/contact?purpose=Review`;
  const settings = await getPublicSettingsMap();
  const smsTemplate =
    settings.review_request_sms_template ||
    'Hi {NAME}, thank you for choosing McLean Solar Wash! Share a quick review at {REVIEW_LINK}';
  const smsText = smsTemplate
    .replace(/\{NAME\}/g, lead.name.split(' ')[0] || lead.name)
    .replace(/\{REVIEW_LINK\}/g, reviewUrl);

  let emailSent = false;
  if (lead.email && !lead.email.endsWith('.local')) {
    const emailRes = await sendOutboundEmail(
      buildReviewRequestEmail({ to: lead.email, name: lead.name, reviewUrl })
    );
    emailSent = emailRes.sent;
  }

  res.json({
    success: true,
    emailSent,
    reviewUrl,
    smsText,
  });
}

export async function listCallLogs(_req: Request, res: Response): Promise<void> {
  const calls = await queryAll(
    `SELECT c.*, l.request_id, l.status as lead_status
     FROM call_logs c LEFT JOIN leads l ON l.id = c.lead_id
     ORDER BY c.id DESC LIMIT 100`
  );
  res.json({ calls });
}

export async function createCallLog(req: AdminRequest, res: Response): Promise<void> {
  const parsed = callLogSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid call log input.' });
    return;
  }

  const d = parsed.data;
  const formattedPhone = formatUsPhone(d.callerPhone);
  const email = d.email ? d.email.toLowerCase() : 'phone-lead@pending.local';
  const isMissed = d.outcome.toLowerCase().includes('missed') || d.outcome.toLowerCase().includes('voicemail');
  const followupNeeded = d.followupNeeded === true || d.followupNeeded === 'true' || isMissed ? 1 : 0;
  const leadStatus = d.outcome === 'Booked Appointment' ? 'Booked' : isMissed ? 'New' : 'Contacted';
  const purpose = FORM_PURPOSES.includes(req.body?.purpose) ? req.body.purpose : 'Quote / Call-Back Request';

  const cust = await executeSql(
    'INSERT INTO customers (name, phone, email, street_address, zip) VALUES (?, ?, ?, ?, ?)',
    [d.callerName, formattedPhone, email, d.streetAddress || null, d.zip || null]
  );

  const requestId = `MSW-CALL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const leadRes = await executeSql(
    `INSERT INTO leads (request_id, customer_id, purpose, status, name, phone, email, street_address, zip, service_slug, quoted_price, notes, message, source, callback_pending)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'phone_call', ?)`,
    [
      requestId,
      cust.insertId,
      purpose,
      leadStatus,
      d.callerName,
      formattedPhone,
      email,
      d.streetAddress || null,
      d.zip || null,
      d.serviceSlug,
      d.quotedPrice ? Number(d.quotedPrice) : null,
      d.notes || null,
      `Phone Call (${d.outcome})`,
      followupNeeded,
    ]
  );

  const loggedBy = req.adminUser?.sub && req.adminUser.sub > 0 ? req.adminUser.sub : null;
  await executeSql(
    `INSERT INTO call_logs (lead_id, caller_name, caller_phone, zip, direction, outcome, followup_needed, followup_completed, duration_minutes, notes, logged_by_user_id)
     VALUES (?, ?, ?, ?, 'inbound', ?, ?, 0, ?, ?, ?)`,
    [leadRes.insertId, d.callerName, formattedPhone, d.zip || null, d.outcome, followupNeeded, d.durationMinutes, d.notes || null, loggedBy]
  );

  await enqueueJob('leadsmart_sync', { leadId: leadRes.insertId });
  res.status(201).json({ success: true, requestId, leadId: leadRes.insertId });
}

export async function resolveCallFollowup(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  await executeSql('UPDATE call_logs SET followup_completed = 1 WHERE id = ?', [id]);
  res.json({ resolved: true });
}

export async function updateService(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const title = sanitizePlainText(req.body?.title, 160);
  const summary = sanitizePlainText(req.body?.summary, 1000);
  const startingPrice = Number(req.body?.starting_price ?? 0);
  const isActive = req.body?.is_active ? 1 : 0;

  if (!title || !summary) {
    res.status(400).json({ error: 'Service title and summary are required.' });
    return;
  }

  await executeSql(
    `UPDATE services SET title = ?, summary = ?, starting_price = ?, is_active = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
    [title, summary, startingPrice, isActive, id]
  );
  res.json({ updated: true });
}

export async function updatePricingRule(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const label = sanitizePlainText(req.body?.label, 160);
  const unitPrice = Number(req.body?.unit_price ?? 0);
  const minPrice = Number(req.body?.min_price ?? 0);
  const multiplier = Number(req.body?.multiplier ?? 1);
  const description = sanitizePlainText(req.body?.description, 600);

  await executeSql(
    `UPDATE pricing SET label = ?, unit_price = ?, min_price = ?, multiplier = ?, description = ?, is_owner_configured = 1, updated_at = ${nowSqlExpr()} WHERE id = ?`,
    [label, unitPrice, minPrice, multiplier, description, id]
  );
  res.json({ updated: true });
}

export async function toggleCalculatorPublish(req: Request, res: Response): Promise<void> {
  const publish = req.body?.published === true || req.body?.published === '1' || req.body?.published === 1;
  if (publish) {
    const baseRule = await queryOne<{ unit_price: number; min_price: number }>(
      "SELECT unit_price, min_price FROM pricing WHERE rule_key = 'panel_base_rate'"
    );
    if (!baseRule || (Number(baseRule.unit_price) <= 0 && Number(baseRule.min_price) <= 0)) {
      res.status(400).json({
        error: 'Enter a real per-panel or minimum price > $0 above before publishing the public calculator.',
      });
      return;
    }
    await executeSql(`UPDATE pricing SET is_owner_configured = 1, updated_at = ${nowSqlExpr()}`);
  }

  await executeSql(
    `UPDATE settings SET setting_value = ?, updated_at = ${nowSqlExpr()} WHERE setting_key = 'calculator_published'`,
    [publish ? '1' : '0']
  );
  res.json({ published: publish });
}

export async function updatePlan(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const name = sanitizePlainText(req.body?.name, 120);
  const cadence = sanitizePlainText(req.body?.cadence, 80);
  const priceLabel = sanitizePlainText(req.body?.price_label, 120);
  const basePrice = Number(req.body?.base_price ?? 0);
  const description = sanitizePlainText(req.body?.description, 1000);

  await executeSql(
    `UPDATE plans SET name = ?, cadence = ?, price_label = ?, base_price = ?, description = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
    [name, cadence, priceLabel, basePrice, description, id]
  );
  res.json({ updated: true });
}

export async function moderateReview(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid review status.' });
    return;
  }
  await executeSql('UPDATE reviews SET status = ? WHERE id = ?', [status, id]);
  res.json({ updated: true });
}

export async function saveSettings(req: Request, res: Response): Promise<void> {
  const updates = (req.body?.settings || {}) as Record<string, string>;
  const allowed = new Set([
    'business_name',
    'phone_display',
    'phone_href',
    'service_hours',
    'call_hours',
    'weekend_hours',
    'after_hours_message',
    'service_zips',
    'verified_address',
    'badge_licensed',
    'badge_insured',
    'social_gbp',
    'social_facebook',
    'social_instagram',
    'social_linkedin',
    'review_request_sms_template',
    'review_request_email_subject',
  ]);

  for (const [k, v] of Object.entries(updates)) {
    if (!allowed.has(k)) continue;
    const existing = await queryOne('SELECT setting_key FROM settings WHERE setting_key = ?', [k]);
    if (existing) {
      await executeSql(
        `UPDATE settings SET setting_value = ?, updated_at = ${nowSqlExpr()} WHERE setting_key = ?`,
        [String(v ?? ''), k]
      );
    } else {
      await executeSql('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)', [
        k,
        String(v ?? ''),
      ]);
    }
  }
  res.json({ updated: true });
}

export async function runWorkerManually(_req: Request, res: Response): Promise<void> {
  const result = await runWorkerTick(20);
  res.json(result);
}
