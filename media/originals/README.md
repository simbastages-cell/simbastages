# Source photographs

Photography: **Kevin Buy**. All rights reserved by the photographer; used for marketing the production.

| File | Used for | Current file |
|---|---|---|
| `hero.jpg` | Hero image, social cards, structured data | **Interim:** 1362 × 1305 px, cut from the A4 poster (`Maunon oma Aapinen`) |
| `gaze-1.jpg` | "About" triptych, left | **Interim:** 381 × 1005 px, cut from the wide Estonian banner |
| `gaze-2.jpg` | "About" triptych, centre | **Interim:** 382 × 1005 px, cut from the wide Estonian banner |
| `gaze-3.jpg` | "About" triptych, right | **Interim:** 382 × 1005 px, cut from the wide Estonian banner |

These are real production photos, but they were cut out of the poster files
and are lower resolution than the originals. Replace them with Kevin Buy's original
files before launch. Keep the same file names (`.jpg`, `.png`, `.tif` or `.webp` all work).

Recommended sizes:

- `hero`: at least 2000 px wide, roughly square or slightly landscape. Keep Mauno's face in
  the upper half and the ABC book in view. The site crops with `object-fit: cover`; the
  focus point is `48% 30%` (see `.hero__img` in `src/styles.css`).
- `gaze-1…3`: tall portrait crops, at least 800 px wide, about 382:1005 (≈ 3:8). The three
  should share a horizon line, like panes of one window.

Then run:

```bash
npm run images   # responsive WebP + JPEG files and manifest
npm run og       # social sharing cards from the new hero photo
npm run build
```
