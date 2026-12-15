export interface TurnstileVerificationResult {
  success: boolean;
  configured: boolean;
  error?: string;
}

export function isTurnstileConfigured(): boolean {
  return Boolean(
    (process.env.TURNSTILE_SITE_KEY || '').trim() &&
      (process.env.TURNSTILE_SECRET_KEY || '').trim()
  );
}

export function getTurnstileSiteKey(): string {
  return (process.env.TURNSTILE_SITE_KEY || '').trim();
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret || !(process.env.TURNSTILE_SITE_KEY || '').trim()) {
    return { success: true, configured: false };
  }

  if (!token || !token.trim()) {
    return {
      success: false,
      configured: true,
      error: 'Please complete the human verification check before submitting.',
    };
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token.trim());
    if (remoteIp) form.set('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) {
      return {
        success: false,
        configured: true,
        error: 'Spam check failed. Please refresh the check and submit again.',
      };
    }

    return { success: true, configured: true };
  } catch {
    return {
      success: false,
      configured: true,
      error: 'Verification service temporarily unreachable. Please call us or try again.',
    };
  }
}
