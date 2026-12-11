#!/usr/bin/env bash
# Downloads the official third-party files the knowledge examples use into knowledge/.cache/ (git-ignored).
# Sources: GitHub release (OpenCV) and the npm registry tarballs. Prints size + SHA-256 for each file.
set -euo pipefail
cd "$(dirname "$0")/.."
C=.cache; mkdir -p "$C"
npm_get(){ # name version dest
  local url="https://registry.npmjs.org/$1/-/$(basename "$1")-$2.tgz"
  [ -d "$C/$3" ] && return 0
  mkdir -p "$C/$3" && curl -fsSL "$url" | tar -xz -C "$C/$3" --strip-components=1
  echo "npm $1@$2 -> $C/$3"
}
if [ ! -f "$C/opencv-4.13.0/opencv.js" ]; then
  mkdir -p "$C/opencv-4.13.0"
  curl -fsSL -o "$C/opencv-docs.zip" https://github.com/opencv/opencv/releases/download/4.13.0/opencv-4.13.0-docs.zip
  f=$(unzip -Z1 "$C/opencv-docs.zip" | grep -E '(^|/)opencv\.js$' | head -1)
  unzip -p "$C/opencv-docs.zip" "$f" > "$C/opencv-4.13.0/opencv.js"; rm "$C/opencv-docs.zip"
  echo "opencv.js 4.13.0 from opencv-4.13.0-docs.zip:$f"
fi
npm_get tesseract.js 7.0.0 tesseract-7.0.0
npm_get tesseract.js-core 7.0.0 tesseract-core-7.0.0
npm_get @tesseract.js-data/eng 1.0.0 tesseract-eng-1.0.0
npm_get docx 9.16.2 docx-9.16.2
npm_get jspdf 4.2.1 jspdf-4.2.1
npm_get axe-core 4.14.1 axe-core-4.14.1
for f in opencv-4.13.0/opencv.js tesseract-7.0.0/dist/tesseract.min.js tesseract-7.0.0/dist/worker.min.js docx-9.16.2/dist/index.iife.js jspdf-4.2.1/dist/jspdf.umd.min.js; do
  [ -f "$C/$f" ] && printf '%-45s %10s  %s\n' "$f" "$(stat -c%s "$C/$f")" "$(sha256sum "$C/$f" | cut -c1-16)…"
done
