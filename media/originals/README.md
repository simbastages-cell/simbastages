# Source photographs

Photography: **Kevin Buy**. All rights reserved by the photographer; used for marketing the production.

`kevin-buy/` holds the six photos as they were sent (853 × 1280 px). The files the site uses are made from them:

| File | Used for | Made from |
|---|---|---|
| `hero.jpg` | Hero image, social cards, structured data | `kevin-buy/…_1.jpg`, uncropped |
| `gaze-1.jpg` | "About" triptych, left | `kevin-buy/…_4.jpg`, cropped to 640 × 1280 |
| `gaze-2.jpg` | "About" triptych, centre | `kevin-buy/…_5.jpg`, cropped to 640 × 1280 |
| `gaze-3.jpg` | "About" triptych, right | `kevin-buy/…_6.jpg`, cropped to 640 × 1280 |

The copies arrived at 853 × 1280 px, which looks good on phones and slightly soft on large
high-resolution screens. If you have the full-size files from Kevin Buy, replace these with the
same names (`.jpg`, `.png`, `.tif` or `.webp` all work).

- `hero`: Mauno's face and the ABC book should stay in frame. The site crops with `object-fit: cover`;
  the focus point is `50% 28%` (`.hero__img` in `src/styles.css`, and `scripts/og.mjs`).
- `gaze-1…3`: tall crops, 1:2, ideally at least 800 px wide.

Then run:

```bash
npm run images   # responsive WebP + JPEG files and manifest
npm run og       # social sharing cards from the new hero photo
npm run build
```
