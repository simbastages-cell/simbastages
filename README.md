# Aabitsa kukk · Maunon oma aapinen · ABC Book

Website for the tragicomic monologue by **Simba Siim Maaten**, based on Andrus Kivirähk's play
*Aabitsa kukk*, at Kulttuurikeskus Caisa, Helsinki, 30 January – 7 February 2027.

- Three language routes: `/et/`, `/fi/`, `/en/` (the root address opens the Finnish page)
- Six performances in three languages, with a language filter and one ticket button per performance
- Tickets are sold only on Lippu.fi. The site has no checkout, does no tracking and sets no cookies.
- A static site with no runtime dependencies: one build script turns the content files into plain HTML

## Quick start

Requires Node.js 18.17 or newer.

```bash
npm run build      # builds dist/
```

```bash
npm run dev        # builds, then serves dist/ at http://localhost:8080/simbastages/
```

```bash
npm run check      # browser tests of the brief's scenarios + accessibility (needs Playwright)
```

```bash
node scripts/build.mjs --preview   # dist-preview/: flat copy with relative links, for a private preview link
```

## Where things live

```
content/
  events.json          ← the six performances (the only place dates are kept)
  site.json            ← ticket link, venue, credits, partners, links, site address
  locales/et.json      ← all Estonian text
  locales/fi.json      ← all Finnish text
  locales/en.json      ← all English text
media/originals/       ← source photos (replace with the final files; see the README there)
src/
  styles.css           ← all styling (inlined into each page by the build)
  main.js              ← small progressive enhancement (filter, past dates, language switch)
  assets/              ← fonts, generated images, social cards, icons
scripts/
  build.mjs            ← generates dist/ (pages, sitemap, robots.txt, 404)
  template.mjs         ← the page's HTML
  images.sh            ← makes responsive images from media/originals/
  og.mjs               ← renders social sharing cards and icons
  check.mjs            ← end-to-end tests
docs/CHECKLIST.md      ← accessibility & performance checklist
```

## Editing content

All edits are made in `content/`. Run `npm run build` afterwards. The build stops with a clear
message if a date or field is malformed.

### Performances

`content/events.json`, one line per performance:

```json
{ "id": "2027-02-04-fi", "date": "2027-02-04", "time": "19:00", "lang": "fi",
  "premiere": false, "ticketUrl": null, "status": "scheduled" }
```

| Field | Meaning |
|---|---|
| `date`, `time` | Helsinki time. Weekday names, date formats, the hero's date summary, the structured data and "past performance" labels are all generated from these |
| `lang` | `et`, `fi` or `en`; decides the title shown (*Aabitsa kukk*, *Maunon oma aapinen*, *ABC Book*) |
| `premiere` | `true` shows the premiere label |
| `ticketUrl` | `null` = the shared Lippu.fi page from `site.json`. Paste a performance's own Lippu.fi event URL here only after checking that it is the right date. When every performance has its own URL, the note "choose the same date on Lippu.fi" disappears by itself |
| `status` | `scheduled`, `soldout` or `cancelled`. The last two replace the ticket button with a label; set them only when Lippu.fi or the producer has confirmed it |

Performances that have ended are automatically dimmed in the visitor's browser and lose their ticket button.

### Texts

Each language file has the same structure. Inline markup: `*text*` for italics, `[et:text]`
for words in another language (screen readers then pronounce them correctly).

- `hero.teaser` and `about.lead` are the **approved promotional texts**. They are used exactly as supplied.
- `about.more` and `background.paragraphs` come from the Caisa marketing form.
- Notes at the top of each file (`_notes`) list anything that still needs approval.

### Credits and partners

Names are in `content/site.json` → `people`, so they stay identical in every language.
Role names are translated in each locale file under `team.roles`.

## Replacing photos

See `media/originals/README.md`. In short: put Kevin Buy's original files in `media/originals/`
with the same names, then:

```bash
npm run images
```

```bash
npm run og
```

