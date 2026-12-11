// TXT / Markdown export. ES module, no dependencies, nothing leaves the device.
const pad = (n) => String(n).padStart(2, '0');
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// CRLF / CR -> LF; null/undefined -> ''.
const normalise = (text) => String(text ?? '').replace(/\r\n?/g, '\n');
const esc = (s) => s.replace(/[\\*_#`[\]]/g, '\\$&').replace(/^(\s*)>/, '$1\\>');

const NUM = /^\s*(\d+)[.)]\s+(.*\S.*)$/;
const BUL = /^\s*[-*•·–]\s+(.*\S.*)$/;

export function toTxt(text) {
  const t = normalise(text).replace(/\n+$/, '');
  return new Blob([t ? t + '\n' : ''], { type: 'text/plain;charset=utf-8' });
}

export function toMarkdown(text, { title = 'Board notes', date = new Date(), source } = {}) {
  const out = [`# ${esc(String(title).trim() || 'Board notes')}`, '', `Scanned ${day(date)} ${clock(date)}`];
  if (source) out.push('', `Source: ${esc(String(source))}`);
  out.push('');
  const lines = normalise(text).replace(/\s+$/, '').split('\n');
  let prev = 'blank';
  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+$/, '');
    let m, kind = 'prose', md;
    if (!line.trim()) { kind = 'blank'; md = ''; }
    else if ((m = NUM.exec(line))) { kind = 'list'; md = `${m[1]}. ${esc(m[2])}`; }
    else if ((m = BUL.exec(line))) { kind = 'list'; md = `- ${esc(m[1])}`; }
    else md = esc(line.trim());
    if (kind === 'list' && prev === 'prose') out.push(''); // list must start a new block
    if (kind === 'prose') { // hard break only if the next line is more prose
      const next = lines[i + 1] ?? '';
      if (next.trim() && !NUM.test(next) && !BUL.test(next)) md += '  ';
    }
    out.push(md);
    prev = kind;
  });
  const body = out.join('\n').replace(/\n+$/, '');
  return new Blob([body + '\n'], { type: 'text/markdown;charset=utf-8' });
}

export function fileName(ext, date = new Date()) {
  return `boardsnap-${day(date)}-${pad(date.getHours())}${pad(date.getMinutes())}.${String(ext).replace(/^\./, '')}`;
}
