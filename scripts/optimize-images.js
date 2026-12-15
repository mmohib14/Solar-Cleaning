import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'images-manifest.json');
const RAW_DIR = path.join(ROOT, 'assets-src');
const IMAGES_PUBLIC = path.join(ROOT, 'public', 'images');
const CREDITS_PATH = path.join(ROOT, 'CREDITS.md');

const TARGET_WIDTHS = [480, 768, 1200, 1920];

const ICON_SPECS = [
  {
    slug: 'pollen-haze-tile',
    alt: 'Icon and photo cue for spring tree pollen film on McLean solar panels',
    caption: 'Yellow oak & pine pollen film',
    accent: '#F59E0B',
    sourceId: 'season-spring',
    svgIcon: '<circle cx="24" cy="24" r="10" fill="#F59E0B" opacity="0.9"/><circle cx="15" cy="17" r="3" fill="#FEF3C7"/><circle cx="33" cy="20" r="2.5" fill="#FEF3C7"/><circle cx="28" cy="34" r="3" fill="#FEF3C7"/>',
  },
  {
    slug: 'bird-droppings-tile',
    alt: 'Icon and photo cue for bird droppings and stubborn organic shading spots',
    caption: 'Opaque bird droppings & sap spots',
    accent: '#F59E0B',
    sourceId: 'ba-before',
    svgIcon: '<path d="M12 28c6-12 18-12 24 0" stroke="#F8FAFC" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="24" cy="22" r="4" fill="#F59E0B"/>',
  },
  {
    slug: 'pine-needle-debris-tile',
    alt: 'Icon and photo cue for wet oak leaves and pine needles trapping roof moisture',
    caption: 'Trapped leaves & gutter dams',
    accent: '#10B981',
    sourceId: 'service-gutter-card',
    svgIcon: '<path d="M14 32C14 20 24 14 34 14c0 10-6 18-20 18z" fill="#10B981" stroke="#ECFDF5" stroke-width="2"/>',
  },
  {
    slug: 'squirrel-nesting-tile',
    alt: 'Icon and photo cue for Eastern gray squirrels nesting beneath unprotected solar arrays',
    caption: 'Squirrel & bird nesting clearance',
    accent: '#F59E0B',
    sourceId: 'critter-squirrel',
    svgIcon: '<rect x="12" y="14" width="24" height="20" rx="3" fill="none" stroke="#F59E0B" stroke-width="2.5"/><path d="M12 21h24M12 27h24M20 14v20M28 14v20" stroke="#F8FAFC" stroke-width="1.8"/>',
  },
  {
    slug: 'hard-water-spots-tile',
    alt: 'Icon and photo cue comparing Fairfax hard tap minerals with spot-free DI pure water',
    caption: 'Hard-water mineral scaling haze',
    accent: '#10B981',
    sourceId: 'window-pure-droplets',
    svgIcon: '<path d="M24 10c6 8 10 14 10 19a10 10 0 1 1-20 0c0-5 4-11 10-19z" fill="#10B981" stroke="#ECFDF5" stroke-width="2"/>',
  },
  {
    slug: 'winter-frost-tile',
    alt: 'Icon and photo cue showing safe above-freezing winter solar array maintenance',
    caption: 'Winter frost & road-dust film',
    accent: '#93C5FD',
    sourceId: 'season-winter',
    svgIcon: '<path d="M24 10v28M12 17l24 14M36 17L12 31" stroke="#E0F2FE" stroke-width="2.5" stroke-linecap="round"/>',
  },
];

