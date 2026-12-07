# Accessibility & performance checklist

`npm run check` runs most of this automatically in a real browser: 24 checks,
including axe-core (WCAG 2.2 A/AA) on all three languages at phone and desktop sizes.
The manual checks at the end need a person.

## Accessibility (target: WCAG 2.2 AA)

| | Check | How it is met |
|---|---|---|
| ✅ | Semantic structure | One `h1` per page; `h2` per section, `h3` per performance group; `header`/`nav`/`main`/`footer` landmarks; credits and facts are `dl` lists |
| ✅ | Language | `<html lang>` per route; foreign titles marked (`<span lang="et">Aabitsa kukk</span>`); language links carry `lang` and `hreflang` |
| ✅ | Keyboard | Skip link; native radio buttons for the filter (arrow keys); `<details>` for the longer text; no keyboard traps; focus moves to the chosen group after a hero shortcut |
| ✅ | Visible focus | 3 px outline, offset, recoloured on dark and teal backgrounds |
| ✅ | Contrast | Ink on cream 10.3:1 · near-black on teal 5.9:1 · white on red buttons 4.75:1 · ink on mint 7.9:1. The red letter in each title is part of the production logotype (WCAG logotype exception); the rest of the title is 5.9:1 |
| ✅ | Text over images | None: hero text is never placed on the photograph (tested at 390, 1024 and 1440 px) |
| ✅ | Images | Meaningful, localised alt text for every photo; titles split for the red letter are read as one word (`aria-hidden` visual + visually hidden text) |
| ✅ | Link and button names | Each ticket button has a unique accessible name: "Osta liput: Maunon oma aapinen, torstai 4. helmikuuta 2027 klo 19.00, Lippu.fi" |
| ✅ | Language switch | Visible "ET / FI / EN", accessible names "ET – Eesti" etc. (label in name), `aria-current` on the current language |
| ✅ | Status messages | Filter changes are announced in an `aria-live="polite"` region |
| ✅ | Target size | Interactive targets ≥ 44 px high in the header, filter and buttons; ≥ 24 px everywhere (tested at 320 px) |
| ✅ | Reflow | No horizontal scrolling at 320 px; text resizes with browser zoom (rem units) |
| ✅ | Motion | No animation; smooth scrolling only when `prefers-reduced-motion` is not set |
| ✅ | Works without JavaScript | All links work; filtering works through CSS `:has()`; hero shortcuts fall back to anchors |
| ✅ | Forced colours | Buttons keep borders and the selected filter is outlined in Windows High Contrast mode |
| ✅ | Content information | Content notice, duration, audience, languages; no claims about surtitles, audio description or sign language; contact for accessibility questions |

## Performance

| | Check | Result |
|---|---|---|
| ✅ | First load on a phone (gzip) | ≈ 195 KB in 6 requests: HTML with inlined CSS ≈ 12 KB, hero photo ≈ 13–48 KB WebP (by screen size), 3 font files 131 KB, script 2 KB |
| ✅ | Largest Contentful Paint | The hero photo: preloaded via `fetchpriority="high"`, responsive `srcset` (480–1362 px) in WebP with JPEG fallback |
| ✅ | Layout stability | CLS 0: every image has width/height; the hero has a fixed aspect ratio |
| ✅ | Render-blocking | None besides the HTML: CSS is inlined, the script is `defer`, fonts `font-display: swap` and preloaded |
| ✅ | Below-the-fold images | `loading="lazy"` |
| ✅ | Third parties | None: fonts are self-hosted, no analytics, no embeds, no cookies |
| ✅ | Caching | Script URL is fingerprinted (`main.js?v=…`); images and fonts can be cached long-term by the host |

## Manual checks before launch

- [ ] VoiceOver (iPhone) and TalkBack (Android): go from the hero to a ticket button in each language
- [ ] Zoom the browser to 200 % on desktop: nothing is cut off
- [ ] Facebook Sharing Debugger (developers.facebook.com/tools/debug) on `/fi/`, `/et/` and `/en/`: correct image, title and text
- [ ] PageSpeed Insights on the live URL (mobile)
- [ ] Click every ticket button on the live site and confirm Lippu.fi opens on the right production
- [ ] If analytics is ever added: choose a cookie-less, privacy-friendly tool (e.g. Plausible or self-hosted Matomo without cookies), update the privacy line in the footer, and add a consent control if any non-essential cookies are set
