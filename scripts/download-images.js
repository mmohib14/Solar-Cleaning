import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'images-manifest.json');
const RAW_DIR = path.join(ROOT, 'assets-src');
const IMAGES_PUBLIC = path.join(ROOT, 'public', 'images');

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function downloadWithRetry(url, destPath, retries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'McLeanSolarWash-ImagePipeline/1.0',
          Accept: 'image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const ct = String(res.headers.get('content-type') || '');
      if (!ct.startsWith('image/')) {
        throw new Error(`Unexpected content-type: ${ct}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) {
        throw new Error(`Downloaded payload too small (${buf.length} bytes)`);
      }
      fs.writeFileSync(destPath, buf);
      return buf.length;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await sleep(800 * attempt);
      }
    }
  }
  throw lastError;
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('Missing images-manifest.json at project root.');
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));

  // Ensure every required public/images/<folder> exists
  for (const folder of manifest.targetFolders || []) {
    fs.mkdirSync(path.join(IMAGES_PUBLIC, folder), { recursive: true });
    fs.mkdirSync(path.join(RAW_DIR, folder), { recursive: true });
  }

  const missing = [];
  let downloadedCount = 0;
  let copiedLocalCount = 0;

  for (const entry of manifest.images || []) {
    const folderDir = path.join(RAW_DIR, entry.folder);
    fs.mkdirSync(folderDir, { recursive: true });
    const baseName = entry.filename.replace(/\.[^.]+$/, '');
    const rawDest = path.join(folderDir, `${baseName}.orig`);

    if (entry.localSource) {
      const localAbs = path.join(ROOT, entry.localSource);
      if (fs.existsSync(localAbs)) {
        fs.copyFileSync(localAbs, rawDest);
        copiedLocalCount++;
        console.log(`[LOCAL]  ${entry.folder}/${entry.filename} <- ${entry.localSource}`);
        continue;
      }
    }

    if (entry.sourceUrl && entry.sourceUrl.startsWith('http')) {
      if (fs.existsSync(rawDest) && fs.statSync(rawDest).size > 4096) {
        console.log(`[CACHED] ${entry.folder}/${entry.filename}`);
        downloadedCount++;
        continue;
      }
      try {
        const bytes = await downloadWithRetry(entry.sourceUrl, rawDest, 3);
        downloadedCount++;
        console.log(`[FETCH]  ${entry.folder}/${entry.filename} (${Math.round(bytes / 1024)} KB)`);
      } catch (err) {
        console.error(`[FAIL]   ${entry.folder}/${entry.filename}: ${err.message}`);
        missing.push({ id: entry.id, folder: entry.folder, filename: entry.filename, url: entry.sourceUrl, error: err.message });
      }
    } else {
      missing.push({ id: entry.id, folder: entry.folder, filename: entry.filename, error: 'No sourceUrl or localSource found' });
    }
  }

  console.log(`\nSummary: ${downloadedCount} remote downloaded/cached, ${copiedLocalCount} local studio assets staged, ${missing.length} missing.`);
  if (missing.length > 0) {
    console.log('Missing files:', JSON.stringify(missing, null, 2));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Download pipeline failed:', err);
  process.exit(1);
});
