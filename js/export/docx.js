/* Word (.docx) export with the self-hosted "docx" library (MIT, v9.5.1, IIFE build -> window.docx).
 * The document holds a title, the date, the (user-corrected) text, and the cleaned board image. */
/* global docx */
export async function docxBlob({ title, text, imageBlob, imageW, imageH }) {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun } = docx;
  const children = [
    new Paragraph({ text: title || 'Whiteboard notes', heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: 'Captured with BoardSnap, ' + new Date().toLocaleString(), italics: true, color: '555555' })] }),
    new Paragraph({ text: '' }),
  ];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (/^[-*•·]\s*/.test(t)) children.push(new Paragraph({ text: t.replace(/^[-*•·]\s*/, ''), bullet: { level: 0 } }));
    else children.push(new Paragraph({ text: t }));
  }
  if (imageBlob) {
    const data = new Uint8Array(await imageBlob.arrayBuffer());
    const maxW = 600; // px at 96 dpi = 6.25 in, fits inside 1-inch margins
    const w = Math.min(maxW, imageW), h = Math.round(w * imageH / imageW);
    children.push(new Paragraph({ text: '' }));
    children.push(new Paragraph({ text: 'Board image', heading: HeadingLevel.HEADING_2 }));
    children.push(new Paragraph({ children: [new ImageRun({ type: 'jpg', data, transformation: { width: w, height: h } })] }));
  }
  const doc = new Document({
    creator: 'BoardSnap', title: title || 'Whiteboard notes',
    sections: [{ properties: {}, children }],
  });
  return Packer.toBlob(doc);
}
