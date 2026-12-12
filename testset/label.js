// testset/label.js: click the 4 board corners per image. Corners are saved in ORIGINAL image pixels,
// EXIF orientation applied exactly as js/app.js does it (createImageBitmap + imageOrientation 'from-image').
const CONDS = ['straight','angle-20','angle-40','glare','dim','colours-1','colours-2','colours-3','print','handwriting-neat','handwriting-messy','diagram','erased','edge-cut','not-a-photo'];
const NAMES = ['TL','TR','BR','BL'];
const $ = id => document.getElementById(id);
let items = [], idx = 0, bmp = null, zoom = 1, fitZoom = 1, mouse = null;
const base = $('base'), over = $('over'), wrap = $('wrap'), loupe = $('loupe');

$('conds').replaceChildren(...CONDS.map(c => { const l = document.createElement('label'); const i = document.createElement('input');
  i.type = 'checkbox'; i.value = c; i.addEventListener('change', saveForm); l.append(i, ' ' + c); return l; }));

const cur = () => items[idx];
function say(t) { $('msg').textContent = t; }
async function init() {
  let labels = [];
  try { const r = await fetch('labels.json', { cache: 'no-store' }); if (r.ok) labels = await r.json(); } catch (_) {}
  await merge(labels);
  show(0);
}
async function merge(labels) {
  const map = new Map(items.map(i => [i.file, i]));
  for (const l of labels) map.set(l.file, l);
  try { // files listed in transcripts.txt that labels.json does not have yet
    const t = await (await fetch('transcripts.txt', { cache: 'no-store' })).text();
    for (const line of t.split('\n')) { const m = line.match(/^(\S+) = "(.*)"\s*$/); if (m && !map.has(m[1])) map.set(m[1], { file: m[1], corners: null, text: m[2], conditions: [], source: 'unknown', synthetic: false }); }
  } catch (_) {}
  items = [...map.values()].sort((a, b) => a.file.localeCompare(b.file)).map(i => ({ conditions: [], source: 'unknown', synthetic: false, corners: null, ...i, _pts: i.corners ? i.corners.map(p => [...p]) : [], _redo: [] }));
}
async function show(i) {
  if (!items.length) return;
  saveForm(); idx = (i + items.length) % items.length;
  const it = cur();
  $('pos').textContent = `${idx + 1} / ${items.length}`; $('fname').textContent = it.file;
  $('source').value = it.source; $('text').value = it.text || '';
  for (const c of $('conds').querySelectorAll('input')) c.checked = it.conditions.includes(c.value);
  const blob = await (await fetch('images/' + it.file)).blob();
  if (bmp) bmp.close();
  bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  base.width = over.width = bmp.width; base.height = over.height = bmp.height;
  base.getContext('2d').drawImage(bmp, 0, 0);
  $('dims').textContent = `${bmp.width} x ${bmp.height} px`;
  fitZoom = Math.min(wrap.clientWidth / bmp.width, wrap.clientHeight / bmp.height, 1); setZoom(fitZoom);
}
function saveForm() {
  const it = cur(); if (!it) return;
  it.source = $('source').value.trim() || 'unknown'; it.text = $('text').value;
  it.conditions = [...$('conds').querySelectorAll('input:checked')].map(c => c.value);
  it.synthetic = it.source === 'synthetic';
}
function setZoom(z) {
  zoom = Math.max(0.05, Math.min(8, z));
  for (const c of [base, over]) { c.style.width = bmp.width * zoom + 'px'; c.style.height = bmp.height * zoom + 'px'; }
  draw();
}
function draw() {
  const it = cur(), g = over.getContext('2d'); g.clearRect(0, 0, over.width, over.height);
  const k = 1 / zoom; g.lineWidth = 2 * k; g.strokeStyle = '#ff2d55'; g.fillStyle = '#ff2d55'; g.font = `${14 * k}px sans-serif`;
  const p = it._pts;
  if (p.length > 1) { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (p.length === 4) g.closePath(); g.stroke(); }
  p.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, 5 * k, 0, 7); g.fill(); g.fillText(NAMES[i], x + 8 * k, y - 8 * k); });
  $('hint').textContent = p.length < 4 ? `Next: ${NAMES[p.length]}` : 'All 4 set (undo to change)';
  $('cornerTxt').textContent = p.length === 4 ? 'corners: ' + p.map(q => q.map(v => Math.round(v)).join(',')).join(' ; ') : `${p.length}/4 corners`;
  drawLoupe();
}
function drawLoupe() {
  const g = loupe.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 160, 160);
  if (!mouse || !bmp) return; const r = 20; // 40x40 source px -> 160 px
  g.imageSmoothingEnabled = false; g.drawImage(base, mouse[0] - r, mouse[1] - r, 2 * r, 2 * r, 0, 0, 160, 160);
  g.strokeStyle = '#ff2d55'; g.beginPath(); g.moveTo(80, 0); g.lineTo(80, 160); g.moveTo(0, 80); g.lineTo(160, 80); g.stroke();
}
const pos = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * bmp.width, (e.clientY - r.top) / r.height * bmp.height]; };
over.addEventListener('mousemove', e => { mouse = pos(e); drawLoupe(); });
over.addEventListener('click', e => { const it = cur(); if (it._pts.length >= 4) return; it._pts.push(pos(e)); it._redo = []; draw(); });
const undo = () => { const it = cur(); if (it._pts.length) { it._redo.push(it._pts.pop()); draw(); } };
const redo = () => { const it = cur(); if (it._redo.length) { it._pts.push(it._redo.pop()); draw(); } };
$('undo').onclick = undo; $('redo').onclick = redo;
$('clear').onclick = () => { cur()._pts = []; cur()._redo = []; draw(); };
$('zin').onclick = () => setZoom(zoom * 1.5); $('zout').onclick = () => setZoom(zoom / 1.5); $('zfit').onclick = () => setZoom(fitZoom);
$('prev').onclick = () => show(idx - 1); $('next').onclick = () => show(idx + 1);
document.addEventListener('keydown', e => {
  if (e.target.matches('textarea,input')) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
});
$('load').onchange = async e => { const f = e.target.files[0]; if (!f) return; saveForm();
  items = []; await merge(JSON.parse(await f.text())); show(0); say('Loaded ' + f.name); };
$('save').onclick = () => {
  saveForm();
  const out = items.map(({ _pts, _redo, ...r }) => ({ ...r, corners: _pts.length === 4 ? _pts.map(p => p.map(v => Math.round(v * 10) / 10)) : null }));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1) + '\n'], { type: 'application/json' }));
  a.download = 'labels.json'; a.click(); URL.revokeObjectURL(a.href);
  say(`Saved ${out.filter(o => o.corners).length}/${out.length} with corners. Move the file to testset/labels.json.`);
};
init();
