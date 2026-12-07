// HTML template for one language version of the page.
import { esc, md, plain, fill, fmt, shortDates, isoStart, isoEnd } from './lib.mjs';

const ICON_ARROW =
  '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="20" height="20"><path d="M4 10h11m-4.5-4.5L15 10l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>';
const ICON_DOWN =
  '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="20" height="20"><path d="M10 4v11m-4.5-4.5L10 15l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>';
const ICON_EXT =
  '<svg class="icon icon--ext" aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16"><path d="M7 4h9v9M16 4 5 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>';

/** The production title with the poster's red letter. Screen readers get the plain title. */
function logo(prod, cls = 'logo', tag = 'span', attrs = '') {
  const [a, b, c] = prod.logo;
  return `<${tag} class="${cls}"${attrs}><span aria-hidden="true">${esc(a)}<span class="logo__accent">${esc(b)}</span>${esc(c)}</span><span class="vh">${esc(prod.title)}</span></${tag}>`;
}

function picture({ name, manifest, base, sizes, alt, cls = '', loading = 'lazy', priority = false }) {
  const m = manifest[name];
  const srcset = (ext) => m.widths.map((w) => `${base}assets/img/${name}-${w}.${ext} ${w}w`).join(', ');
  const fallbackW = m.widths.find((w) => w >= 720) ?? m.widths[m.widths.length - 1];
  return `<picture>
        <source type="image/webp" srcset="${srcset('webp')}" sizes="${sizes}">
        <img class="${cls}" src="${base}assets/img/${name}-${fallbackW}.jpg" srcset="${srcset('jpg')}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${esc(alt)}" loading="${loading}" decoding="${priority ? 'sync' : 'async'}"${priority ? ' fetchpriority="high"' : ''}>
      </picture>`;
}

function sectionHead(id, s, extra = '') {
  return `<header class="section-head">
        <span class="primer" aria-hidden="true">${esc(s.letter)}</span>
        <h2 id="${id}-title">${esc(s.heading)}</h2>${extra}
      </header>`;
}

