# BoardSnap pitch kit (M9)

Presenter: Ramon Diaz · 7-minute pitch, 10 slides · Live app: https://boardsnap.netlify.app · Code: https://github.com/rediaz75/BoardSnap

## What each file is
| File | What it is |
|---|---|
| `slides.pdf` | **The file to present and upload.** 10 slides, 16:9. |
| `slides.pptx` | The same deck, editable (PowerPoint / Keynote / LibreOffice). |
| `script.md` | Speaker script per slide, with the click-by-click demo, the "if the demo fails" line and a timing table (901 words, 6:50 at 140 words/min). |
| `qr-boardsnap.png` | QR code for https://boardsnap.netlify.app (on slide 10). Generated locally with the `qrcode` npm package and checked by decoding it with OpenCV. |
| `demo/backup-demo.webm` | Backup video, 31 s, 1280×720. An **automated Playwright recording of the real app** (served locally from this repo), not a live run: synthetic sample A → corners → Scanned → Black & white → Read text → download Word (.docx). |
| `demo/screenshots/*.png` | Real screenshots of the app: home, sample A original with corners, scanned, text, export menu, own photo board-11 original and scanned, How-it-works results. Sample A is **synthetic** (computer-drawn). |
| `demo/capture.mjs` | Re-makes the screenshots (`node demo/capture.mjs shots`) or the video (`node demo/capture.mjs video`). |
| `build-slides.py` | Rebuilds `slides.pptx` from the screenshots; then `soffice --headless --convert-to pdf slides.pptx` makes the PDF. |
| `count-words.py` | Counts the spoken words in `script.md` and prints the timing table (`--write` updates it in the script). |

## How to present
1. Before class: open https://boardsnap.netlify.app in Chrome on the laptop (the **live** site, not localhost) and let it load once, so it is cached and shows "OpenCV ready". Test the projector.
2. Open `slides.pdf` full screen. Keep Chrome and `demo/backup-demo.webm` in other windows.
3. Slide 6: switch to Chrome and follow `script.md` click by click. Say "perspective transform" and "adaptive threshold" as they run.
4. If the site will not load or a step hangs for more than about 10 seconds: say the fallback line in the script and play `demo/backup-demo.webm`. Call it an automated recording of the real app. If the video will not play either, show `demo/screenshots/02` to `05`.
5. Slide 10: leave the QR code on screen during questions.
6. Rehearse twice against a 7-minute timer (warning 6:00, cut 7:30). The word count gives 6:50; only a real rehearsal confirms it.

## Where the numbers come from
- Jonathan: ~20 min per class (owner) and 4 classes per week (owner, relayed by the orchestrator, 2026-12-12). The 15-week semester is an **assumption**.
- Results: `eval/results.json` (2026-12-12, headless Chromium on a Linux test container, not a phone). **Mixed set** of 22: 5 own photos, 15 web, 2 synthetic.
- Market: NCES Fast Facts "Enrollment", fall 2021 (15.4 M undergraduates); BLS OOH "Postsecondary Teachers", page dated 2026-08-27 (1,378,200 jobs, 2025). The 1 % share is an **assumption**.
- Price ($1 per student per year): a **proposal**, not data.
