import type { Request, Response } from 'express';
import { FORM_PURPOSES, siteConfig, type FormPurpose } from '../config/siteConfig';
import {
  getActivePlans,
  getActiveServices,
  getApprovedReviews,
  getPricingRules,
  getPublicSettingsMap,
} from '../models/contentModel';
import {
  buildAvifSrcset,
  buildWebpSrcset,
  getIconTiles,
  getImagesForPage,
  getMediaById,
  getOgImageForSlug,
} from '../services/imageService';
import { buildJsonLdGraphs, resolveBaseUrl, type PageMeta } from '../services/seoService';
import { getTurnstileSiteKey, isTurnstileConfigured } from '../services/turnstileService';

async function loadSharedLocals(req: Request, meta: PageMeta) {
  const [settings, services, approvedReviews, plans, pricingRules] = await Promise.all([
    getPublicSettingsMap(),
    getActiveServices(),
    getApprovedReviews(),
    getActivePlans(),
    getPricingRules(),
  ]);

  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);
  const metaWithReviews: PageMeta = {
    ...meta,
    reviews: approvedReviews,
  };
  const jsonLdGraphs = buildJsonLdGraphs(metaWithReviews, baseUrl, settings);

  const ga4Id = (process.env.GA4_MEASUREMENT_ID || '').trim();
  const gtmId = (process.env.GTM_CONTAINER_ID || '').trim();
  const gscVerification = (process.env.GSC_VERIFICATION || '').trim();

  return {
    siteConfig,
    settings,
    services,
    approvedReviews,
    plans,
    pricingRules,
    baseUrl,
    currentPath: req.path,
    meta: metaWithReviews,
    jsonLdGraphs,
    formPurposes: FORM_PURPOSES,
    turnstileEnabled: isTurnstileConfigured(),
    turnstileSiteKey: getTurnstileSiteKey(),
    analytics: {
      ga4Id,
      gtmId,
      gscVerification,
      usesNonEssentialCookies: Boolean(ga4Id || gtmId),
    },
    phoneDisplay: settings.phone_display || siteConfig.phoneDisplay,
    phoneHref: settings.phone_href || siteConfig.phoneHref,
    callHours: settings.call_hours || siteConfig.hours.callHours,
    serviceHours: settings.service_hours || siteConfig.hours.serviceHours,
    afterHoursMessage: settings.after_hours_message || siteConfig.hours.afterHoursMessage,
    calculatorPublished: settings.calculator_published === '1',
    mapsEmbedUrl: (process.env.GOOGLE_MAPS_EMBED_URL || '').trim(),
    getMedia: getMediaById,
    buildWebpSrcset,
    buildAvifSrcset,
    iconTiles: getIconTiles(),
  };
}

export async function renderHomePage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('hero-main');
  const locals = await loadSharedLocals(req, {
    title: 'Solar Panel Cleaning in McLean, VA | McLean Solar Wash',
    description:
      'Deionized pure-water solar panel cleaning, critter guards & exterior care in McLean, VA (22101 & 22102). Safe soft-brush washing. Request a call back.',
    path: '/',
    ogImage: getOgImageForSlug('home'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('home'),
    breadcrumbs: [{ name: 'Home', path: '/' }],
  });

  res.render('pages/home', {
    ...locals,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Request a Free McLean Call-Back & Quote',
    },
  });
}

