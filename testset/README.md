# testset/

20 whiteboard images (`images/board-01..20`, jpg/webp/png) plus 2 SYNTHETIC samples in `../samples/`.

**Where the 20 images come from is not confirmed.** Only board-10 and board-11 carry camera EXIF (Pixel 8a); most look like web images. Sources (owner decision, option C): board-10 and board-11 are `own-photo` (Pixel 8a EXIF); all other board-NN are `web (source not recorded)`, no URLs known; the synthetic samples are `synthetic`. board-01 is a drawn graphic (condition `not-a-photo`). Credits for the web images must be added before publishing. Never call the whole set "the owner's photos". Reports show own-photo / web / synthetic separately, plus an overall line labelled as a mixed set.

Files: `transcripts.txt` (text per image; board-12 has "..." where words are cut off, kept as written), `labels.json` (`file, corners [TL,TR,BR,BL] in ORIGINAL pixels after EXIF orientation or null, text, conditions[], source, synthetic`).

## Label
`node tests/serve.mjs 8080` then open http://127.0.0.1:8080/testset/label.html. It loads `labels.json` (resumes), click TL, TR, BR, BL on the board's writable area (loupe on the right, zoom buttons, Ctrl+Z / Ctrl+Y), edit text, tick conditions, set the source. "Download labels.json", then move the file to `testset/labels.json`.

## Evaluate
`node eval/run-eval.mjs` writes `eval/results.json` (headless Chromium, real worker pipeline, corner metrics only for labelled images: "not labelled yet" otherwise; rows record whether labelled or detected corners fed the warp). Summaries are also split by source.

## Swap in the owner's own photos later (no code edits)
1. Copy or replace files in `testset/images/` (any name `board-NN.ext`; delete web images you replace).
2. Add one line per file to `testset/transcripts.txt` (`file = "text"`), and remove lines of deleted files and their entries in `labels.json`.
3. Open label.html: new files are picked up from transcripts.txt; click corners, set source `own-photo`, tick conditions, Download labels.json, move it to `testset/labels.json`.
4. `node eval/run-eval.mjs`. `results.json` regroups by source automatically (any source starting with "web" counts as web).