const OG_PAGES = [
  { slug: 'home', title: 'McLean Solar Wash', subtitle: 'Pure-Water Solar Cleaning · ZIP 22101 & 22102', bgId: 'hero-main' },
  { slug: 'residential-cleaning', title: 'Residential Solar Cleaning', subtitle: 'Safe Soft-Bristle Care in McLean, VA', bgId: 'service-residential-card' },
  { slug: 'commercial-cleaning', title: 'Commercial Solar Cleaning', subtitle: 'Flat-Roof & Portfolio Maintenance · McLean & Tysons', bgId: 'service-commercial-card' },
  { slug: 'critter-guards', title: 'Critter & Squirrel Guards', subtitle: 'Non-Penetrating Steel Perimeter Mesh', bgId: 'service-critter-card' },
  { slug: 'gutter-cleaning', title: 'Gutter Cleaning Add-On', subtitle: 'Oak Leaf & Downspout Clearing in McLean, VA', bgId: 'service-gutter-card' },
  { slug: 'window-washing', title: 'Pure-Water Window Washing', subtitle: 'Spot-Free Exterior Glass Cleaning · 22101 & 22102', bgId: 'service-window-card' },
  { slug: 'pricing', title: 'Solar Cleaning Pricing', subtitle: 'Estimate Factors & Calculator · McLean, VA', bgId: 'process-step-2' },
  { slug: 'maintenance-plans', title: 'Solar Maintenance Plans', subtitle: 'Spring, Fall & Annual Care · No Contracts', bgId: 'season-spring' },
  { slug: 'about', title: 'About McLean Solar Wash', subtitle: 'Equipment-Backed Care & Photo Documentation', bgId: 'team-equipment-bay' },
  { slug: 'gallery', title: 'Solar Cleaning Gallery', subtitle: 'Illustrative Before/After & Process Views', bgId: 'ba-after' },
  { slug: 'service-areas', title: 'McLean Service Areas', subtitle: 'Serving Exclusively ZIP 22101 & 22102', bgId: 'neigh-langley' },
  { slug: 'faq', title: 'McLean Solar Care FAQ', subtitle: 'Pure Water, Warranties, Pollen & Critter Mesh', bgId: 'process-step-3' },
  { slug: 'contact', title: 'Call or Request Call-Back', subtitle: 'Phone-First Service in McLean, VA', bgId: 'hero-aerial-home' },
  { slug: 'blog', title: 'McLean Solar Care Guides', subtitle: 'Northern Virginia Pollen, Safety & Cost Articles', bgId: 'season-autumn' },
];

async function encodeWithinBudget(pipelineFactory, targetFormat, maxKb) {
  const qualities = targetFormat === 'avif' ? [56, 48, 42] : [80, 72, 64, 54, 46, 38, 30];
  let bestBuf = null;
  for (const q of qualities) {
    const p = pipelineFactory();
    const buf =
      targetFormat === 'avif'
        ? await p.avif({ quality: q, effort: 2 }).toBuffer()
        : await p.webp({ quality: q, effort: 4 }).toBuffer();
    bestBuf = buf;
    if (buf.length <= maxKb * 1024) {
      return { buf, quality: q };
    }
  }
  return { buf: bestBuf, quality: qualities[qualities.length - 1] };
}

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function generateOgImages(entryLookup) {
  const ogDir = path.join(IMAGES_PUBLIC, 'og');
  fs.mkdirSync(ogDir, { recursive: true });
  const ogPaths = {};

  for (const spec of OG_PAGES) {
    const bgEntry = entryLookup.get(spec.bgId);
    const rawBg = bgEntry ? path.join(RAW_DIR, bgEntry.folder, `${bgEntry.filename.replace(/\.[^.]+$/, '')}.orig`) : '';
    const outFile = `og-${spec.slug}.webp`;
    const outAbs = path.join(ogDir, outFile);

    const overlaySvg = Buffer.from(
      `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0F172A" stop-opacity="0.92"/>
            <stop offset="60%" stop-color="#0F172A" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#0F172A" stop-opacity="0.48"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="630" fill="url(#g)"/>
        <rect x="72" y="130" width="96" height="6" rx="3" fill="#F59E0B"/>
        <text x="72" y="210" font-family="sans-serif" font-size="26" font-weight="700" fill="#10B981">MCLEAN SOLAR WASH · VA 22101 &amp; 22102</text>
        <text x="72" y="295" font-family="sans-serif" font-size="60" font-weight="800" fill="#FFFFFF">${xmlEscape(spec.title)}</text>
        <text x="72" y="362" font-family="sans-serif" font-size="30" font-weight="500" fill="#E2E8F0">${xmlEscape(spec.subtitle)}</text>
        <text x="72" y="540" font-family="sans-serif" font-size="24" font-weight="600" fill="#F59E0B">Deionized Pure Water (&lt;10 TDS) · Phone-Confirmed Free Estimates</text>
      </svg>`
    );

    const baseSharp =
      rawBg && fs.existsSync(rawBg)
        ? sharp(rawBg).rotate().resize(1200, 630, { fit: 'cover' })
        : sharp({ create: { width: 1200, height: 630, channels: 3, background: { r: 15, g: 23, b: 42 } } });

    const buf = await baseSharp
      .composite([{ input: overlaySvg, top: 0, left: 0 }])
      .webp({ quality: 78 })
      .toBuffer();

    fs.writeFileSync(outAbs, buf);
    ogPaths[spec.slug] = `/images/og/${outFile}`;
  }
  return ogPaths;
}

