#!/usr/bin/env bash
# Worked example of the live check after a push to main. NOTE: not run from the cloud build session, whose network
# does not allow boardsnap.netlify.app; run it on the owner's machine (or from a session that allows the host).
set -u; B=${1:-https://boardsnap.netlify.app}
for p in / /sw.js /js/vendor/opencv-4.13.0/opencv.js; do
  echo "== $p"; curl -sI --compressed "$B$p" | grep -iE '^(HTTP|content-type|cache-control|content-encoding|cache-status)'
done
