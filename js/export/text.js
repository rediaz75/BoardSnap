/* TXT and Markdown export.
 * Markdown structure is guessed from the OCR line geometry: a line clearly taller
 * than the median line height becomes a heading; lines starting with -, *, •
 * become bullets; "1." / "1)" lines stay numbered. */
export function txtBlob(text) {
  return new Blob([text.replace(/\r?\n/g, '\r\n') + '\r\n'], { type: 'text/plain;charset=utf-8' });
}

export function toMarkdown(title, text, ocrLines) {
  const heights = (ocrLines || []).map((l) => l.height).sort((a, b) => a - b);
  const median = heights.length ? heights[Math.floor(heights.length / 2)] : 0;
  const tall = new Set((ocrLines || []).filter((l) => median && l.height > 1.3 * median).map((l) => norm(l.text)));
  const out = [`# ${title || 'Whiteboard notes'}`, '', `_Captured with BoardSnap on ${new Date().toLocaleString()}_`, ''];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { if (out[out.length - 1] !== '') out.push(''); continue; }
    if (/^[-*•·]\s*/.test(line)) out.push('- ' + line.replace(/^[-*•·]\s*/, ''));
    else if (/^\d+[.)]\s+/.test(line)) out.push(line.replace(/^(\d+)[)]/, '$1.'));
    else if (tall.has(norm(line))) { if (out[out.length - 1] !== '') out.push(''); out.push('## ' + line, ''); }
    else out.push(line + '  ');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function mdBlob(md) {
  return new Blob([md], { type: 'text/markdown;charset=utf-8' });
}

function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