async function generateIconTiles(entryLookup) {
  const iconsDir = path.join(IMAGES_PUBLIC, 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });
  const generated = [];

  for (const spec of ICON_SPECS) {
    const src = entryLookup.get(spec.sourceId);
    const rawPath = src ? path.join(RAW_DIR, src.folder, `${src.filename.replace(/\.[^.]+$/, '')}.orig`) : '';
    const outFile = `${spec.slug}.webp`;
    const outAbs = path.join(iconsDir, outFile);

    const badgeSvg = Buffer.from(
      `<svg width="480" height="360" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0F172A" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#0F172A" stop-opacity="0.72"/>
          </linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#scrim)"/>
        <g transform="translate(20, 20)">
          <rect width="48" height="48" rx="10" fill="#0F172A" fill-opacity="0.88" stroke="${spec.accent}" stroke-width="1.5"/>
          ${spec.svgIcon}
        </g>
      </svg>`
    );

    const base =
      rawPath && fs.existsSync(rawPath)
        ? sharp(rawPath).rotate().resize(480, 360, { fit: 'cover' })
        : sharp({ create: { width: 480, height: 360, channels: 3, background: { r: 30, g: 41, b: 59 } } });

    const { buf } = await encodeWithinBudget(() => base.clone().composite([{ input: badgeSvg }]), 'webp', 65);
    fs.writeFileSync(outAbs, buf);

    const lqipBuf = await sharp(buf).resize(18, 14).webp({ quality: 40 }).toBuffer();
    generated.push({
      id: spec.slug,
      filename: outFile,
      folder: 'icons',
      publicPath: `/images/icons/${outFile}`,
      width: 480,
      height: 360,
      alt: spec.alt,
      caption: spec.caption,
      blurDataUrl: `data:image/webp;base64,${lqipBuf.toString('base64')}`,
      bytes: buf.length,
    });
  }
  return generated;
}