export async function renderServicePage(slug: string, req: Request, res: Response): Promise<void> {
  const serviceHeroMap: Record<string, string> = {
    'residential-cleaning': 'service-residential-card',
    'commercial-cleaning': 'service-commercial-card',
    'critter-guards': 'service-critter-card',
    'gutter-cleaning': 'service-gutter-card',
    'window-washing': 'service-window-card',
  };
  const heroImg = getMediaById(serviceHeroMap[slug] || 'hero-main');

  const locals = await loadSharedLocals(req, {
    title: 'Solar Panel Cleaning in McLean, VA | McLean Solar Wash',
    description: 'Professional solar panel service in McLean, VA (22101 & 22102).',
    path: req.path,
    ogImage: getOgImageForSlug(slug),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage(slug),
  });

  const service = locals.services.find((s) => s.slug === slug);
  if (!service) {
    res.status(404).render('pages/404', { ...locals, meta: { ...locals.meta, noindex: true } });
    return;
  }

  const seoTitles: Record<string, string> = {
    'residential-cleaning': 'Residential Solar Cleaning in McLean, VA | McLean Solar Wash',
    'commercial-cleaning': 'Commercial Solar Cleaning in McLean, VA | McLean Solar Wash',
    'critter-guards': 'Critter & Squirrel Guards in McLean, VA | McLean Solar Wash',
    'gutter-cleaning': 'Gutter Cleaning in McLean, VA | McLean Solar Wash',
    'window-washing': 'Window Washing in McLean, VA | McLean Solar Wash',
  };

  const meta: PageMeta = {
    title: seoTitles[slug] || `${service.short_title} in McLean, VA | McLean Solar Wash`,
    description: `${service.summary} Serving McLean, VA (ZIP 22101 & 22102). Call ${locals.phoneDisplay} for a free estimate.`,
    path: `/${slug}`,
    ogImage: getOgImageForSlug(slug),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage(slug),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: service.short_title, path: `/${slug}` },
    ],
    serviceSchema: {
      name: `${service.title} in McLean, VA`,
      description: service.hero_description,
      serviceType: service.title,
    },
    reviews: locals.approvedReviews,
  };

  const jsonLdGraphs = buildJsonLdGraphs(meta, locals.baseUrl, locals.settings);

  res.render('pages/service-detail', {
    ...locals,
    meta,
    jsonLdGraphs,
    service,
    heroMediaId: heroImg.id,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: slug,
      heading: `Request a Call Back for ${service.short_title}`,
    },
  });
}

export async function renderPricingPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('process-step-2');
  const locals = await loadSharedLocals(req, {
    title: 'Solar Cleaning Pricing in McLean, VA | McLean Solar Wash',
    description:
      'Transparent solar panel cleaning estimate factors and instant quote calculator for McLean, VA (22101 & 22102). Call or request a free estimate.',
    path: '/pricing',
    ogImage: getOgImageForSlug('pricing'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('pricing'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Pricing & Calculator', path: '/pricing' },
    ],
  });

  const publicPricingJson = locals.calculatorPublished ? JSON.stringify(locals.pricingRules) : '[]';

  res.render('pages/pricing', {
    ...locals,
    publicPricingJson,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Lock In Your Estimate & Request a Call Back',
    },
  });
}

export async function renderMaintenancePlansPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('season-spring');
  const locals = await loadSharedLocals(req, {
    title: 'Solar Maintenance Plans in McLean, VA | McLean Solar Wash',
    description:
      'Seasonal, twice-yearly, and annual solar panel maintenance plans for McLean, VA homeowners. Pay per visit with zero recurring contracts.',
    path: '/maintenance-plans',
    ogImage: getOgImageForSlug('maintenance-plans'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('maintenance-plans'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Maintenance Plans', path: '/maintenance-plans' },
    ],
  });

  res.render('pages/maintenance-plans', {
    ...locals,
    formDefaults: {
      purpose: 'Booking' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Request a Maintenance Plan Visit',
    },
  });
}

export async function renderFaqPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('process-step-3');
  const locals = await loadSharedLocals(req, {
    title: 'Solar Cleaning FAQ in McLean, VA | McLean Solar Wash',
    description:
      'Answers on deionized water, solar panel warranties, spring pollen timing, squirrel guards, and winter care in McLean, VA.',
    path: '/faq',
    ogImage: getOgImageForSlug('faq'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('faq'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'FAQ', path: '/faq' },
    ],
    faqSchema: siteConfig.faqs,
  });

  res.render('pages/faq', {
    ...locals,
    faqs: siteConfig.faqs,
    formDefaults: {
      purpose: 'Other' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Have a Specific Question About Your Roof?',
    },
  });
}

