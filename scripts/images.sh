#!/usr/bin/env bash
# Regenerates the responsive images in src/assets/img/ from the source photos
# in media/originals/, and writes src/assets/img/manifest.json for the build.
#
# Needs ImageMagick (`magick` v7 or `convert` v6) with WebP support.
# Usage:  npm run images      (or: bash scripts/images.sh)
#
# To use a new photo: replace the file in media/originals/ (keep the name),
# run this script, then `npm run build`. See README.md, "Replacing photos".
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/media/originals"
OUT="$ROOT/src/assets/img"
mkdir -p "$OUT"

if command -v magick >/dev/null 2>&1; then IM=(magick); ID=(magick identify)
elif command -v convert >/dev/null 2>&1; then IM=(convert); ID=(identify)
else echo "ImageMagick is required (magick or convert)." >&2; exit 1; fi

# name  -> target widths (only widths smaller than the source are produced,
#          plus the source width itself)
declare -A WIDTHS=(
  [hero]="480 720 960 1280 1600 2000"
  [gaze-1]="260 400 600 800"
  [gaze-2]="260 400 600 800"
  [gaze-3]="260 400 600 800"
)
ORDER=(hero gaze-1 gaze-2 gaze-3)

rm -f "$OUT"/*.webp "$OUT"/*.jpg
echo "{" > "$OUT/manifest.json.tmp"
first=1
for name in "${ORDER[@]}"; do
  file=""
  for ext in jpg jpeg png tif tiff webp; do
    [[ -f "$SRC/$name.$ext" ]] && { file="$SRC/$name.$ext"; break; }
  done
  [[ -z "$file" ]] && { echo "Missing $SRC/$name.(jpg|png|tif|webp)" >&2; exit 1; }

  read -r W H < <("${ID[@]}" -format "%w %h\n" "$file[0]")
  list=()
  for w in ${WIDTHS[$name]}; do (( w < W )) && list+=("$w"); done
  list+=("$W")

  for w in "${list[@]}"; do
    "${IM[@]}" "$file[0]" -auto-orient -colorspace sRGB -resize "${w}x" -strip \
      -quality 80 -define webp:method=6 "$OUT/$name-$w.webp"
    "${IM[@]}" "$file[0]" -auto-orient -colorspace sRGB -resize "${w}x" -strip \
      -sampling-factor 4:2:0 -interlace Plane -quality 82 "$OUT/$name-$w.jpg"
  done
  [[ $first -eq 1 ]] && first=0 || echo "," >> "$OUT/manifest.json.tmp"
  ws=$(IFS=,; echo "${list[*]}")
  printf '  "%s": { "width": %d, "height": %d, "widths": [%s] }' "$name" "$W" "$H" "$ws" >> "$OUT/manifest.json.tmp"
  echo "  $name: ${W}x${H} -> ${list[*]}"
done
printf '\n}\n' >> "$OUT/manifest.json.tmp"
mv "$OUT/manifest.json.tmp" "$OUT/manifest.json"
echo "Wrote $OUT/manifest.json"
