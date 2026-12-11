/* PDF export with the self-hosted jsPDF (MIT, v2.5.2, UMD -> window.jspdf).
 *  - searchablePdf: the cleaned board image with an INVISIBLE text layer placed
 *    over each OCR word (PDF text render mode 3), so the PDF looks like the image
 *    but text can be selected and found with Ctrl+F. If the user corrected the
 *    text, a second page holds the corrected text.
 *  - textPdf: just the (corrected) text, word-wrapped on Letter pages. */
/* global jspdf */
export function searchablePdf({ title, imageDataUrl, imgW, imgH, words, ocrW, ocrH, text, ocrText }) {
  const { jsPDF } = jspdf;
  const pw = 792, ph = Math.round(pw * imgH / imgW); // 11 in wide, keep the board's aspect
  const doc = new jsPDF({ unit: 'pt', format: [pw, ph], orientation: pw >= ph ? 'landscape' : 'portrait', compress: true });
  doc.setProperties({ title: title || 'Whiteboard notes', creator: 'BoardSnap' });
  doc.addImage(imageDataUrl, 'JPEG', 0, 0, pw, ph);
  const sx = pw / ocrW, sy = ph / ocrH;
  doc.setFont('helvetica', 'normal');
  for (const w of words || []) {
    const { x0, y0, x1, y1 } = w.bbox;
    const bw = (x1 - x0) * sx, bh = (y1 - y0) * sy;
    if (bw <= 0 || bh <= 0) continue;
    doc.setFontSize(10);
    const w10 = doc.getTextWidth(w.text) || 1;
    const size = Math.max(2, Math.min(bh * 1.1, 10 * bw / w10));
    doc.setFontSize(size);
    doc.text(w.text, x0 * sx, y1 * sy - bh * 0.15, { renderingMode: 'invisible', baseline: 'alphabetic' });
  }
  if (text && text.trim() && text.trim() !== (ocrText || '').trim()) addTextPages(doc, 'Corrected text', text, true);
  return doc.output('blob');
}

export function textPdf({ title, text }) {
  const { jsPDF } = jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  doc.setProperties({ title: title || 'Whiteboard notes', creator: 'BoardSnap' });
  addTextPages(doc, title || 'Whiteboard notes', text, false);
  return doc.output('blob');
}

function addTextPages(doc, heading, text, newPage) {
  if (newPage) doc.addPage('letter', 'portrait');
  const margin = 72, pageH = doc.internal.pageSize.getHeight(), width = doc.internal.pageSize.getWidth() - 2 * margin;
  let y = margin;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
  doc.text(heading, margin, y); y += 28;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12);
  for (const line of doc.splitTextToSize(text, width)) {
    if (y > pageH - margin) { doc.addPage('letter', 'portrait'); y = margin; }
    doc.text(line, margin, y); y += 16;
  }
}
