# Worked example: a failure-case write-up (shape for How-it-works and paper §4)

> **SYNTHETIC illustration.** The image and numbers below are made up to show the format. Real failure cases must come from `eval/results.json` and real owner photos.

**Failure 1: board edge cut off → wrong corners** (`synthetic-03.png`, condition `edge-cut`)
- **What happened:** the right edge of the board is outside the photo, so the largest 4-sided contour is the marker tray. Corner error 7.9 % of the diagonal (threshold 3 %).
- **Why (technique-level):** `findContours` + `approxPolyDP` need a closed board outline; a cut-off edge leaves only 3 sides, and the Hough fallback picks the tray's strong horizontal line.
- **What the user can do:** drag the corner handles (the app shows them on every scan).
- **What we'd try next:** reject quads whose area is < 20 % of the image, and warn "Board edge not visible".

Rules shown here: name the image and its condition; give the measured number and threshold; explain with the technique, not "the AI got confused"; say what the user can do now; label synthetic.
