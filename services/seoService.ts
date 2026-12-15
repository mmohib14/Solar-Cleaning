import { siteConfig } from '../config/siteConfig';
import { getMediaById, type ManifestImage } from './imageService';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  ogType?: 'website' | 'article';
  ogImage?: string;
  preloadHero?: boolean;
  preloadImage?: ManifestImage;
  breadcrumbs?: BreadcrumbItem[];
  serviceSchema?: {
    name: string;
    description: string;
    serviceType: string;
  };
  faqSchema?: { q: string; a: string }[];
  articleSchema?: {
    headline: string;
    description: string;
    dateModified: string;
  };
  imageObjects?: ManifestImage[];
  reviews?: { author_name: string; rating: number; comment: string; created_at: string }[];
}

export function resolveBaseUrl(reqHost?: string, reqProto?: string): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && !envUrl.includes('MY_APP_URL')) {
    return envUrl;
  }
  if (reqHost) {
    const proto = reqProto || 'https';
    return `${proto}://${reqHost}`;
  }
  return siteConfig.domain;
}

export function buildJsonLdGraphs(
  meta: PageMeta,
  baseUrl: string,
  settingsMap: Record<string, string>
): string[] {
  const graphs: Record<string, unknown>[] = [];
  const businessName = settingsMap.business_name || siteConfig.businessName;
  const phoneDisplay = settingsMap.phone_display || siteConfig.phoneDisplay;
  const verifiedStreet = (settingsMap.verified_address || '').trim();
  const heroMedia = meta.preloadImage || getMediaById('hero-main');
  const sameAs = [
    settingsMap.social_gbp,
    settingsMap.social_facebook,
    settingsMap.social_instagram,
    settingsMap.social_linkedin,
  ].filter((u) => Boolean(u && u.startsWith('http')));

  const localBusiness: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${baseUrl}/#business`,
    name: businessName,
    url: baseUrl,
    telephone: phoneDisplay,
    description: siteConfig.tagline,
    image: `${baseUrl}${heroMedia.publicPath}`,
    areaServed: [
      {
        '@type': 'City',
        name: 'McLean',
        containedInPlace: {
          '@type': 'AdministrativeArea',
          name: 'Fairfax County, Virginia',
        },
      },
      { '@type': 'PostalCodeSpecification', postalCode: '22101', addressCountry: 'US' },
      { '@type': 'PostalCodeSpecification', postalCode: '22102', addressCountry: 'US' },
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '07:30',
        closes: '18:00',
      },
    ],
  };

  if (verifiedStreet) {
    localBusiness.address = {
      '@type': 'PostalAddress',
      streetAddress: verifiedStreet,
      addressLocality: 'McLean',
      addressRegion: 'VA',
      postalCode: '22101',
      addressCountry: 'US',
    };
  }

  if (sameAs.length > 0) {
    localBusiness.sameAs = sameAs;
  }

  // Only emit AggregateRating & Review when REAL approved DB reviews exist
  if (meta.reviews && meta.reviews.length > 0) {
    const avg =
      Math.round(
        (meta.reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / meta.reviews.length) * 10
      ) / 10;

    localBusiness.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: avg,
      reviewCount: meta.reviews.length,
    };
    localBusiness.review = meta.reviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author_name },
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      reviewBody: r.comment,
      datePublished: String(r.created_at || '').slice(0, 10),
    }));
  }

  graphs.push(localBusiness);

  graphs.push({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    url: baseUrl,
    name: businessName,
    inLanguage: 'en-US',
  });

  if (meta.breadcrumbs && meta.breadcrumbs.length > 0) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: meta.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: `${baseUrl}${b.path}`,
      })),
    });
  }

  if (meta.serviceSchema) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: meta.serviceSchema.name,
      serviceType: meta.serviceSchema.serviceType,
      description: meta.serviceSchema.description,
      provider: { '@id': `${baseUrl}/#business` },
      areaServed: [
        { '@type': 'PostalCodeSpecification', postalCode: '22101', addressCountry: 'US' },
        { '@type': 'PostalCodeSpecification', postalCode: '22102', addressCountry: 'US' },
      ],
    });
  }

  if (meta.faqSchema && meta.faqSchema.length > 0) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: meta.faqSchema.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  if (meta.articleSchema) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: meta.articleSchema.headline,
      description: meta.articleSchema.description,
      dateModified: meta.articleSchema.dateModified,
      image: `${baseUrl}${heroMedia.publicPath}`,
      publisher: { '@id': `${baseUrl}/#business` },
      mainEntityOfPage: `${baseUrl}${meta.path}`,
    });
  }

  // ImageObject structured data for primary page photography
  const keyImages = (meta.imageObjects && meta.imageObjects.length > 0 ? meta.imageObjects : [heroMedia]).slice(0, 6);
  for (const img of keyImages) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'ImageObject',
      contentUrl: `${baseUrl}${img.publicPath}`,
      url: `${baseUrl}${img.publicPath}`,
      name: img.caption,
      caption: img.alt,
      width: img.width,
      height: img.height,
      representativeOfPage: img.id === heroMedia.id,
      creator: {
        '@type': 'Organization',
        name: img.photographer || businessName,
      },
    });
  }

  return graphs.map((g) => JSON.stringify(g));
}
