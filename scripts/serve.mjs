#!/usr/bin/env node
// Minimal static server for previewing dist/ locally. No dependencies.
//   npm run serve   ->  http://localhost:8080/
// It serves dist/ under the same base path as the configured site URL,
// so links behave as they will when deployed.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const site = JSON.parse(await readFile(join(ROOT, 'content/site.json'), 'utf8'));
const siteUrl = (process.env.SITE_URL || site.siteUrl).replace(/\/+$/, '');
const base = new URL(siteUrl + '/').pathname.replace(/\/+$/, '') + '/';
const port = Number(process.env.PORT || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/' && base !== '/') { res.writeHead(302, { Location: base }); return res.end(); }
  if (!path.startsWith(base)) { res.writeHead(404); return res.end('Not under ' + base); }
  path = normalize(path.slice(base.length - 1));
  let file = join(DIST, path);
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await readFile(join(DIST, '404.html')).catch(() => 'Not found'));
  }
}).listen(port, () => console.log(`Serving dist/ at http://localhost:${port}${base}`));
