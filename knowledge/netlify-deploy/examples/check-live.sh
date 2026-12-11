#!/usr/bin/env bash
# Live check after a push to main (owner runs this from a machine that can reach the site).
# Expected values are from netlify.toml as committed (see docs/02). "Accept-Encoding" is sent so Netlify compresses.
set -u; B=${1:-https://boardsnap.netlify.app}
H='cache-control|content-type|content-encoding|content-security-policy|x-content-type-options|referrer-policy|permissions-policy|^HTTP'
for p in / /sw.js /js/vendor/opencv-4.13.0/opencv.js /samples/synthetic-board-01.jpg /.git/HEAD; do
  echo "== $p"; curl -sI -H 'Accept-Encoding: gzip, br' "$B$p" | tr -d '\r' | grep -iE "$H"
done
echo "== expected: / no-cache · /sw.js no-cache (404 until sw.js exists) · opencv.js public, max-age=31536000, immutable"
echo "==           samples no-cache · /.git/HEAD 404 (publish root is the repo; .git must not be served)"
