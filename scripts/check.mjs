#!/usr/bin/env node
// End-to-end checks of the built site (dist/) in a real browser.
//   npm run check
// Needs Playwright + Chromium (not a project dependency) and axe-core (devDependency).
// Covers the scenarios from the production brief plus accessibility, SEO and
// privacy checks. Exits with code 1 if anything fails.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright is not installed: npm i -g playwright && npx playwright install chromium');
  process.exit(1);
}
const axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(await readFile(join(ROOT, 'content/site.json'), 'utf8'));
const { performances } = JSON.parse(await readFile(join(ROOT, 'content/events.json'), 'utf8'));
const siteUrl = (process.env.SITE_URL || site.siteUrl).replace(/\/+$/, '');
const base = new URL(siteUrl + '/').pathname.replace(/\/+$/, '') + '/';
const PORT = 8000 + Math.floor(Math.random() * 900);
const ORIGIN = `http://localhost:${PORT}`;
const url = (p = '') => `${ORIGIN}${base}${p}`;
const TICKETS = site.tickets.sharedUrl;

const server = spawn(process.execPath, [join(ROOT, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

let failed = 0;
let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}\n      ${String(e.message || e).split('\n').join('\n      ')}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

const browser = await chromium.launch();
const iphone = devices['iPhone 13'];
const newPage = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.external = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:')) page.external.push(r.url()); });
  // never actually contact Lippu.fi from tests: answer with a stub page
  await page.route(/lippu\.fi/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Lippu.fi stub</title>' }));
  return page;
};

/** Finds the visible performance card for a date and returns what a visitor sees. */
async function card(page, date) {
  const li = page.locator(`.perf:has(time[datetime^="${date}"])`);
  await li.waitFor({ state: 'visible', timeout: 3000 });
  const group = li.locator('xpath=ancestor::section[contains(@class,"perf-group")]');
  return {
    li,
    text: (await li.innerText()).replace(/\s+/g, ' '),
    title: (await group.locator('.perf-group__title .vh').innerText()).trim(),
    groupLang: await group.getAttribute('data-lang'),
    href: await li.locator('a.perf__buy').getAttribute('href'),
  };
}
async function visibleGroups(page) {
  return page.$$eval('.perf-group', (gs) => gs.filter((g) => g.offsetParent !== null).map((g) => g.dataset.lang));
}

console.log(`\nChecking ${url()} (${performances.length} performances)\n`);

console.log('Brief scenarios');
await test('Estonian visitor finds 30 January (phone, filter "Eesti")', async () => {
  const page = await newPage({ ...iphone });
  await page.goto(url('et/'));
  await page.click('label[for="filter-et"]');
  const g = await visibleGroups(page);
  assert(g.join() === 'et', `visible groups: ${g}`);
  const c = await card(page, '2027-01-30');
  assert(c.title === 'Aabitsa kukk', `title ${c.title}`);
  for (const s of ['laupäev', '30. jaanuar 2027', 'kell 18.00', 'eesti keeles', 'Esietendus Soomes']) assert(c.text.includes(s), `card lacks "${s}": ${c.text}`);
  assert(c.href === TICKETS, `href ${c.href}`);
  assert(new URL(page.url()).searchParams.get('filter') === 'et', 'URL should remember ?filter=et');
});

await test('Finnish visitor finds 4 February (phone, hero shortcut "Suomi")', async () => {
  const page = await newPage({ ...iphone });
  await page.goto(url('fi/'));
  await page.click('.hero-langs a[data-filter="fi"]');
  await page.waitForTimeout(700);
  const g = await visibleGroups(page);
  assert(g.join() === 'fi', `visible groups: ${g}`);
  const c = await card(page, '2027-02-04');
  assert(c.title === 'Maunon oma aapinen', `title ${c.title}`);
  for (const s of ['torstai', '4. helmikuuta 2027', 'klo 19.00', 'suomeksi']) assert(c.text.includes(s), `card lacks "${s}": ${c.text}`);
  const inView = await c.li.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  assert(inView, '4 Feb card should be on screen after the shortcut');
  assert(await page.evaluate(() => document.activeElement.id) === 'perf-fi', 'focus should move to the Finnish group');
});

await test('English visitor finds 7 February 15:00 (link with ?filter=en)', async () => {
  const page = await newPage({ ...iphone });
  await page.goto(url('en/?filter=en#tickets'));
  const g = await visibleGroups(page);
  assert(g.join() === 'en', `visible groups: ${g}`);
  const c = await card(page, '2027-02-07T15:00');
  assert(c.title === 'ABC Book', `title ${c.title}`);
  for (const s of ['Sunday', '7 February 2027', '15:00', 'in English']) assert(c.text.includes(s), `card lacks "${s}": ${c.text}`);
  const label = await c.li.locator('a.perf__buy').evaluate((a) => a.textContent.replace(/\s+/g, ' ').trim());
  assert(/Buy tickets: ABC Book, Sunday 7 February 2027, 15:00/.test(label), `accessible label: ${label}`);
});

await test('Every date shows the right title and language on all three pages', async () => {
  const page = await newPage();
  const titles = Object.fromEntries(site.languages.map((l) => [l, site.productions[l].title]));
  for (const pageLang of site.languages) {
    const loc = JSON.parse(await readFile(join(ROOT, `content/locales/${pageLang}.json`), 'utf8'));
    await page.goto(url(`${pageLang}/`));
    for (const ev of performances) {
      const c = await card(page, `${ev.date}T${ev.time}`);
      assert(c.groupLang === ev.lang, `${pageLang}: ${ev.id} is listed under ${c.groupLang}`);
      assert(c.title === titles[ev.lang], `${pageLang}: ${ev.id} title ${c.title}`);
      assert(c.text.includes(loc.inLang[ev.lang]), `${pageLang}: ${ev.id} lacks language "${loc.inLang[ev.lang]}"`);
    }
  }
});

await test('Ticket buttons open the official Lippu.fi page', async () => {
  const page = await newPage({ ...iphone });
  for (const l of site.languages) {
    await page.goto(url(`${l}/`));
    const hrefs = await page.$$eval('a.perf__buy', (as) => as.map((a) => a.href));
    assert(hrefs.length === performances.length, `${l}: ${hrefs.length} ticket buttons`);
    for (const ev of performances) {
      const want = ev.ticketUrl || TICKETS;
      assert(hrefs.includes(want), `${l}: no button for ${want}`);
    }
    assert(hrefs.every((h) => h.startsWith('https://www.lippu.fi/')), `${l}: non-Lippu ticket link`);
  }
  await page.goto(url('fi/'));
  await Promise.all([page.waitForURL(/lippu\.fi/), page.locator('a.perf__buy').first().click()]);
  assert(page.url() === performances[0].ticketUrl || page.url() === TICKETS, `navigated to ${page.url()}`);
});

await test('Works on a narrow 320 px phone (no sideways scrolling, tap targets ≥ 24 px)', async () => {
  const page = await newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  for (const l of site.languages) {
    await page.goto(url(`${l}/`));
    await page.evaluate(() => document.fonts.ready);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(over <= 0, `${l}: page is ${over}px wider than the screen`);
    const small = await page.$$eval('a, button, summary, label[for]', (els) =>
      els.filter((e) => e.offsetParent !== null && !e.closest('p, dd, li.credits__item') || e.matches('.btn, .lang-switch a, label[for], summary'))
        .filter((e) => e.offsetParent !== null)
        .map((e) => ({ t: e.textContent.trim().slice(0, 30), r: e.getBoundingClientRect() }))
        .filter((x) => x.r.width < 24 || x.r.height < 24)
        .map((x) => `${x.t} ${Math.round(x.r.width)}×${Math.round(x.r.height)}`));
    assert(!small.length, `${l}: small targets: ${small.join('; ')}`);
    const cta = await page.locator('.ticket-card .btn--ticket').boundingBox();
    assert(cta && cta.y < 640 * 2.2, `${l}: hero ticket button starts at ${cta && cta.y}px`);
  }
});

await test('Hero text never sits on the photograph (legibility)', async () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }, { width: 1024, height: 700 }]) {
    const page = await newPage({ viewport: vp });
    for (const l of site.languages) {
      await page.goto(url(`${l}/`));
      const overlap = await page.evaluate(() => {
        const ph = document.querySelector('.hero__photo').getBoundingClientRect();
        return [...document.querySelectorAll('.hero__band *, .hero__info *')].filter((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return false;
          return r.left < ph.right - 1 && r.right > ph.left + 1 && r.top < ph.bottom - 1 && r.bottom > ph.top + 1;
        }).map((el) => el.className || el.tagName);
      });
      assert(!overlap.length, `${l} @${vp.width}: overlaps photo: ${overlap.join(', ')}`);
    }
  }
});

