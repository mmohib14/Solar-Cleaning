import type { NextFunction, Request, Response } from 'express';
import { siteConfig } from '../config/siteConfig';
import { getPublicSettingsMap } from '../models/contentModel';
import { resolveBaseUrl } from '../services/seoService';

function buildErrorLocals(settings: Record<string, string>) {
  const ga4Id = (process.env.GA4_MEASUREMENT_ID || '').trim();
  const gtmId = (process.env.GTM_CONTAINER_ID || '').trim();
  return {
    siteConfig,
    settings,
    phoneDisplay: settings.phone_display || siteConfig.phoneDisplay,
    phoneHref: settings.phone_href || siteConfig.phoneHref,
    callHours: settings.call_hours || siteConfig.hours.callHours,
    serviceHours: settings.service_hours || siteConfig.hours.serviceHours,
    afterHoursMessage: settings.after_hours_message || siteConfig.hours.afterHoursMessage,
    analytics: {
      ga4Id,
      gtmId,
      gscVerification: (process.env.GSC_VERIFICATION || '').trim(),
      usesNonEssentialCookies: Boolean(ga4Id || gtmId),
    },
    jsonLdGraphs: [],
  };
}

export async function renderNotFoundPage(req: Request, res: Response): Promise<void> {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'API endpoint not found.' });
    return;
  }

  const settings = await getPublicSettingsMap().catch(() => ({} as Record<string, string>));
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);

  res.status(404).render('pages/404', {
    ...buildErrorLocals(settings),
    baseUrl,
    currentPath: req.path,
    meta: {
      title: `Page Not Found | ${siteConfig.businessName}`,
      description: 'The requested page could not be found. Browse our McLean solar cleaning services or call us.',
      path: req.path,
      noindex: true,
    },
  });
}

export async function handleServerError(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  console.error('[Server Error]', err);
  if (req.path.startsWith('/api/')) {
    res.status(500).json({ error: 'Unexpected server error. Please try again or call us directly.' });
    return;
  }

  const settings = await getPublicSettingsMap().catch(() => ({} as Record<string, string>));
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);

  res.status(500).render('pages/500', {
    ...buildErrorLocals(settings),
    baseUrl,
    currentPath: req.path,
    meta: {
      title: `Temporary Error | ${siteConfig.businessName}`,
      description: 'An unexpected error occurred. Please try again or call our McLean office.',
      path: req.path,
      noindex: true,
    },
  });
}
