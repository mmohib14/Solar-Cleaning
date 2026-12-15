import type { Request, Response } from 'express';
import { siteConfig } from '../config/siteConfig';
import { getAllManifestImages, getImagesForPage } from '../services/imageService';
import { resolveBaseUrl } from '../services/seoService';

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageKeyFromPath(routePath: string): string {
  if (routePath === '/') return 'home';
  if (routePath.startsWith('/service-areas/')) return routePath.replace('/service-areas/', '');
  if (routePath.startsWith('/blog')) return 'blog';
  return routePath.replace(/^\//, '');
}

export function renderSitemap(req: Request, res: Response): void {
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);
  const paths = [
    '/',
    '/residential-cleaning',
    '/commercial-cleaning',
    '/critter-guards',
    '/gutter-cleaning',
    '/window-washing',
    '/pricing',
    '/maintenance-plans',
    '/about',
    '/gallery',
    '/service-areas',
    '/faq',
    '/contact',
    '/blog',
    '/privacy-policy',
    '/terms',
    ...siteConfig.neighborhoods.map((n) => `/service-areas/${n.slug}`),
    ...siteConfig.blogPosts.map((b) => `/blog/${b.slug}`),
  ];

  const allManifest = getAllManifestImages();
  const fallbackImgs = allManifest.slice(0, 2);
  const today = new Date().toISOString().slice(0, 10);

  const urls = paths
    .map((p) => {
      const key = pageKeyFromPath(p);
      const matched = getImagesForPage(key);
      const imgList = (matched.length > 0 ? matched : fallbackImgs).slice(0, 8);
      const imgXml =
        p === '/privacy-policy' || p === '/terms'
          ? ''
          : '\n' +
            imgList
              .map(
                (img) =>
                  `    <image:image>\n      <image:loc>${escapeXml(baseUrl + img.publicPath)}</image:loc>\n      <image:title>${escapeXml(img.alt)}</image:title>\n      <image:caption>${escapeXml(img.caption)}</image:caption>\n    </image:image>`
              )
              .join('\n');

      return `  <url>\n    <loc>${escapeXml(baseUrl + p)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${p === '/' ? 'weekly' : 'monthly'}</changefreq>\n    <priority>${p === '/' ? '1.0' : p.startsWith('/blog/') || p.startsWith('/service-areas/') ? '0.7' : '0.8'}</priority>${imgXml}\n  </url>`;
    })
    .join('\n');

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>`
  );
}

export function renderRobotsTxt(req: Request, res: Response): void {
  const baseUrl = resolveBaseUrl(req.get('x-forwarded-host') || req.get('host'), req.protocol);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin/',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n')
  );
}