await test('Social previews: Open Graph tags and 1200×630 images per language', async () => {
  const page = await newPage();
  for (const l of site.languages) {
    await page.goto(url(`${l}/`));
    const og = await page.$$eval('meta[property^="og:"], meta[name^="twitter:"]', (ms) =>
      Object.fromEntries(ms.map((m) => [m.getAttribute('property') || m.getAttribute('name'), m.content])));
    for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'og:locale', 'twitter:card']) assert(og[k], `${l}: missing ${k}`);
    assert(og['og:image'] === `${siteUrl}/assets/og/og-${l}.jpg`, `${l}: og:image ${og['og:image']}`);
    assert(og['og:url'] === `${siteUrl}/${l}/`, `${l}: og:url ${og['og:url']}`);
    const img = await page.request.get(url(`assets/og/og-${l}.jpg`));
    assert(img.ok(), `${l}: og image not served`);
    const buf = await img.body();
    // JPEG SOF0/SOF2 marker holds the size
    let i = 2, w = 0, h = 0;
    while (i < buf.length) { const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2); if (m === 0xc0 || m === 0xc2) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + len; }
    assert(w === 1200 && h === 630, `${l}: og image is ${w}×${h}`);
  }
});

await test('Names and translation credits are accurate on every page', async () => {
  const page = await newPage();
  const P = site.people;
  for (const l of site.languages) {
    const loc = JSON.parse(await readFile(join(ROOT, `content/locales/${l}.json`), 'utf8'));
    await page.goto(url(`${l}/`));
    const pairs = await page.$$eval('#team .credits:not(.credits--org) .credits__item', (items) =>
      items.map((i) => [i.querySelector('dt').textContent.trim(), i.querySelector('dd').textContent.trim()]));
    const want = [
      [loc.team.roles.author, P.author], [loc.team.roles.director, P.director],
      [loc.team.roles.translatorFi, P.translatorFi], [loc.team.roles.translatorEn, P.translatorEn],
      [loc.team.roles.setDesigner, P.setDesigner], [loc.team.roles.photographer, P.photographer],
      [loc.team.roles.producer, P.producer],
    ];
    assert(JSON.stringify(pairs) === JSON.stringify(want), `${l}: ${JSON.stringify(pairs)}`);
  }
  assert(P.translatorEn === 'Mario Pulver' && P.translatorFi === 'Simba Siim Maaten', 'translator names changed');
});

