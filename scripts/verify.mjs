import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(root, 'site');
const manifest = path.join(siteDir, 'capture-manifest.tsv');

const rows = readFileSync(manifest, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [asset, code, size, type] = line.split('\t');
    return { asset, code: Number(code), size: Number(size), type };
  })
  .filter((row) => row.code === 200 && row.size > 0 && !/text\/html/i.test(row.type))
  .filter((row) => !row.asset.endsWith('-8192.webp'));

const missing = [];
let checkedBytes = 0;
for (const row of rows) {
  const target = path.join(siteDir, row.asset.replace(/^\/+/, ''));
  if (!existsSync(target) || !statSync(target).isFile()) {
    missing.push(row.asset);
    continue;
  }
  checkedBytes += statSync(target).size;
}

console.log(`Checked ${rows.length} captured assets (${(checkedBytes / 1048576).toFixed(1)} MiB).`);
if (missing.length) {
  console.error(`Missing ${missing.length} assets:`);
  for (const asset of missing.slice(0, 30)) console.error(`  ${asset}`);
  process.exit(1);
}
console.log('All non-optional assets are present.');
console.log('Optional 8192px panoramas can be added with: npm run fetch:hires');