```bash
npm run build
```

`npm run images` needs ImageMagick with WebP support. `npm run og` (social cards and icons) needs Playwright with Chromium.

## Social sharing (Facebook etc.)

Each language has its own 1200 × 630 card (`src/assets/og/og-et.jpg`, `og-fi.jpg`, `og-en.jpg`),
built from the production photo, the title with its red letter, the dates and the venue.
Open Graph tags use absolute URLs, so **`siteUrl` must be the real public address** (see Deploying).
After going live, paste each page into the Facebook Sharing Debugger and click "Scrape again".

### Links for campaigns

Point an advert straight at the right language and performances:

| Audience | Link |
|---|---|
| Estonian speakers | `…/et/?filter=et#tickets` |
| Finnish speakers | `…/fi/?filter=fi#tickets` |
| English speakers | `…/en/?filter=en#tickets` |

`?filter=` preselects the performance language. The visitor can still choose another.

## Deploying

The site is plain static files in `dist/`, so any static host works. Set the public address first:
either edit `siteUrl` in `content/site.json`, or set the `SITE_URL` environment variable when building.
The base path is derived from it, so `https://example.org/abc/` also works.

**Hostinger web hosting (www.maunonomaaapinen.com):** `siteUrl` is already set to
`https://www.maunonomaaapinen.com`. The build also writes `dist/.htaccess`, which forces HTTPS, redirects
the bare domain to `www`, and sets the 404 page, compression and caching.

1. In hPanel, open the website for the domain → Security → SSL, and install the free SSL certificate. Do this before step 3.
2. Run `npm run build`.
3. In hPanel, open File Manager → `public_html`. Remove Hostinger's default page (`default.php` or `index.php`).
   Upload **the contents** of `dist/`, including the hidden `.htaccess` file, so that `public_html/index.html`,
   `public_html/fi/`, `public_html/assets/` and so on exist. Uploading a zip and using Extract in File Manager is quickest.
4. Open https://www.maunonomaaapinen.com/, /et/, /fi/ and /en/, then run the Facebook Sharing Debugger on each page.

For later updates, repeat steps 2–3. Overwrite the files, and delete anything you removed from the site.

**GitHub Pages (workflow included):** in the repository, go to Settings → Pages → Source and choose
"GitHub Actions". Every push to `main` then builds and publishes the site
(`.github/workflows/pages.yml`). The address comes from `siteUrl` in `content/site.json` (a repository variable
`SITE_URL` overrides it). To serve it at
www.maunonomaaapinen.com with Hostinger as DNS only, add these records in hPanel → Domains → DNS records:
`CNAME www → simbastages-cell.github.io`, and for the bare domain `A @ → 185.199.108.153`, `185.199.109.153`,
`185.199.110.153`, `185.199.111.153` (remove Hostinger's existing `A @` and `CNAME www` records first). Then set the
custom domain `www.maunonomaaapinen.com` in Settings → Pages and tick "Enforce HTTPS".
GitHub Pages on a private repository requires a paid GitHub plan.
Step-by-step instructions in Estonian, also for editing texts in the browser: [docs/JUHEND.md](docs/JUHEND.md).

**Netlify / Cloudflare Pages:** build command `npm run build`, output directory `dist`,
environment variable `SITE_URL=https://your-domain`.

**Any web host (FTP):** run `SITE_URL=https://your-domain npm run build` and upload the
contents of `dist/`.

Language routes are folders (`/fi/index.html`), so no server rewrite rules are needed. `404.html` is
included for hosts that use it.

## Privacy

No analytics, cookies, embedded maps, social widgets or external fonts. The only browser storage
is a short-lived `sessionStorage` entry that keeps your place on the page when you switch
language. If analytics is added later, see the note in `docs/CHECKLIST.md`.

## Licences

Fonts: Source Serif 4 and Source Sans 3, SIL Open Font License (see `src/assets/fonts/`).
Photographs © Kevin Buy. Texts © the production team.
