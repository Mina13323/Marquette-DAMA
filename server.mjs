import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.join(root, 'site');
const apiRoot = path.join(siteDir, 'api', 'v1');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function safeJoin(base, relative) {
  const clean = String(relative || '').replace(/^\/+/, '');
  const resolved = path.resolve(base, clean);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function sendError(res, status, message, code = 'HTTP_ERROR') {
  sendJson(res, status, { error: { code, message } });
}

function sendFile(req, res, filePath, status = 200) {
  const stat = statSync(filePath);
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    'Access-Control-Allow-Origin': '*',
  };

  const range = req.headers.range;
  let start = 0;
  let end = stat.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const requestedStart = match[1] ? Number(match[1]) : 0;
      const requestedEnd = match[2] ? Number(match[2]) : stat.size - 1;
      if (requestedStart > requestedEnd || requestedEnd >= stat.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      start = requestedStart;
      end = Math.min(requestedEnd, stat.size - 1);
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
    }
  }

  headers['Content-Length'] = end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath, { start, end }).pipe(res);
}

function loadAllUnits() {
  const buildingsDir = path.join(apiRoot, 'projects', 'rawasin', 'buildings');
  const units = [];
  if (!existsSync(buildingsDir)) return units;
  for (const entry of readdirSync(buildingsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(buildingsDir, entry.name, 'units.json');
    if (!existsSync(file)) continue;
    try {
      const payload = JSON.parse(readFileSync(file, 'utf8'));
      const rows = Array.isArray(payload) ? payload : payload?.data;
      if (Array.isArray(rows)) units.push(...rows);
    } catch {
      // Ignore malformed snapshots; the individual endpoint still serves the file verbatim.
    }
  }
  return units;
}

const allUnits = loadAllUnits();

function handleApi(req, res, url) {
  const pathname = url.pathname;
  const rel = pathname.slice('/api/v1'.length).replace(/^\/+/, '');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With',
    });
    res.end();
    return;
  }

  if (rel === 'enquiries' && req.method === 'POST') {
    req.resume();
    sendJson(res, 201, {
      data: {
        ok: true,
        id: `local-${Date.now()}`,
        message: 'Enquiry accepted by the local demo API. No message was sent to DAMA.',
      },
    });
    return;
  }

  if (rel === 'projects/rawasin/units/search') {
    const needle = (url.searchParams.get('code') || '').trim().toUpperCase();
    const results = needle
      ? allUnits.filter((unit) => String(unit.code || '').toUpperCase().includes(needle))
      : [];
    sendJson(res, 200, { data: results, meta: { total: results.length } });
    return;
  }

  if (rel.startsWith('admin/') || rel.startsWith('auth/')) {
    sendError(res, 401, 'The original admin backend is not part of this public snapshot.', 'UNAUTHORIZED');
    return;
  }

  const filePath = safeJoin(apiRoot, `${rel}.json`);
  if (filePath && existsSync(filePath) && statSync(filePath).isFile()) {
    sendFile(req, res, filePath);
    return;
  }

  sendError(res, 404, `No captured API response for ${pathname}`, 'NOT_FOUND');
}

function handleStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendError(res, 400, 'Malformed URL');
    return;
  }

  const relative = pathname.replace(/^\/+/, '');
  let filePath = safeJoin(siteDir, relative);
  if (!filePath) {
    sendError(res, 403, 'Forbidden');
    return;
  }

  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (existsSync(filePath) && statSync(filePath).isFile()) {
    sendFile(req, res, filePath);
    return;
  }

  // Missing media/font/bundle files should be real 404s, not an HTML fallback.
  const looksLikeAsset = /^\/(?:assets|media|fonts|images|videos|models|data)\//.test(pathname)
    || path.extname(pathname) !== '';
  if (looksLikeAsset) {
    sendError(res, 404, `Not found: ${pathname}`, 'NOT_FOUND');
    return;
  }

  const fallback = path.join(siteDir, 'index.html');
  if (existsSync(fallback)) {
    sendFile(req, res, fallback);
    return;
  }

  sendError(res, 404, 'Not found');
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/v1')) {
    handleApi(req, res, url);
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    handleStatic(req, res, url);
  } else {
    sendError(res, 405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
  }
});

server.listen(port, host, () => {
  console.log(`Rawasin master plan clone running at http://${host}:${port}`);
  console.log(`Serving ${siteDir}`);
  console.log(`Captured units: ${allUnits.length}`);
});
