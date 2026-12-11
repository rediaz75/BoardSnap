// Worked example: is text on our glass readable? Composites the glass fill over the WORST-CASE content
// (a bright white board, and a dark photo) and computes the WCAG contrast ratio Apple's HIG table uses
// (4.5:1 for text up to 17 pt, 3:1 for 18 pt+ or bold). Run: node knowledge/ui-designer-apple-liquid-glass/examples/contrast.mjs
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const over = (fg, a, bg) => fg.map((c, i) => c * a + bg[i] * (1 - a));          // alpha compositing (blur ignored = worst case)
const lum = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
const cases = [
  ['light glass .72 over white board, text #1d1d1f', hex('#1d1d1f'), over(hex('#ffffff'), .72, hex('#ffffff'))],
  ['light glass .72 over dark photo #202020, text #1d1d1f', hex('#1d1d1f'), over(hex('#ffffff'), .72, hex('#202020'))],
  ['light glass .30 over dark photo #202020, text #1d1d1f (too clear)', hex('#1d1d1f'), over(hex('#ffffff'), .30, hex('#202020'))],
  ['dark glass .72 over white board, text #f5f5f7', hex('#f5f5f7'), over(hex('#1c1c1e'), .72, hex('#ffffff'))],
  ['primary button #0a5bd3, white text', hex('#ffffff'), hex('#0a5bd3')],
  ['dark-mode button #4a9bff, white text (first draft, rejected)', hex('#ffffff'), hex('#4a9bff')],
  ['clear glass .18 + 35% scrim over white board, white text', hex('#ffffff'), over([0, 0, 0], .35, over(hex('#ffffff'), .18, hex('#ffffff')))],
];
let fails = 0;
for (const [name, fg, bg] of cases) { const r = ratio(fg, bg); const pass = r >= 4.5; if (!pass) fails++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1  ${name}`); }
console.log(`${fails} case(s) below 4.5:1. Expected: the "too clear" and the clear-glass-with-35%-scrim-over-white cases fail, and the rejected #4a9bff button -> use the regular variant or a darker scrim there.`);
