import nodemailer from 'nodemailer';
import { siteConfig } from '../config/siteConfig';

export interface OutboundEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function formatEasternDateTime(dateInput: Date | string): string {
  const dt = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(dt.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(dt) + ' ET';
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendOutboundEmail(msg: OutboundEmail): Promise<{ sent: boolean; provider: string }> {
  const from = (process.env.EMAIL_FROM || `${siteConfig.businessName} <${siteConfig.outboundEmail}>`).trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend HTTP ${res.status}: ${await res.text()}`);
    }
    return { sent: true, provider: 'resend' };
  }

  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();

  if (smtpHost && smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: smtpUser, pass: smtpPass },
    });
    await transporter.sendMail({
      from,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    });
    return { sent: true, provider: 'smtp' };
  }

  // No mail transport configured in preview environment
  console.info(`[Email Preview Skipped] To=${msg.to} Subject="${msg.subject}"`);
  return { sent: false, provider: 'unconfigured' };
}

export function buildCustomerConfirmationEmail(data: {
  requestId: string;
  name: string;
  email: string;
  purpose: string;
  zip?: string | null;
  preferredDate?: string | null;
  preferredTime?: string | null;
  estimatedMin?: number | null;
  estimatedMax?: number | null;
  phoneDisplay?: string;
}): OutboundEmail {
  const phone = data.phoneDisplay || siteConfig.phoneDisplay;
  const estLine =
    data.estimatedMin != null && data.estimatedMax != null
      ? `Estimated range noted: $${Math.round(data.estimatedMin).toLocaleString()} – $${Math.round(data.estimatedMax).toLocaleString()} (pending phone inspection review).`
      : '';

  const prefLine =
    data.preferredDate
      ? `Preferred appointment window: ${data.preferredDate} ${data.preferredTime || ''} ET (preferences only—owner confirms by phone).`
      : '';

  const text = [
    `Hello ${data.name},`,
    '',
    `We received your ${data.purpose} (${data.requestId}) for ${siteConfig.businessName}.`,
    siteConfig.hours.callbackExpectation,
    estLine,
    prefLine,
    '',
    `Need to reach us directly? Call ${phone} during ${siteConfig.hours.callHours}.`,
    'This is an automated confirmation email; please call us rather than replying by email.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:sans-serif;max-width:580px;margin:0 auto;color:#0F172A;line-height:1.6">
      <h2 style="margin-bottom:8px;">Request Received — ${escapeHtml(data.requestId)}</h2>
      <p>Hello ${escapeHtml(data.name)},</p>
      <p>Thank you for contacting <strong>${escapeHtml(siteConfig.businessName)}</strong> regarding <strong>${escapeHtml(data.purpose)}</strong>.</p>
      <p>${escapeHtml(siteConfig.hours.callbackExpectation)}</p>
      ${estLine ? `<p><strong>${escapeHtml(estLine)}</strong></p>` : ''}
      ${prefLine ? `<p>${escapeHtml(prefLine)}</p>` : ''}
      <p style="margin-top:18px;">To speak directly with our McLean team, call <strong>${escapeHtml(phone)}</strong> (${escapeHtml(siteConfig.hours.callHours)}).</p>
      <p style="font-size:12px;color:#475569;">Automated outbound notice from ${escapeHtml(siteConfig.businessName)}. All customer support is handled by phone.</p>
    </div>
  `;

  return {
    to: data.email,
    subject: `${siteConfig.businessName}: Request Confirmed (${data.requestId})`,
    text,
    html,
  };
}

export function buildOwnerAlertEmail(data: {
  requestId: string;
  name: string;
  phone: string;
  email: string;
  purpose: string;
  zip?: string | null;
  streetAddress?: string | null;
  panelCount?: number | null;
  serviceSlug?: string | null;
  message?: string | null;
}): OutboundEmail | null {
  const ownerEmail = (process.env.OWNER_NOTIFICATION_EMAIL || '').trim();
  if (!ownerEmail) return null;

  const text = [
    `New Lead Alert: ${data.requestId}`,
    `Purpose: ${data.purpose}`,
    `Name: ${data.name}`,
    `Phone: ${data.phone}`,
    `Email: ${data.email}`,
    `Address: ${data.streetAddress || 'N/A'} (ZIP: ${data.zip || 'N/A'})`,
    `Service: ${data.serviceSlug || 'N/A'} | Panels: ${data.panelCount ?? 'N/A'}`,
    `Message: ${data.message || 'N/A'}`,
  ].join('\n');

  return {
    to: ownerEmail,
    subject: `[McLean Solar Wash Lead] ${data.purpose} — ${data.name} (${data.requestId})`,
    text,
    html: `<pre style="font-family:sans-serif;white-space:pre-wrap;color:#0F172A;">${escapeHtml(text)}</pre>`,
  };
}

export function buildStatusUpdateEmail(data: {
  to: string;
  name: string;
  requestId: string;
  status: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  quotedPrice?: number | null;
}): OutboundEmail {
  const scheduleInfo =
    data.scheduledDate
      ? `Scheduled Window: ${data.scheduledDate} ${data.scheduledTime || ''} (America/New_York)`
      : '';
  const priceInfo = data.quotedPrice ? `Confirmed Quote: $${Number(data.quotedPrice).toLocaleString()}` : '';

  const text = [
    `Hello ${data.name},`,
    `Your request (${data.requestId}) status is now: ${data.status}.`,
    scheduleInfo,
    priceInfo,
    `Questions? Call us at ${siteConfig.phoneDisplay} (${siteConfig.hours.callHours}).`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    to: data.to,
    subject: `${siteConfig.businessName}: Update on ${data.requestId} (${data.status})`,
    text,
    html: `<div style="font-family:sans-serif;color:#0F172A;line-height:1.6;"><p>${escapeHtml(text).replace(/\n/g, '<br>')}</p></div>`,
  };
}

export function buildReviewRequestEmail(data: {
  to: string;
  name: string;
  reviewUrl: string;
}): OutboundEmail {
  const text = [
    `Hello ${data.name},`,
    '',
    `Thank you for having ${siteConfig.businessName} care for your solar panels in McLean.`,
    `If everything looked clear and spotless, we would truly appreciate a verified homeowner review using our short form:`,
    data.reviewUrl,
    '',
    `If you ever need follow-up service, please call ${siteConfig.phoneDisplay}.`,
  ].join('\n');

  return {
    to: data.to,
    subject: `Thank you from ${siteConfig.businessName} — Share a quick review`,
    text,
    html: `<div style="font-family:sans-serif;color:#0F172A;line-height:1.6;"><p>Hello ${escapeHtml(data.name)},</p><p>Thank you for choosing <strong>${escapeHtml(siteConfig.businessName)}</strong>.</p><p><a href="${escapeHtml(data.reviewUrl)}" style="display:inline-block;padding:10px 16px;background:#0F172A;color:#FFFFFF;text-decoration:none;border-radius:6px;">Leave a Verified Review</a></p><p>Need anything else? Call ${escapeHtml(siteConfig.phoneDisplay)}.</p></div>`,
  };
}