console.log('\nLanguage, SEO and behaviour');
await test('Switching language keeps the place on the page', async () => {
  const page = await newPage({ ...iphone });
  for (const [id, frac] of [['team', 0.1], ['background', 0.45], ['tickets', 0.6]]) {
    await page.goto(url('fi/'));
    await page.evaluate(([id, frac]) => {
      const el = document.getElementById(id);
      const hh = document.getElementById('site-header').offsetHeight;
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + el.offsetHeight * frac - hh, behavior: 'instant' });
    }, [id, frac]);
    await page.waitForTimeout(150);
    // element.click(): Playwright's own click would first scroll the sticky header link "into view"
    await Promise.all([page.waitForURL(/\/et\//), page.evaluate(() => document.querySelector('.lang-switch a[hreflang="et"]').click())]);
    await page.waitForTimeout(400);
    const where = await page.evaluate((id) => {
      const el = document.getElementById(id);
      const hh = document.getElementById('site-header').offsetHeight;
      const r = el.getBoundingClientRect();
      return { hash: location.hash, p: (hh - r.top) / r.height };
    }, id);
    assert(where.hash === '#' + id, `${id}: hash ${where.hash}`);
    assert(Math.abs(where.p - frac) < 0.12, `${id}: position ${where.p.toFixed(2)} in section, expected ~${frac}`);
  }
});

await test('Language filter choice carries over when switching language', async () => {
  const page = await newPage();
  await page.goto(url('fi/'));
  await page.click('label[for="filter-en"]');
  await Promise.all([page.waitForURL(/\/et\//), page.click('.lang-switch a[hreflang="et"]')]);
  assert((await visibleGroups(page)).join() === 'en', 'English filter not kept');
});

await test('hreflang, canonical and language attributes', async () => {
  const page = await newPage();
  for (const l of [...site.languages, '']) {
    await page.goto(url(l ? `${l}/` : ''));
    const lang = l || site.defaultLang;
    const html = await page.getAttribute('html', 'lang');
    assert(html === lang, `${l || 'root'}: html lang ${html}`);
    const alts = await page.$$eval('link[rel="alternate"][hreflang]', (ls) => ls.map((x) => `${x.hreflang}=${x.href}`).sort());
    const want = [...site.languages.map((x) => `${x}=${siteUrl}/${x}/`), `x-default=${siteUrl}/${site.xDefaultLang}/`].sort();
    assert(JSON.stringify(alts) === JSON.stringify(want), `${l || 'root'}: ${alts}`);
    const canon = await page.getAttribute('link[rel="canonical"]', 'href');
    assert(canon === `${siteUrl}/${lang}/`, `${l || 'root'}: canonical ${canon}`);
    assert((await page.title()).length > 10, 'title');
  }
});

await test('Event structured data matches events.json', async () => {
  const page = await newPage();
  for (const l of site.languages) {
    await page.goto(url(`${l}/`));
    const data = JSON.parse(await page.textContent('script[type="application/ld+json"]'));
    const evs = data['@graph'];
    assert(evs.length === performances.length, `${l}: ${evs.length} events`);
    for (const ev of performances) {
      const e = evs.find((x) => x.startDate === `${ev.date}T${ev.time}:00${site.timezoneOffset}`);
      assert(e, `${l}: no event for ${ev.id}`);
      assert(e['@type'] === 'TheaterEvent' && e.inLanguage === ev.lang, `${l}: ${ev.id} type/lang`);
      assert(e.location.address.streetAddress === 'Kaikukatu 4', 'address');
      assert(e.offers.url === (ev.ticketUrl || TICKETS), 'offer url');
      assert(!('price' in e.offers), 'no invented prices');
    }
  }
});

await test('Filtering works without JavaScript', async () => {
  const page = await newPage({ javaScriptEnabled: false });
  await page.goto(url('fi/'));
  await page.click('label[for="filter-et"]');
  const g = await visibleGroups(page);
  assert(g.join() === 'et', `visible groups without JS: ${g}`);
  const href = await page.getAttribute('.hero-langs a[data-filter="en"]', 'href');
  assert(href === '#perf-en', 'hero shortcut falls back to an anchor');
});

await test('Past performances are labelled and lose their ticket button', async () => {
  const page = await newPage();
  await page.addInitScript(() => {
    const fixed = new Date('2027-02-04T12:00:00+02:00').getTime();
    const D = Date;
    Date.now = () => fixed;
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
  });
  await page.goto(url('en/'));
  const states = await page.$$eval('.perf', (ls) => ls.map((li) => `${li.id}:${li.classList.contains('is-past') ? 'past' : 'open'}`));
  assert(states.join() === 'perf-2027-01-30-et:past,perf-2027-02-03-et:past,perf-2027-02-04-fi:open,perf-2027-02-05-fi:open,perf-2027-02-06-en:open,perf-2027-02-07-en:open', states.join());
  assert(await page.locator('#perf-2027-01-30-et .perf__buy').isHidden(), 'past ticket button still visible');
});

await test('Respects reduced motion', async () => {
  const page = await newPage({ reducedMotion: 'reduce' });
  await page.goto(url('fi/'));
  const sb = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
  assert(sb === 'auto', `scroll-behavior ${sb}`);
});

await test('No third-party requests, cookies or console errors', async () => {
  const page = await newPage({ ...iphone });
  for (const l of site.languages) {
    await page.goto(url(`${l}/`), { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
  }
  assert(!page.external.length, `external requests: ${page.external.join(', ')}`);
  const cookies = await page.context().cookies();
  assert(!cookies.length, `cookies: ${cookies.map((c) => c.name)}`);
  assert(!page.errors.length, `errors: ${page.errors.join(' | ')}`);
});

await test('Images: hero loads first, others lazily, all have sizes and alt text', async () => {
  const page = await newPage({ ...iphone });
  await page.goto(url('fi/'));
  const imgs = await page.$$eval('img', (is) => is.map((i) => ({ alt: i.alt, w: i.getAttribute('width'), h: i.getAttribute('height'), loading: i.loading, prio: i.getAttribute('fetchpriority'), cls: i.className })));
  assert(imgs.every((i) => i.alt && i.alt.length > 15), 'every image needs meaningful alt text');
  assert(imgs.every((i) => i.w && i.h), 'every image needs width/height (no layout shift)');
  const hero = imgs.find((i) => i.cls.includes('hero__img'));
  assert(hero.loading === 'eager' && hero.prio === 'high', 'hero image priority');
  assert(imgs.filter((i) => !i.cls.includes('hero__img')).every((i) => i.loading === 'lazy'), 'other images lazy');
});

console.log('\nAccessibility (axe-core, WCAG 2.2 A/AA)');
for (const [label, opts] of [['phone', { ...iphone }], ['desktop', { viewport: { width: 1366, height: 820 } }]]) {
  for (const l of site.languages) {
    await test(`${l.toUpperCase()} ${label}: no axe violations`, async () => {
      const page = await newPage(opts);
      await page.goto(url(`${l}/`));
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
      await page.addScriptTag({ content: axeSource });
      const res = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
      const v = res.violations.map((x) => `${x.id} (${x.impact}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      assert(!v.length, v.join('\n'));
    });
  }
}

await browser.close();
server.kill();
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
