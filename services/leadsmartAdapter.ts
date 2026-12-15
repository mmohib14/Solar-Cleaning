import { executeSql, nowSqlExpr, queryAll } from '../models/database';

export interface LeadSmartPayload {
  requestId: string;
  name: string;
  phone: string;
  email: string;
  purpose: string;
  streetAddress?: string | null;
  zip?: string | null;
  panelCount?: number | null;
  roofHeight?: number | null;
  serviceSlug?: string | null;
  preferredDate?: string | null;
  preferredTime?: string | null;
  estimatedMin?: number | null;
  estimatedMax?: number | null;
  message?: string | null;
  source: string;
}

export interface LeadSmartSyncResult {
  status: 'sent' | 'failed' | 'pending';
  externalId?: string;
  error?: string;
  httpStatus?: number | null;
}

/**
 * LeadSmart CRM Adapter
 * Clearly marked configuration points:
 *  - process.env.LEADSMART_API_URL
 *  - process.env.LEADSMART_API_KEY
 *  - process.env.LEADSMART_ACCOUNT_ID
 * Endpoints vary by LeadSmart tenant/API plan; no endpoint URL is guessed here.
 */
export function buildLeadSmartRequestBody(payload: LeadSmartPayload) {
  return {
    accountId: (process.env.LEADSMART_ACCOUNT_ID || '').trim() || undefined,
    externalRequestId: payload.requestId,
    contact: {
      fullName: payload.name,
      phone: payload.phone,
      email: payload.email,
      streetAddress: payload.streetAddress || null,
      postalCode: payload.zip || null,
      city: 'McLean',
      state: 'VA',
    },
    leadDetails: {
      purpose: payload.purpose,
      serviceSlug: payload.serviceSlug || null,
      panelCount: payload.panelCount ?? null,
      roofHeight: payload.roofHeight ?? null,
      preferredDate: payload.preferredDate || null,
      preferredTime: payload.preferredTime || null,
      estimatedRangeUsd:
        payload.estimatedMin != null && payload.estimatedMax != null
          ? [payload.estimatedMin, payload.estimatedMax]
          : null,
      notes: payload.message || null,
      source: payload.source,
    },
  };
}

export async function dispatchLeadToLeadSmart(
  leadId: number,
  payload: LeadSmartPayload,
  attemptNumber = 1
): Promise<LeadSmartSyncResult> {
  const apiUrl = (process.env.LEADSMART_API_URL || '').trim();
  const apiKey = (process.env.LEADSMART_API_KEY || '').trim();
  const bodyObj = buildLeadSmartRequestBody(payload);
  const bodyJson = JSON.stringify(bodyObj);

  if (!apiUrl || !apiKey) {
    const note =
      'LeadSmart adapter not configured: set LEADSMART_API_URL and LEADSMART_API_KEY in server environment variables.';
    await executeSql(
      `INSERT INTO leadsmart_sync_logs (lead_id, attempt_number, status, http_status, request_payload, error_message)
       VALUES (?, ?, 'pending', NULL, ?, ?)`,
      [leadId, attemptNumber, bodyJson, note]
    );
    await executeSql(
      `UPDATE leads SET leadsmart_status = 'pending', leadsmart_attempts = ?, leadsmart_last_error = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [attemptNumber, note, leadId]
    );
    return { status: 'pending', error: note, httpStatus: null };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-API-Key': apiKey,
      },
      body: bodyJson,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const responseText = (await res.text()).slice(0, 2000);

    if (res.ok) {
      let externalId = '';
      try {
        const parsed = JSON.parse(responseText) as { id?: string; leadId?: string };
        externalId = String(parsed.id || parsed.leadId || '');
      } catch {
        externalId = '';
      }

      await executeSql(
        `INSERT INTO leadsmart_sync_logs (lead_id, attempt_number, status, http_status, request_payload, response_body)
         VALUES (?, ?, 'sent', ?, ?, ?)`,
        [leadId, attemptNumber, res.status, bodyJson, responseText]
      );
      await executeSql(
        `UPDATE leads SET leadsmart_status = 'sent', leadsmart_external_id = COALESCE(NULLIF(?, ''), leadsmart_external_id), leadsmart_attempts = ?, leadsmart_last_error = NULL, updated_at = ${nowSqlExpr()} WHERE id = ?`,
        [externalId, attemptNumber, leadId]
      );
      return { status: 'sent', externalId, httpStatus: res.status };
    }

    const errMsg = `LeadSmart HTTP ${res.status}: ${responseText || res.statusText}`;
    await executeSql(
      `INSERT INTO leadsmart_sync_logs (lead_id, attempt_number, status, http_status, request_payload, response_body, error_message)
       VALUES (?, ?, 'failed', ?, ?, ?, ?)`,
      [leadId, attemptNumber, res.status, bodyJson, responseText, errMsg]
    );
    await executeSql(
      `UPDATE leads SET leadsmart_status = 'failed', leadsmart_attempts = ?, leadsmart_last_error = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [attemptNumber, errMsg, leadId]
    );
    return { status: 'failed', error: errMsg, httpStatus: res.status };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Network error calling LeadSmart API';
    await executeSql(
      `INSERT INTO leadsmart_sync_logs (lead_id, attempt_number, status, http_status, request_payload, error_message)
       VALUES (?, ?, 'failed', NULL, ?, ?)`,
      [leadId, attemptNumber, bodyJson, errMsg]
    );
    await executeSql(
      `UPDATE leads SET leadsmart_status = 'failed', leadsmart_attempts = ?, leadsmart_last_error = ?, updated_at = ${nowSqlExpr()} WHERE id = ?`,
      [attemptNumber, errMsg, leadId]
    );
    return { status: 'failed', error: errMsg, httpStatus: null };
  }
}

export async function getSyncLogsForLead(leadId: number) {
  return queryAll(
    'SELECT * FROM leadsmart_sync_logs WHERE lead_id = ? ORDER BY id DESC LIMIT 25',
    [leadId]
  );
}
