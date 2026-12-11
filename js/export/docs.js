// js/export/docs.js (owner: export-expert). DOCX + searchable PDF, built in the browser from self-hosted libraries
// (docx 9.16.2 IIFE -> window.docx, jsPDF 4.2.1 UMD -> window.jspdf). Each library is injected on first use only.
// Nothing is uploaded. Same lazy-script approach as js/ocr/ocr-client.js.
//   toDocx({ text, image, imageWidth, imageHeight, title, date }) -> Blob (.docx)
//   toPdf({ image, imageWidth, imageHeight, ocr, title })         -> Blob (application/pdf)
const DOCX_SRC = new URL('../vendor/docx-9.16.2/index.iife.js', import.meta.url).href;
const JSPDF_SRC = new URL('../vendor/jspdf-4.2.1/jspdf.umd.min.js', import.meta.url).href;
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const loading = {};
function loadScript(src, ready) {
  if (ready()) return Promise.resolve();
  if (loading[src]) return loading[src];
  return (loading[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => resolve();
    s.onerror = () => { delete loading[src]; reject(new Error('Could not load ' + src)); };
    document.head.appendChild(s);
  }));
}

// PNG (89 50 4E 47) or JPEG (FF D8 FF) by signature, so a mislabelled Blob still works.
function imageKind(u8) {
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'png';
  if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return 'jpg';
  throw new Error('Export image must be PNG or JPEG');
}

const pad = n => String(n).padStart(2, '0');
const dateLine = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

export async function toDocx({ text = '', image, imageWidth, imageHeight, title = 'Board notes', date = new Date() }) {
  await loadScript(DOCX_SRC, () => globalThis.docx);
  const { Document, Paragraph, TextRun, ImageRun, HeadingLevel, Packer } = globalThis.docx;
  const children = [
    new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }),
    new Paragraph({ children: [new TextRun({ text: dateLine(date), italics: true, color: '666666' })] }),
  ];
  if (image) {
    const data = new Uint8Array(await image.arrayBuffer());
    const w = Math.min(600, imageWidth || 600);               // 6.25 in at 96 dpi: fits a Letter page with 1 in margins
    const h = Math.round(w * (imageHeight / imageWidth));
    children.push(new Paragraph({ children: [new ImageRun({
      type: imageKind(data), data, transformation: { width: w, height: h },
      altText: { title: 'Scanned board', description: 'Flattened, cleaned photo of the whiteboard', name: 'board' } })] }));
  }
  for (const line of String(text).split(/\r?\n/)) children.push(new Paragraph({ children: [new TextRun(line)] }));
  return Packer.toBlob(new Document({ title, creator: 'BoardSnap', sections: [{ children }] }));
}

// jsPDF's built-in Helvetica is WinAnsi: characters above U+00FF would come out wrong, so they become '?'.
const winAnsi = s => String(s).replace(/[^\x20-\x7e -ÿ]/g, '?');

function lineBox(ln) {
  if (ln.bbox) return ln.bbox;
  const ws = (ln.words || []).map(w => w.bbox).filter(Boolean);
  if (!ws.length) return null;
  return { x0: Math.min(...ws.map(b => b.x0)), y0: Math.min(...ws.map(b => b.y0)),
           x1: Math.max(...ws.map(b => b.x1)), y1: Math.max(...ws.map(b => b.y1)) };
}

export async function toPdf({ image, imageWidth, imageHeight, ocr = null, title = 'Board notes' }) {
  await loadScript(JSPDF_SRC, () => globalThis.jspdf);
  const { jsPDF } = globalThis.jspdf;
  const data = new Uint8Array(await image.arrayBuffer());
  const kind = imageKind(data);
  const k = 792 / Math.max(imageWidth, imageHeight);          // longest side = 11 in (Letter long edge), aspect kept
  const W = imageWidth * k, H = imageHeight * k;
  const pdf = new jsPDF({ orientation: W >= H ? 'landscape' : 'portrait', unit: 'pt', format: [W, H], compress: true });
  pdf.setProperties({ title, creator: 'BoardSnap' });
  pdf.addImage(data, kind === 'png' ? 'PNG' : 'JPEG', 0, 0, W, H);
  if (ocr && ocr.lines && ocr.lines.length) {
    const sx = W / (ocr.width || imageWidth), sy = H / (ocr.height || imageHeight);
    pdf.setFont('helvetica', 'normal');
    // ONE text() per LINE: per-word runs scramble reading order in viewers (measured, knowledge/export-expert/docs/03).
    for (const ln of ocr.lines) {
      const b = lineBox(ln), str = winAnsi(ln.text || '').trim();
      if (!b || !str) continue;
      const bh = (b.y1 - b.y0) * sy, bw = (b.x1 - b.x0) * sx;
      if (bh <= 0 || bw <= 0) continue;
      pdf.setFontSize(bh * 0.85);
      const natural = pdf.getTextWidth(str);
      pdf.text(str, b.x0 * sx, b.y1 * sy - bh * 0.2,
        { renderingMode: 'invisible', horizontalScale: natural > 0 ? bw / natural : 1 });
    }
  }
  return pdf.output('blob');
}
