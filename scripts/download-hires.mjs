import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(root, 'site');
const listFile = path.join(siteDir, 'hires-assets.txt');
const urls = readFileSync(listFile, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean);

console.log(`Optional high-resolution panoramas: ${urls.length}`);
let downloaded = 0;
let skipped = 0;

for (const url of urls) {
  const parsed = new URL(url);
  const target = path.join(siteDir, decodeURIComponent(parsed.pathname).replace(/^\/+/, ''));
  if (existsSync(target)) {
    skipped++;
    continue;
  }
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Marquette-DAMA snapshot)',
      'Accept-Encoding': 'identity',
      Origin: 'https://dama-developments.com',
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, bytes);
  downloaded++;
  console.log(`  saved ${parsed.pathname} (${(bytes.length / 1048576).toFixed(1)} MiB)`);
}

console.log(`Done. Downloaded ${downloaded}; already present ${skipped}.`);
