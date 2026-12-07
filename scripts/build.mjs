#!/usr/bin/env node
// Builds the static site into dist/ from content/ and src/. No dependencies.
//   node scripts/build.mjs            (or: npm run build)
//   SITE_URL=https://example.org node scripts/build.mjs
//   node scripts/build.mjs --preview   → dist-preview/: flat files (index.html, et.html, fi.html,
//                                        en.html) with relative links, for a private preview link
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage } from './template.mjs';
import { esc } from './lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PREVIEW = process.argv.includes('--preview');
const OUT = join(ROOT, PREVIEW ? 'dist-preview' : 'dist');
const readJson = async (p) => JSON.parse(await readFile(join(ROOT, p), 'utf8'));

const site = await readJson('content/site.json');
const { performances } = await readJson('content/events.json');
const locales = {};
for (const l of site.languages) locales[l] = await readJson(`content/locales/${l}.json`);
const manifest = await readJson('src/assets/img/manifest.json');

// ---------- settings ----------
const siteUrl = (process.env.SITE_URL || site.siteUrl).replace(/\/+$/, '');
const base = PREVIEW ? './' : (new URL(siteUrl + '/').pathname).replace(/\/+$/, '') + '/';
// Fonts: self-hosted on the real site; the preview loads the identical files from jsDelivr.
const fontUrl = PREVIEW
  ? (f) => `https://cdn.jsdelivr.net/npm/@fontsource-variable/${f.startsWith('source-serif-4') ? 'source-serif-4' : 'source-sans-3'}@5.3.2/files/${f}`
  : (f) => `${base}assets/fonts/${f}`;
const langHref = PREVIEW ? (l) => `${l}.html` : (l) => `${base}${l}/`;
const year = new Date().getFullYear();

// ---------- validation ----------
const problems = [];
const warnings = [];
const events = [...performances].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const ids = new Set();
for (const ev of events) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) problems.push(`${ev.id}: date must be YYYY-MM-DD`);
  if (!/^\d{2}:\d{2}$/.test(ev.time)) problems.push(`${ev.id}: time must be HH:MM`);
  if (!site.languages.includes(ev.lang)) problems.push(`${ev.id}: unknown lang "${ev.lang}"`);
  if (!['scheduled', 'soldout', 'cancelled'].includes(ev.status || 'scheduled')) problems.push(`${ev.id}: unknown status "${ev.status}"`);
  if (ev.ticketUrl && !/^https:\/\/(www\.)?lippu\.fi\//.test(ev.ticketUrl)) warnings.push(`${ev.id}: ticketUrl is not a lippu.fi address`);
  if (ids.has(ev.id)) problems.push(`duplicate id ${ev.id}`);
  ids.add(ev.id);
}
const required = ['meta', 'ui', 'dates', 'hero', 'tickets', 'about', 'background', 'team', 'info', 'footer'];
for (const [l, loc] of Object.entries(locales)) {
  for (const k of required) if (!loc[k]) problems.push(`locales/${l}.json: missing "${k}"`);
}
for (const n of ['hero', 'gaze-1', 'gaze-2', 'gaze-3']) {
  if (!manifest[n]) problems.push(`image manifest is missing "${n}" (run npm run images)`);
}
for (const l of site.languages) {
  if (!existsSync(join(ROOT, `src/assets/og/og-${l}.jpg`))) warnings.push(`src/assets/og/og-${l}.jpg missing (run npm run og)`);
}
if (/example\.(org|com)/.test(siteUrl)) warnings.push(`siteUrl is still a placeholder: ${siteUrl}`);
if (problems.length) {
  console.error('Build stopped:\n  ' + problems.join('\n  '));
  process.exit(1);
}

// ---------- assets ----------
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const dir of PREVIEW ? ['img', 'icons'] : ['fonts', 'img', 'og', 'icons']) {
  if (existsSync(join(ROOT, 'src/assets', dir))) {
    await cp(join(ROOT, 'src/assets', dir), join(OUT, 'assets', dir), { recursive: true });
  }
}
await rm(join(OUT, 'assets/img/manifest.json'), { force: true });

const js = await readFile(join(ROOT, 'src/main.js'), 'utf8');
const jsHash = createHash('sha256').update(js).digest('hex').slice(0, 10);
await writeFile(join(OUT, 'assets/main.js'), js);
const jsUrl = `${base}assets/main.js?v=${jsHash}`;

const css = (await readFile(join(ROOT, 'src/styles.css'), 'utf8'))
  .replace(/\{\{BASE\}\}assets\/fonts\/([\w.-]+)/g, (m, f) => fontUrl(f))
  .replaceAll('{{BASE}}', base)
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,>])\s*/g, '$1')
  .replace(/;}/g, '}')
  .trim();