export async function renderContactPage(req: Request, res: Response): Promise<void> {
  const requestedPurpose = FORM_PURPOSES.includes(req.query.purpose as FormPurpose)
    ? (req.query.purpose as FormPurpose)
    : 'Quote / Call-Back Request';
  const heroImg = getMediaById('hero-aerial-home');

  const locals = await loadSharedLocals(req, {
    title: 'Contact & Phone Call-Back in McLean, VA | McLean Solar Wash',
    description:
      'Call McLean Solar Wash directly or request a scheduled phone call-back for solar panel cleaning in McLean, VA (22101 & 22102).',
    path: '/contact',
    ogImage: getOgImageForSlug('contact'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('contact'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Contact', path: '/contact' },
    ],
  });

  res.render('pages/contact', {
    ...locals,
    formDefaults: {
      purpose: requestedPurpose,
      serviceSlug: String(req.query.service || 'residential-cleaning'),
      heading: 'Request a Phone Call Back or Submit a Review',
    },
  });
}

export async function renderAboutPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('team-equipment-bay');
  const locals = await loadSharedLocals(req, {
    title: 'About Our McLean Solar Team | McLean Solar Wash',
    description:
      'Dedicated pure-water solar panel washing & wildlife exclusion serving McLean, VA (22101 & 22102) with honest methods and photo documentation.',
    path: '/about',
    ogImage: getOgImageForSlug('about'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('about'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'About', path: '/about' },
    ],
  });

  res.render('pages/about', {
    ...locals,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Request a Call Back From Our McLean Crew',
    },
  });
}

export async function renderGalleryPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('ba-after');
  const locals = await loadSharedLocals(req, {
    title: 'Solar Cleaning Gallery in McLean, VA | McLean Solar Wash',
    description:
      'Illustrative before-and-after solar cleaning and critter guard examples in McLean, VA. Verified homeowner project photos added upon consent.',
    path: '/gallery',
    ogImage: getOgImageForSlug('gallery'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('gallery'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Project Gallery', path: '/gallery' },
    ],
  });

  res.render('pages/gallery', {
    ...locals,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Request an Estimate for Your Array',
    },
  });
}

export async function renderServiceAreasPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('neigh-langley');
  const locals = await loadSharedLocals(req, {
    title: 'Service Areas in McLean, VA (22101 & 22102) | McLean Solar Wash',
    description:
      'Serving exclusively McLean, Virginia (Fairfax County ZIP 22101 & 22102): Langley, Chesterbrook, Woodside Estates, Salona Village & Tysons border.',
    path: '/service-areas',
    ogImage: getOgImageForSlug('service-areas'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('service-areas'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Service Areas', path: '/service-areas' },
    ],
  });

  res.render('pages/service-areas', {
    ...locals,
    neighborhoods: siteConfig.neighborhoods,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Check Availability at Your McLean Address',
    },
  });
}

export async function renderNeighborhoodPage(req: Request, res: Response): Promise<void> {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const profile = siteConfig.neighborhoods.find((n) => n.slug === slug);
  const neighHeroIds: Record<string, string> = {
    langley: 'neigh-langley',
    chesterbrook: 'neigh-chesterbrook',
    'woodside-estates': 'neigh-woodside',
    'salona-village': 'neigh-salona',
    'tysons-border': 'neigh-tysons',
  };
  const heroImg = getMediaById(neighHeroIds[slug] || 'neigh-langley');

  const locals = await loadSharedLocals(req, {
    title: profile ? profile.title : `Area Not Found | ${siteConfig.businessName}`,
    description: profile ? profile.metaDescription : 'Requested McLean service neighborhood not found.',
    path: `/service-areas/${slug}`,
    ogImage: getOgImageForSlug('service-areas'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage(slug),
    breadcrumbs: profile
      ? [
          { name: 'Home', path: '/' },
          { name: 'Service Areas', path: '/service-areas' },
          { name: profile.name, path: `/service-areas/${profile.slug}` },
        ]
      : undefined,
    faqSchema: profile ? profile.localQuestions : undefined,
    serviceSchema: profile
      ? {
          name: `Solar Panel Cleaning in ${profile.name}, McLean VA`,
          description: profile.summary,
          serviceType: 'Solar Panel Cleaning',
        }
      : undefined,
  });

  if (!profile) {
    res.status(404).render('pages/404', { ...locals, meta: { ...locals.meta, noindex: true } });
    return;
  }

  res.render('pages/neighborhood', {
    ...locals,
    profile,
    heroMediaId: heroImg.id,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: profile.primaryServiceSlug,
      heading: `Request a ${profile.name} (${profile.zip}) Estimate`,
    },
  });
}

