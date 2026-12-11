// Worked example: place Tesseract word boxes over the displayed image so selection lines up with the ink.
// OCR runs on the flattened image at full size (e.g. 1600 px wide); the <img> is shown smaller (CSS px).
// Word shape measured from Tesseract.js 7: blocks[].paragraphs[].lines[].words[] with {text, confidence, bbox{x0,y0,x1,y1}}.
// Run: node knowledge/ocr-expert/examples/text-layer-geometry.mjs
import assert from 'node:assert/strict';
export function wordsFrom(data) {               // flatten the nesting; drop empty and very-low-confidence words
  const out = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words)
    if (w.text.trim() && w.confidence >= 30) out.push(w);
  return out;
}
export function toLayout(word, ocrW, shownW) {   // one uniform scale: the warp output keeps its aspect ratio
  const s = shownW / ocrW, { x0, y0, x1, y1 } = word.bbox;
  return { text: word.text, left: x0 * s, top: y0 * s, width: (x1 - x0) * s, height: (y1 - y0) * s,
           fontSize: (y1 - y0) * s * 0.9 };      // then stretch with transform: scaleX(width / measuredTextWidth)
}
// self-checks with a hand-made OCR result (shape copied from a real run, values chosen for easy arithmetic)
const data = { blocks: [{ paragraphs: [{ lines: [{ words: [
  { text: 'Homework', confidence: 95, bbox: { x0: 100, y0: 200, x1: 500, y1: 280 } },
  { text: '~',        confidence: 12, bbox: { x0: 520, y0: 200, x1: 530, y1: 280 } },
  { text: '5',        confidence: 91, bbox: { x0: 540, y0: 200, x1: 580, y1: 280 } } ] }] }] }] };
const words = wordsFrom(data);
assert.deepEqual(words.map(w => w.text), ['Homework', '5']);            // the 12 % "~" is dropped
const L = toLayout(words[0], 1600, 800);                                // shown at half size
assert.deepEqual([L.left, L.top, L.width, L.height], [50, 100, 200, 40]);
assert.equal(L.fontSize, 36);
assert.deepEqual(wordsFrom({ blocks: null }), []);                      // defensive: an empty or missing blocks array gives no words, not a crash
console.log('PASS  words', words.map(w => w.text).join(' '), '| layout', JSON.stringify(L));