// ---------- pages ----------
const ctx = { site, events, locales, base, siteUrl, manifest, css, jsUrl, year, fontUrl, langHref, noindex: PREVIEW };
if (PREVIEW) {
  for (const lang of site.languages) {
    await writeFile(join(OUT, `${lang}.html`), renderPage({ ...ctx, lang, loc: locales[lang] }));
  }
  await writeFile(join(OUT, 'index.html'), renderPage({ ...ctx, lang: site.defaultLang, loc: locales[site.defaultLang] }));
  console.log(`Built preview into dist-preview/ (${site.languages.map((l) => l + '.html').join(', ')}, index.html)`);
  process.exit(0);
}
for (const lang of site.languages) {
  const html = renderPage({ ...ctx, lang, loc: locales[lang] });
  await mkdir(join(OUT, lang), { recursive: true });
  await writeFile(join(OUT, lang, 'index.html'), html);
}
// The root address opens the default language; its canonical URL points to /fi/.
await writeFile(
  join(OUT, 'index.html'),
  renderPage({ ...ctx, lang: site.defaultLang, loc: locales[site.defaultLang] })
);

// ---------- 404 ----------
const nf = site.languages
  .map((l) => `<p lang="${l}"><strong>${esc(locales[l].notFound.title)}.</strong> <a href="${base}${l}/">${esc(locales[l].notFound.back)}: ${esc(site.productions[l].title)}</a></p>`)
  .join('\n  ');
await writeFile(
  join(OUT, '404.html'),
  `<!doctype html>
<html lang="${site.defaultLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>404 · ${esc(site.productions.et.title)} · ${esc(site.productions.fi.title)} · ${esc(site.productions.en.title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:1rem;padding:2rem;background:#f8efde;color:#153e3a;font:1.125rem/1.5 Georgia,serif}a{color:#153e3a}a:focus-visible{outline:3px solid #153e3a;outline-offset:3px}</style>
</head>
<body>
  ${nf}
</body>
</html>
`
);

// ---------- sitemap, robots ----------
const alt = site.languages
  .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${siteUrl}/${l}/"/>`)
  .join('\n');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${site.languages
  .map(
    (l) => `  <url>
    <loc>${siteUrl}/${l}/</loc>
${alt}
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/${site.xDefaultLang}/"/>
  </url>`
  )
  .join('\n')}
</urlset>
`;
await writeFile(join(OUT, 'sitemap.xml'), sitemap);
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile(join(OUT, '.nojekyll'), '');

// ---------- .htaccess (Hostinger and other Apache/LiteSpeed hosts) ----------
// Forces HTTPS and one canonical host name, sets the 404 page, compression and caching.
// Not written for *.github.io addresses, where it has no effect.
const host = new URL(siteUrl).host;
if (!host.endsWith('github.io')) {
  const hostRe = host.replace(/\./g, '\\.');
  await writeFile(
    join(OUT, '.htaccess'),
    `# Generated by scripts/build.mjs for ${siteUrl}
# Install the free SSL certificate in Hostinger hPanel before uploading this file.
DirectoryIndex index.html
ErrorDocument 404 ${base}404.html
Options -Indexes

<IfModule mod_rewrite.c>
  RewriteEngine On
  # https and ${host} only (redirects http:// and the address without www)
  RewriteCond %{HTTPS} off [OR]
  RewriteCond %{HTTP_HOST} !^${hostRe}$ [NC]
  RewriteRule ^(.*)$ https://${host}%{REQUEST_URI} [L,R=301]
</IfModule>

AddType font/woff2 .woff2
AddType image/webp .webp

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json application/xml image/svg+xml text/plain
</IfModule>

<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresDefault "access plus 1 hour"
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType text/javascript "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
  ExpiresByType font/woff2 "access plus 1 year"
  ExpiresByType image/webp "access plus 7 days"
  ExpiresByType image/jpeg "access plus 7 days"
  ExpiresByType image/png "access plus 7 days"
</IfModule>

<IfModule mod_headers.c>
  Header set X-Content-Type-Options "nosniff"
  Header set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
`
  );
}

// ---------- report ----------
const shared = events.filter((e) => !e.ticketUrl).length;
console.log(`Built ${site.languages.length} languages + root into dist/  (site: ${siteUrl}, base: ${base})`);
console.log(`${events.length} performances; ${shared} use the shared Lippu.fi page.`);
if (warnings.length) console.warn('Warnings:\n  ' + warnings.join('\n  '));