export async function renderBlogIndexPage(req: Request, res: Response): Promise<void> {
  const heroImg = getMediaById('season-autumn');
  const locals = await loadSharedLocals(req, {
    title: 'McLean Solar Care Guides & Blog | McLean Solar Wash',
    description:
      'Local guides on McLean solar panel cleaning costs, Fairfax tree pollen season, squirrel guards, warranties, and pure-water care.',
    path: '/blog',
    ogImage: getOgImageForSlug('blog'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('blog'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog' },
    ],
  });

  res.render('pages/blog-index', {
    ...locals,
    posts: siteConfig.blogPosts,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Have Questions About Your Panels?',
    },
  });
}

export async function renderBlogPostPage(req: Request, res: Response): Promise<void> {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const post = siteConfig.blogPosts.find((p) => p.slug === slug);
  const heroImg = getMediaById('season-spring');

  const locals = await loadSharedLocals(req, {
    title: post ? post.metaTitle : `Article Not Found | ${siteConfig.businessName}`,
    description: post ? post.metaDescription : 'Requested solar guide was not found.',
    path: `/blog/${slug}`,
    ogType: 'article',
    ogImage: getOgImageForSlug('blog'),
    preloadHero: true,
    preloadImage: heroImg,
    imageObjects: getImagesForPage('blog'),
    breadcrumbs: post
      ? [
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: post.title, path: `/blog/${post.slug}` },
        ]
      : undefined,
    articleSchema: post
      ? {
          headline: post.title,
          description: post.metaDescription,
          dateModified: '2026-04-01',
        }
      : undefined,
  });

  if (!post) {
    res.status(404).render('pages/404', { ...locals, meta: { ...locals.meta, noindex: true } });
    return;
  }

  res.render('pages/blog-post', {
    ...locals,
    post,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug:
        post.targetServiceSlug === 'pricing' ||
        post.targetServiceSlug === 'faq' ||
        post.targetServiceSlug === 'gallery' ||
        post.targetServiceSlug === 'maintenance-plans'
          ? 'residential-cleaning'
          : post.targetServiceSlug,
      heading: 'Request a Call Back From a Local Technician',
    },
  });
}

export async function renderLegalPage(mode: 'privacy' | 'terms', req: Request, res: Response): Promise<void> {
  const title =
    mode === 'privacy'
      ? 'Privacy Policy | McLean Solar Wash'
      : 'Terms and Conditions | McLean Solar Wash';
  const description =
    mode === 'privacy'
      ? 'Privacy notice, phone-call consent (TCPA), EXIF photo stripping, and analytics policy for McLean Solar Wash.'
      : 'Service terms, phone confirmation policy, estimate ranges, and liability terms for McLean Solar Wash.';

  const locals = await loadSharedLocals(req, {
    title,
    description,
    path: req.path,
    ogImage: getOgImageForSlug('home'),
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: mode === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions', path: req.path },
    ],
  });

  res.render('pages/legal', {
    ...locals,
    legalMode: mode,
    formDefaults: {
      purpose: 'Quote / Call-Back Request' as FormPurpose,
      serviceSlug: 'residential-cleaning',
      heading: 'Request a Free McLean Call-Back & Quote',
    },
  });
}