function jsonLd({ site, events, loc, pageUrl, siteUrl, base }) {
  const v = site.venue;
  const graph = events.map((ev) => {
    const prod = site.productions[ev.lang];
    const status = {
      cancelled: 'https://schema.org/EventCancelled',
    }[ev.status] || 'https://schema.org/EventScheduled';
    const offer = { '@type': 'Offer', url: ev.ticketUrl || site.tickets.sharedUrl };
    if (ev.status === 'soldout') offer.availability = 'https://schema.org/SoldOut';
    return {
      '@type': 'TheaterEvent',
      '@id': `${siteUrl}/#${ev.id}`,
      name: ev.premiere ? `${prod.title} – ${loc.tickets.premiere}` : prod.title,
      description: plain(loc.about.lead),
      startDate: isoStart(ev, site.timezoneOffset),
      endDate: isoEnd(ev, site.timezoneOffset, site.durationMinutes),
      duration: `PT${site.durationMinutes}M`,
      eventStatus: status,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      inLanguage: ev.lang,
      url: `${pageUrl}#tickets`,
      image: [`${siteUrl}/assets/og/og-${ev.lang}.jpg`, `${siteUrl}/assets/img/hero-1362.jpg`],
      location: {
        '@type': 'Place',
        name: v.name,
        url: v.website,
        address: {
          '@type': 'PostalAddress',
          streetAddress: v.streetAddress,
          postalCode: v.postalCode,
          addressLocality: v.locality,
          addressCountry: v.country,
        },
      },
      performer: { '@type': 'Person', name: site.people.director },
      director: { '@type': 'Person', name: site.people.director },
      organizer: [
        { '@type': 'Organization', name: 'Turu Teater', url: 'https://www.facebook.com/turuteater' },
        { '@type': 'Organization', name: 'Varsinais-Suomen Viro-keskus ry', url: 'https://www.viro-keskus.fi/' },
      ],
      offers: offer,
      workPerformed: {
        '@type': 'CreativeWork',
        name: 'Aabitsa kukk',
        author: { '@type': 'Person', name: site.people.author },
        ...(ev.lang === 'fi' ? { translator: { '@type': 'Person', name: site.people.translatorFi } } : {}),
        ...(ev.lang === 'en' ? { translator: { '@type': 'Person', name: site.people.translatorEn } } : {}),
      },
    };
  });
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

export function renderPage(ctx) {
  const { site, events, loc, locales, lang, base, siteUrl, manifest, css, jsUrl, year } = ctx;
  const langHref = ctx.langHref || ((l) => `${base}${l}/`);
  const fontUrl = ctx.fontUrl || ((f) => `${base}assets/fonts/${f}`);
  const prod = site.productions[lang];
  const pageUrl = `${siteUrl}/${lang}/`;
  const langs = site.languages;
  const byLang = Object.fromEntries(langs.map((l) => [l, events.filter((e) => e.lang === l)]));
  const usesShared = events.some((e) => !e.ticketUrl);
  const T = loc.tickets;
  const P = site.people;

  // ---------- head ----------
  const alternates = langs
    .map((l) => `<link rel="alternate" hreflang="${l}" href="${siteUrl}/${l}/">`)
    .join('\n  ');
  const ogAlt = langs
    .filter((l) => l !== lang)
    .map((l) => `<meta property="og:locale:alternate" content="${locales[l].locale}">`)
    .join('\n  ');
  const ogImage = `${siteUrl}/assets/og/og-${lang}.jpg`;

  // ---------- header language switch ----------
  const langNav = langs
    .map((l) => {
      const L = locales[l];
      const cur = l === lang;
      return `<li><a href="${langHref(l)}" hreflang="${l}" lang="${l}" data-lang-link${cur ? ' aria-current="true"' : ''}>${L.code}<span class="vh"> – ${esc(L.name)}${cur ? `, ${esc(loc.ui.langCurrent)}` : ''}</span></a></li>`;
    })
    .join('');

  // ---------- hero language shortcuts ----------
  const heroLangs = langs
    .filter((l) => byLang[l].length)
    .map(
      (l) =>
        `<li><a href="#perf-${l}" data-filter="${l}"><span class="hero-langs__name" lang="${l}">${esc(locales[l].name)}</span> <span class="hero-langs__dates">${esc(shortDates(loc, byLang[l]))}</span>${ICON_DOWN}</a></li>`
    )
    .join('\n            ');

  // ---------- performances ----------
  const filterOptions = [
    `<input type="radio" name="perf-filter" id="filter-all" value="all" checked><label for="filter-all">${esc(T.all)}</label>`,
    ...langs.map(
      (l) =>
        `<input type="radio" name="perf-filter" id="filter-${l}" value="${l}"><label for="filter-${l}" lang="${l}">${esc(locales[l].name)}</label>`
    ),
  ].join('\n            ');

  const groups = langs
    .filter((l) => byLang[l].length)
    .map((l) => {
      const p = site.productions[l];
      const items = byLang[l]
        .map((ev) => {
          const f = fmt(loc, ev);
          const url = ev.ticketUrl || site.tickets.sharedUrl;
          const hidden = fill(T.buyHidden, { title: p.title, weekday: f.weekday, date: f.date, time: f.time });
          let action;
          if (ev.status === 'soldout' || ev.status === 'cancelled') {
            action = `<p class="perf__status">${esc(T[ev.status])}</p>`;
          } else {
            action = `<a class="btn btn--ticket perf__buy" href="${esc(url)}">${esc(T.buy)}<span class="vh">: ${esc(hidden)}</span>${ICON_ARROW}</a>`;
          }
          return `<li class="perf" id="perf-${ev.id}" data-end="${isoEnd(ev, site.timezoneOffset, site.durationMinutes)}">
                <p class="perf__weekday">${esc(f.weekday)}</p>
                <p class="perf__date"><time datetime="${isoStart(ev, site.timezoneOffset)}">${esc(f.date)}</time></p>
                <p class="perf__meta">${esc(f.time)} <span aria-hidden="true">·</span> ${esc(loc.inLang[l])}</p>
                ${ev.premiere ? `<p class="perf__badge">${esc(T.premiere)}</p>` : ''}
                <div class="perf__action">${action}</div>
                <p class="perf__past" hidden>${esc(T.past)}</p>
              </li>`;
        })
        .join('\n              ');
      return `<section class="perf-group" id="perf-${l}" data-lang="${l}" aria-labelledby="perf-${l}-title" tabindex="-1">
            <h3 class="perf-group__head" id="perf-${l}-title"><span class="perf-group__lang">${esc(cap(loc.inLang[l]))}</span> ${logo(p, 'logo perf-group__title', 'span', ` lang="${l}"`)}</h3>
            <ul class="perf-list" role="list">
              ${items}
            </ul>
          </section>`;
    })
    .join('\n          ');

  // ---------- about ----------
  const A = loc.about;
  const gazes = [1, 2, 3]
    .map(
      (n, i) =>
        `<li>${picture({ name: `gaze-${n}`, manifest, base, sizes: '(min-width: 60em) 11rem, 31vw', alt: A.gazeAlts[i], cls: 'gazes__img' })}</li>`
    )
    .join('\n          ');

  // ---------- background ----------
  const B = loc.background;
  const letter = B.paragraphs
    .map((p, i) => (i === B.pullIndex ? `<p class="letter__pull">${md(p)}</p>` : `<p>${md(p)}</p>`))
    .join('\n          ');

  // ---------- team ----------
  const R = loc.team.roles;
  const credits = [
    ['author', P.author],
    ['director', P.director],
    ['translatorFi', P.translatorFi],
    ['translatorEn', P.translatorEn],
    ['setDesigner', P.setDesigner],
    ['photographer', P.photographer],
    ['producer', P.producer],
  ]
    .map(([k, name]) => `<div class="credits__item"><dt>${esc(R[k])}</dt><dd>${esc(name)}</dd></div>`)
    .join('\n          ');

  // ---------- info ----------
  const I = loc.info;
  const v = site.venue;

  const links = site.links
    .map((l) => `<li><a href="${esc(l.url)}">${esc(l.label)}</a></li>`)
    .join('\n            ');

  const statusData = {
    all: T.liveAll,
    one: T.liveOne,
    langs: loc.inLang,
    counts: Object.fromEntries(langs.map((l) => [l, byLang[l].length])),
    total: events.length,
  };

  return `<!doctype html>
<html lang="${lang}" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(loc.meta.title)}</title>
  <meta name="description" content="${esc(loc.meta.description)}">
  <link rel="canonical" href="${pageUrl}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${siteUrl}/${site.xDefaultLang}/">
  <meta name="theme-color" content="#0C9FA2">
  <meta name="color-scheme" content="light">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Aabitsa kukk · Maunon oma aapinen · ABC Book">
  <meta property="og:title" content="${esc(loc.meta.ogTitle)}">
  <meta property="og:description" content="${esc(plain(loc.hero.teaser))}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:locale" content="${loc.locale}">
  ${ogAlt}
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:secure_url" content="${ogImage}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="${site.images.og.width}">
  <meta property="og:image:height" content="${site.images.og.height}">
  <meta property="og:image:alt" content="${esc(loc.meta.ogImageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${base}assets/icons/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="icon" href="${base}assets/icons/icon-192.png" sizes="192x192" type="image/png">
  <link rel="apple-touch-icon" href="${base}assets/icons/apple-touch-icon.png">
  <link rel="preload" href="${fontUrl('source-serif-4-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${fontUrl('source-sans-3-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin>${ctx.noindex ? '\n  <meta name="robots" content="noindex">' : ''}
  <style>${css}</style>
  <script type="application/ld+json">${jsonLd({ site, events, loc, pageUrl, siteUrl, base })}</script>
  <script src="${jsUrl}" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">${esc(loc.ui.skip)}</a>

  <header class="site-header" id="site-header">
    <div class="site-header__inner">
      <a class="site-header__mark" href="#top">${logo(prod, 'logo')}</a>
      <nav class="lang-switch" aria-label="${esc(loc.ui.langNav)}">
        <ul role="list">${langNav}</ul>
      </nav>
      <a class="btn btn--ticket btn--small" href="#tickets">${esc(loc.ui.headerTickets)}</a>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="hero" id="top" aria-labelledby="hero-title">
      <div class="hero__band">
        <p class="hero__genre">${esc(loc.hero.genre)}</p>
        ${logo(prod, 'logo hero__title', 'h1', ' id="hero-title"')}
        <p class="hero__based">${md(loc.hero.basedOn)}</p>
      </div>
      <figure class="hero__photo">
        ${picture({ name: 'hero', manifest, base, sizes: '(min-width: 60em) 58vw, 100vw', alt: loc.hero.photoAlt, cls: 'hero__img', loading: 'eager', priority: true })}
        <figcaption class="photo-credit">${esc(loc.hero.photoCredit)}</figcaption>
      </figure>
      <div class="hero__info">
        <p class="hero__teaser">${md(loc.hero.teaser)}</p>
        <div class="ticket-card">
          <p class="ticket-card__dates">${esc(loc.hero.dates)}</p>
          <p class="ticket-card__venue">${esc(loc.hero.venue)}</p>
          <p class="ticket-card__credit"><span>${esc(loc.hero.creditLabel)}</span> ${esc(P.director)}</p>
          <a class="btn btn--ticket btn--large" href="#tickets">${esc(loc.hero.cta)}${ICON_DOWN}</a>
          <div class="hero-langs">
            <p class="hero-langs__intro" id="hero-langs-intro">${esc(loc.hero.languagesIntro)}</p>
            <ul role="list" aria-labelledby="hero-langs-intro">
            ${heroLangs}
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--tickets" id="tickets" aria-labelledby="tickets-title">
      <div class="wrap">
        ${sectionHead('tickets', T, `\n        <p class="section-intro">${esc(T.intro)}</p>`)}
        <fieldset class="filter">
          <legend class="filter__legend">${esc(T.filterLegend)}</legend>
          <div class="filter__options">
            ${filterOptions}
          </div>
        </fieldset>
        <p class="vh" id="filter-status" aria-live="polite" data-msg="${esc(JSON.stringify(statusData))}"></p>
        <div class="perf-groups">
          ${groups}
        </div>
        ${usesShared ? `<p class="tickets-note">${esc(fill(T.sharedNote, { listing: site.tickets.listingTitle }))}</p>` : ''}
        <p class="tickets-note tickets-note--venue">${esc(T.venueNote)}</p>
      </div>
    </section>

    <section class="section section--about" id="about" aria-labelledby="about-title">
      <div class="wrap about">
        <div class="about__text">
          ${sectionHead('about', A)}
          <p class="lead">${md(A.lead)}</p>
          <details class="more">
            <summary><span>${esc(A.moreLabel)}</span></summary>
            <div class="prose">
              ${A.more.map((p) => `<p>${md(p)}</p>`).join('\n              ')}
            </div>
          </details>
        </div>
        <figure class="about__figure">
          <ul class="gazes" role="list">
          ${gazes}
          </ul>
          <figcaption class="question">${md(A.question)}</figcaption>
        </figure>
      </div>
    </section>

    <section class="section section--dark" id="background" aria-labelledby="background-title">
      <div class="wrap wrap--narrow">
        ${sectionHead('background', B, `\n        <p class="section-kicker">${esc(B.kicker)}</p>`)}
        <div class="letter">
          ${letter}
          <p class="letter__sig">${md(B.signature)}</p>
        </div>
      </div>
    </section>

    <section class="section section--team" id="team" aria-labelledby="team-title">
      <div class="wrap">
        ${sectionHead('team', loc.team)}
        <dl class="credits">
          ${credits}
        </dl>
        <dl class="credits credits--org">
          <div class="credits__item"><dt>${esc(loc.team.production)}</dt><dd>${site.production.map(esc).join('<br>')}</dd></div>
          <div class="credits__item"><dt>${esc(loc.team.collaboration)}</dt><dd>${esc(loc.team.collaborationText)}</dd></div>
        </dl>
      </div>
    </section>

    <section class="section section--info" id="info" aria-labelledby="info-title">
      <div class="wrap">
        ${sectionHead('info', I)}
        <dl class="facts">
          <div class="facts__row">
            <dt>${esc(I.venueLabel)}</dt>
            <dd>
              <p><strong>${esc(v.name)}</strong><br>${esc(v.streetAddress)}, ${esc(v.postalCode)} ${esc(v.locality)}</p>
              <p class="facts__links"><a href="${esc(v.mapUrl)}">${esc(I.directions)}${ICON_EXT}</a> <a href="${esc(v.website)}">${esc(I.venueSite)}${ICON_EXT}</a></p>
            </dd>
          </div>
          <div class="facts__row"><dt>${esc(I.durationLabel)}</dt><dd><p>${esc(I.duration)}</p></dd></div>
          <div class="facts__row"><dt>${esc(I.audienceLabel)}</dt><dd><p>${esc(I.audience)}</p></dd></div>
          <div class="facts__row"><dt>${esc(I.languagesLabel)}</dt><dd><p>${esc(I.languages)}</p></dd></div>
          <div class="facts__row">
            <dt>${esc(I.ticketsLabel)}</dt>
            <dd><p>${esc(I.tickets)}</p><p class="facts__links"><a href="${esc(site.tickets.sharedUrl)}">${esc(I.ticketsLink)}${ICON_EXT}</a></p></dd>
          </div>
          <div class="facts__row facts__row--notice">
            <dt>${esc(I.contentLabel)}</dt>
            <dd>${I.content.map((p) => `<p>${md(p)}</p>`).join('')}</dd>
          </div>
          <div class="facts__row">
            <dt>${esc(I.accessLabel)}</dt>
            <dd><p>${esc(I.access)}</p><p class="facts__links"><a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a> <a href="${esc(v.website)}">${esc(v.name)}${ICON_EXT}</a></p></dd>
          </div>
        </dl>
      </div>
    </section>
  </main>

  <footer class="site-footer" id="footer">
    <div class="wrap site-footer__grid">
      <div class="site-footer__id">
        ${logo(prod, 'logo site-footer__logo', 'p')}
        <p>${esc(loc.hero.genre)} · ${esc(loc.hero.venue)} · <span class="nowrap">${esc(loc.hero.dates)}</span></p>
        <a class="btn btn--ticket" href="#tickets">${esc(loc.hero.cta)}</a>
      </div>
      <div>
        <h2 class="site-footer__label">${esc(loc.team.production)}</h2>
        <p>${site.production.map(esc).join('<br>')}</p>
        <h2 class="site-footer__label">${esc(loc.team.partners)}</h2>
        <p>${site.partners.map(esc).join('<br>')}<br>${esc(loc.team.collaboration)}: ${esc(loc.team.collaborationText)}</p>
      </div>
      <div>
        <h2 class="site-footer__label">${esc(loc.footer.contactLabel)}</h2>
        <p><a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a></p>
        <h2 class="site-footer__label">${esc(loc.footer.followLabel)}</h2>
        <ul class="site-footer__links" role="list">
            ${links}
        </ul>
      </div>
    </div>
    <div class="wrap site-footer__base">
      <p>© ${year} ${esc(P.director)} · ${esc(fill(loc.footer.photos, { photographer: P.photographer }))}</p>
      <p>${esc(loc.footer.privacy)}</p>
      <p><a href="#top">${esc(loc.ui.home)}</a></p>
    </div>
  </footer>
</body>
</html>
`;
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
