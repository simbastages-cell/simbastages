#!/usr/bin/env node
// Renders the social sharing cards (1200×630, one per language) and the
// site icons from the real production photo and the site fonts.
// Needs Playwright with Chromium (not a project dependency):
//   npm run og
// Output: src/assets/og/og-{et,fi,en}.jpg and src/assets/icons/*.png
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright is not installed. Install it (npm i -g playwright && npx playwright install chromium) and run again.');
  process.exit(1);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (p) => JSON.parse(await readFile(join(ROOT, p), 'utf8'));
const site = await readJson('content/site.json');
const manifest = await readJson('src/assets/img/manifest.json');
const fileUrl = (p) => pathToFileURL(join(ROOT, p)).href;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const heroW = manifest.hero.widths.at(-1);
const fontCss = `
@font-face{font-family:S;font-weight:200 900;src:url(${fileUrl('src/assets/fonts/source-serif-4-latin-wght-normal.woff2')})}
@font-face{font-family:S;font-style:italic;font-weight:200 900;src:url(${fileUrl('src/assets/fonts/source-serif-4-latin-wght-italic.woff2')})}
@font-face{font-family:N;font-weight:200 900;src:url(${fileUrl('src/assets/fonts/source-sans-3-latin-wght-normal.woff2')})}`;

const card = (lang, loc) => {
  const [a, b, c] = site.productions[lang].logo;
  const words = `${a}${'\u0000'}${c}`; // keep red letter position while allowing line breaks
  const [pre, post] = words.split('\u0000');
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${fontCss}
  *{margin:0;box-sizing:border-box}
  body{width:1200px;height:630px;display:grid;grid-template-columns:500px 700px;background:#0c9fa2;color:#06100f;font-family:N}
  .l{padding:46px 44px 40px 48px;display:flex;flex-direction:column}
  .g{font:600 21px/1.2 N;letter-spacing:.14em;text-transform:uppercase}
  h1{font:500 ${lang === 'fi' ? 92 : 104}px/.94 S;letter-spacing:-.01em;margin-top:18px}
  h1 b{font-weight:500;color:#e70023}
  .by{margin-top:18px;font:400 22px/1.3 N}
  .info{margin-top:auto;background:#f8efde;color:#153e3a;padding:18px 22px}
  .d{font:700 30px/1.15 N}
  .v{font:600 21px/1.3 N;margin-top:4px}
  .langs{font:600 17px/1.3 N;letter-spacing:.1em;text-transform:uppercase;margin-top:8px;color:#3d5e5a}
  .p{position:relative;overflow:hidden;background:#2a2622}
  .p img{width:100%;height:100%;object-fit:cover;object-position:50% 24%}
  .p:after{content:"";position:absolute;inset:16px;border:1px solid rgba(248,239,222,.35)}
  </style></head><body>
  <div class="l">
    <p class="g">${esc(loc.hero.genre)}</p>
    <h1>${esc(pre)}<b>${esc(b)}</b>${esc(post)}</h1>
    <p class="by">${esc(site.people.author)} · ${esc(site.people.director)}</p>
    <div class="info">
      <p class="d">${esc(loc.hero.dates)}</p>
      <p class="v">${esc(loc.hero.venue)}</p>
      <p class="langs">Eesti · Suomi · English</p>
    </div>
  </div>
  <div class="p"><img src="${fileUrl(`src/assets/img/hero-${heroW}.jpg`)}" alt=""></div>
  </body></html>`;
};

const icon = (size) => `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
  *{margin:0}html,body{width:${size}px;height:${size}px}
  body{display:grid;place-items:center;background:#f8efde;box-shadow:inset 0 0 0 ${Math.max(1, Math.round(size / 16))}px #0c9fa2}
  span{font:600 ${Math.round(size * 0.82)}px/1 S;color:#e70023;transform:translateY(${Math.round(size * 0.04)}px)}
  </style></head><body><span>A</span></body></html>`;

await mkdir(join(ROOT, 'src/assets/og'), { recursive: true });
await mkdir(join(ROOT, 'src/assets/icons'), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const lang of site.languages) {
  const loc = await readJson(`content/locales/${lang}.json`);
  const tmp = join(ROOT, 'src/assets/og', `.card-${lang}.html`);
  await writeFile(tmp, card(lang, loc));
  await page.goto(pathToFileURL(tmp).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(ROOT, `src/assets/og/og-${lang}.jpg`), type: 'jpeg', quality: 86 });
  await (await import('node:fs/promises')).rm(tmp);
  console.log(`og-${lang}.jpg`);
}
for (const [name, size] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  await page.setViewportSize({ width: size, height: size });
  const tmp = join(ROOT, 'src/assets/icons', '.icon.html');
  await writeFile(tmp, icon(size));
  await page.goto(pathToFileURL(tmp).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(ROOT, 'src/assets/icons', name) });
  await (await import('node:fs/promises')).rm(tmp);
  console.log(name);
}
await browser.close();
