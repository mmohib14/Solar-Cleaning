import fs from 'node:fs';
import path from 'node:path';

export interface ManifestImageVariant {
  src: string;
  bytes: number;
  kb: number;
}

export interface ManifestImage {
  id: string;
  filename: string;
  folder: string;
  sourceSite: string;
  sourceUrl: string;
  photographer: string;
  license: string;
  alt: string;
  caption: string;
  pages: string[];
  width: number;
  height: number;
  maxKb: number;
  isHero?: boolean;
  illustrative: boolean;
  publicPath: string;
  kb: number;
  blurDataUrl: string;
  srcsetWebp: Record<string, ManifestImageVariant>;
  srcsetAvif?: Record<string, string>;
}

export interface IconTileItem {
  id: string;
  filename: string;
  folder: string;
  publicPath: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  blurDataUrl: string;
  bytes: number;
}

interface ImageManifestFile {
  images: ManifestImage[];
  ogImages: Record<string, string>;
  iconTiles: IconTileItem[];
}

let cachedManifest: ImageManifestFile | null = null;

function loadManifest(): ImageManifestFile {
  if (cachedManifest) return cachedManifest;
  const manifestPath = path.join(process.cwd(), 'images-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    cachedManifest = { images: [], ogImages: {}, iconTiles: [] };
    return cachedManifest;
  }
  cachedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as ImageManifestFile;
  return cachedManifest;
}

export function getAllManifestImages(): ManifestImage[] {
  return loadManifest().images || [];
}

export function getMediaById(id: string): ManifestImage {
  const images = getAllManifestImages();
  const found = images.find((img) => img.id === id) || images[0];
  if (!found) {
    return {
      id: 'fallback',
      filename: 'solar-panel-cleaning-mclean-va-hero.webp',
      folder: 'hero',
      sourceSite: 'Local',
      sourceUrl: '',
      photographer: 'McLean Solar Wash',
      license: 'Owned Commercial Asset',
      alt: 'Solar panels on a McLean VA residence',
      caption: 'Spot-free solar panel care in McLean, VA.',
      pages: ['home'],
      width: 1376,
      height: 768,
      maxKb: 250,
      illustrative: true,
      publicPath: '/images/hero/solar-panel-cleaning-mclean-va-hero.webp',
      kb: 240,
      blurDataUrl: '',
      srcsetWebp: {},
    };
  }
  return found;
}

export function getImagesForPage(pageKey: string): ManifestImage[] {
  const all = getAllManifestImages();
  return all.filter((img) => Array.isArray(img.pages) && img.pages.includes(pageKey));
}

export function getIconTiles(): IconTileItem[] {
  return loadManifest().iconTiles || [];
}

export function getOgImageForSlug(slug: string): string {
  const ogs = loadManifest().ogImages || {};
  return ogs[slug] || ogs.home || '/images/og/og-home.webp';
}

export function buildWebpSrcset(img: ManifestImage): string {
  const widths = ['480', '768', '1200', '1920'];
  const parts: string[] = [];
  for (const w of widths) {
    const v = img.srcsetWebp?.[w];
    if (v?.src) {
      parts.push(`${v.src} ${w}w`);
    }
  }
  return parts.length > 0 ? parts.join(', ') : `${img.publicPath} ${img.width}w`;
}

export function buildAvifSrcset(img: ManifestImage): string {
  if (!img.srcsetAvif) return '';
  const parts: string[] = [];
  for (const w of ['480', '768', '1200']) {
    if (img.srcsetAvif[w]) {
      parts.push(`${img.srcsetAvif[w]} ${w}w`);
    }
  }
  return parts.join(', ');
}
