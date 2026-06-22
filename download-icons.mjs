/**
 * Downloads all icons from Cashfree CDN into the local repo,
 * then rewrites icons.json to point to jsDelivr-hosted URLs.
 *
 * Run: node download-icons.mjs
 * After: git add icons/ icons.json && git commit && git push
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const JSDELIVR_BASE = 'https://cdn.jsdelivr.net/gh/deesenapati/finance-icons-registry@main';
const ICONS_DIR = join(__dirname, 'icons');

const registry = JSON.parse(readFileSync(join(__dirname, 'icons.json'), 'utf8'));

async function download(url, destPath) {
  if (existsSync(destPath)) return true; // skip if already downloaded
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) { console.warn(`  SKIP ${res.status}: ${url}`); return false; }
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(destPath, buf);
    return true;
  } catch (e) {
    console.warn(`  ERROR: ${url} → ${e.message}`);
    return false;
  }
}

let total = 0, failed = 0;

for (const cat of registry.categories) {
  const catDir = join(ICONS_DIR, cat.id);
  mkdirSync(catDir, { recursive: true });

  for (const icon of cat.icons) {
    const sizes = ['svg', 'png32', 'png64', 'png128'];

    for (const sizeKey of sizes) {
      const srcUrl = icon[sizeKey];
      if (!srcUrl) continue;

      // Derive local filename
      const ext = sizeKey === 'svg' ? 'svg' : 'png';
      const suffix = sizeKey === 'svg' ? '' : `_${sizeKey.replace('png', '')}`;
      const filename = `${icon.slug}${suffix}.${ext}`;
      const destPath = join(catDir, filename);

      process.stdout.write(`Downloading ${cat.id}/${filename}... `);
      const ok = await download(srcUrl, destPath);
      total++;
      if (ok) {
        console.log('✓');
        // Rewrite URL in registry to jsDelivr
        icon[sizeKey] = `${JSDELIVR_BASE}/icons/${cat.id}/${filename}`;
      } else {
        failed++;
        console.log('✗ (keeping original URL)');
      }
    }
  }
}

// Update version and date
registry.version = '1.2.0';
registry.updatedAt = new Date().toISOString().slice(0, 10);

writeFileSync(join(__dirname, 'icons.json'), JSON.stringify(registry, null, 2));

console.log(`\nDone. ${total - failed}/${total} downloaded. icons.json updated.`);
console.log('Next: git add icons/ icons.json && git commit -m "Self-host all icons" && git push');