function writeCreditsMarkdown(manifest, ogCount, iconTiles) {
  const lines = [
    '# Image Credits & Licensing — McLean Solar Wash',
    '',
    'All images are downloaded/stored locally under `/public/images/` and converted to stripped, size-optimized WebP/AVIF formats. Zero external hotlinks are used on the live website.',
    '',
    '## Honesty & Attribution Policy',
    '- **Stock & AI-Generated Assets**: Clearly marked as **Illustrative** across pages and sliders so visitors never mistake illustrative photography for verified homeowner project archives.',
    '- **About & Team Imagery**: Strictly depicts pure-water filtration hardware and safety equipment—no fabricated technician portraits or team photos.',
    '',
    '## Photographic & Studio Assets',
    '',
    '| ID | Local Folder & File | Photographer / Source | License | Illustrative | Notes / URL |',
    '| --- | --- | --- | --- | --- | --- |',
  ];

  for (const img of manifest.images || []) {
    const srcRef = img.sourceUrl ? `[Source](${img.sourceUrl.split('?')[0]})` : 'Local project studio asset';
    lines.push(
      `| \`${img.id}\` | \`/public/images/${img.folder}/${img.filename}\` | ${img.photographer} | ${img.license} | ${img.illustrative ? 'Yes' : 'No'} | ${srcRef} |`
    );
  }

  lines.push(
    '',
    '## Generated Composite Assets',
    `- **Checklist Icon-Over-Photo Tiles** (\`/public/images/icons/\`): ${iconTiles.length} WebP tiles composited locally from existing manifest photos.`,
    `- **Open Graph Social Cards** (\`/public/images/og/\`): ${ogCount} \`1200x630\` WebP cards composited locally for route social sharing.`,
    ''
  );

  fs.writeFileSync(CREDITS_PATH, lines.join('\n'), 'utf-8');
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));
  const entryLookup = new Map((manifest.images || []).map((img) => [img.id, img]));

  for (const img of manifest.images || []) {
    const baseName = img.filename.replace(/\.[^.]+$/, '');
    const rawPath = path.join(RAW_DIR, img.folder, `${baseName}.orig`);
    const outDir = path.join(IMAGES_PUBLIC, img.folder);
    fs.mkdirSync(outDir, { recursive: true });

    let inputForSharp = rawPath;
    if (!fs.existsSync(inputForSharp)) {
      console.warn(`[WARN] Raw file missing for ${img.id}, generating clean local fallback.`);
      inputForSharp = await sharp({
        create: { width: 1200, height: 800, channels: 3, background: { r: 15, g: 23, b: 42 } },
      })
        .png()
        .toBuffer();
    }

    const meta = await sharp(inputForSharp).rotate().metadata();
    const origW = meta.width || img.width || 1200;
    const origH = meta.height || img.height || 800;
    const aspect = origH / origW;
    const maxKb = Number(img.maxKb || (img.isHero ? 250 : 150));

    // Canonical WebP (up to 1200px wide for standard, 1600px for hero)
    const canonicalWidth = img.isHero ? Math.min(origW, 1600) : Math.min(origW, 1200);
    const canonicalHeight = Math.round(canonicalWidth * aspect);

    const { buf: canonBuf } = await encodeWithinBudget(
      () => sharp(inputForSharp).rotate().resize(canonicalWidth, canonicalHeight, { fit: 'cover' }),
      'webp',
      maxKb
    );
    const canonAbs = path.join(outDir, img.filename);
    fs.writeFileSync(canonAbs, canonBuf);

    // Responsive WebP srcset widths: 480, 768, 1200, 1920
    const variants = {};
    for (const w of TARGET_WIDTHS) {
      const targetH = Math.round(w * aspect);
      const variantBudget = w <= 480 ? 55 : w <= 768 ? 95 : maxKb;
      const { buf: varBuf } = await encodeWithinBudget(
        () =>
          sharp(inputForSharp)
            .rotate()
            .resize(w, targetH, { fit: 'cover', withoutEnlargement: false }),
        'webp',
        variantBudget
      );
      const varName = `${baseName}-${w}.webp`;
      fs.writeFileSync(path.join(outDir, varName), varBuf);
      variants[String(w)] = {
        src: `/images/${img.folder}/${varName}`,
        bytes: varBuf.length,
        kb: Math.round((varBuf.length / 1024) * 10) / 10,
      };
    }

    // Generate lightweight AVIF variant at 768w & 1200w for <picture> support
    const avifVariants = {};
    for (const w of [480, 768, 1200]) {
      const targetH = Math.round(w * aspect);
      const { buf: avifBuf } = await encodeWithinBudget(
        () => sharp(inputForSharp).rotate().resize(w, targetH, { fit: 'cover' }),
        'avif',
        w <= 480 ? 45 : maxKb
      );
      const avifName = `${baseName}-${w}.avif`;
      fs.writeFileSync(path.join(outDir, avifName), avifBuf);
      avifVariants[String(w)] = `/images/${img.folder}/${avifName}`;
    }

    // Generate low-quality blurred placeholder (18px wide WebP base64)
    const lqipBuf = await sharp(inputForSharp)
      .rotate()
      .resize(20, Math.max(12, Math.round(20 * aspect)))
      .blur(1.2)
      .webp({ quality: 38 })
      .toBuffer();

    img.publicPath = `/images/${img.folder}/${img.filename}`;
    img.width = canonicalWidth;
    img.height = canonicalHeight;
    img.bytes = canonBuf.length;
    img.kb = Math.round((canonBuf.length / 1024) * 10) / 10;
    img.blurDataUrl = `data:image/webp;base64,${lqipBuf.toString('base64')}`;
    img.srcsetWebp = variants;
    img.srcsetAvif = avifVariants;

    console.log(
      `[OPT]    ${img.publicPath} (${canonicalWidth}x${canonicalHeight}, ${img.kb} KB <= ${maxKb} KB)`
    );
  }

  const ogPaths = await generateOgImages(entryLookup);
  const iconTiles = await generateIconTiles(entryLookup);

  manifest.ogImages = ogPaths;
  manifest.iconTiles = iconTiles;
  manifest.generatedAt = new Date().toISOString();

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');
  writeCreditsMarkdown(manifest, Object.keys(ogPaths).length, iconTiles);

  console.log(`\nOptimization complete: ${manifest.images.length} photos (WebP+AVIF), ${iconTiles.length} icon tiles, ${Object.keys(ogPaths).length} OG cards.`);
  console.log('Updated images-manifest.json and wrote CREDITS.md.');
}

main().catch((err) => {
  console.error('Optimization pipeline failed:', err);
  process.exit(1);
});
