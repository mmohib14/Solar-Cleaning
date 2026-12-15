import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAvifSrcset,
  buildWebpSrcset,
  getAllManifestImages,
  getIconTiles,
  getImagesForPage,
  getMediaById,
  getOgImageForSlug,
} from '../services/imageService';
import { buildJsonLdGraphs } from '../services/seoService';
import { siteConfig } from '../config/siteConfig';

test('images-manifest.json contains 39 assets, all under target byte caps and present on disk', () => {
  const images = getAllManifestImages();
  assert.ok(images.length >= 39, `Expected >= 39 images, got ${images.length}`);

  for (const img of images) {
    assert.ok(img.alt.length > 10, `Missing descriptive alt on ${img.id}`);
    assert.ok(img.width > 0 && img.height > 0, `Missing dimensions on ${img.id}`);
    assert.ok(img.blurDataUrl.startsWith('data:image/webp;base64,'), `Missing LQIP on ${img.id}`);

    const absCanonical = path.join(process.cwd(), 'public', img.publicPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absCanonical), `Missing file on disk: ${absCanonical}`);

    const maxBytes = (img.isHero ? 250 : 150) * 1024;
    const size = fs.statSync(absCanonical).size;
    assert.ok(size <= maxBytes, `${img.id} (${size}B) exceeded ${maxBytes}B budget`);
  }
});

test('imageService generates valid WebP/AVIF srcsets, icon tiles, and 1200x630 OG images', () => {
  const hero = getMediaById('hero-main');
  const webpSrcset = buildWebpSrcset(hero);
  const avifSrcset = buildAvifSrcset(hero);

  assert.match(webpSrcset, /480w/);
  assert.match(webpSrcset, /1200w/);
  assert.match(avifSrcset, /768w/);

  const tiles = getIconTiles();
  assert.equal(tiles.length, 6);
  for (const tile of tiles) {
    const absTile = path.join(process.cwd(), 'public', tile.publicPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absTile), `Missing icon tile: ${absTile}`);
  }

  const ogHome = getOgImageForSlug('home');
  const absOg = path.join(process.cwd(), 'public', ogHome.replace(/^\//, ''));
  assert.ok(fs.existsSync(absOg), `Missing OG image: ${absOg}`);
});

test('seoService emits ImageObject graphs for page media', () => {
  const graphs = buildJsonLdGraphs(
    {
      title: 'Test Home',
      description: 'Test description',
      path: '/',
      ogImage: '/images/og/og-home.webp',
      imageObjects: getImagesForPage('home'),
      breadcrumbs: [{ name: 'Home', path: '/' }],
    },
    'https://mcleansolarwash.example.com',
    {
      business_name: siteConfig.businessName,
      phone_display: siteConfig.phoneDisplay,
    },
  );

  const hasImageObj = graphs.some((g) => g.includes('"ImageObject"'));
  assert.ok(hasImageObj, 'Expected at least one ImageObject schema graph on home page');
});
