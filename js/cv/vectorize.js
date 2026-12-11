/* Vectorize: trace the ink mask into SVG paths, one layer per marker colour.
 *
 * Technique (Lab 05 Contours & shape measurement): for each colour mask,
 * findContours (outer outlines + holes) -> approxPolyDP (simplify) -> SVG
 * path with fill-rule="evenodd" so letter holes (o, a, e) stay open.
 */
'use strict';
(function (NS) {
  function vectorize(cv, S, cleaned, settings) {
    const { width: W, height: H, mask, labels } = cleaned;
    const rot = ((settings.rotate || 0) % 360 + 360) % 360;
    const layers = [];
    let outW = W, outH = H;
    for (let c = 1; c <= 4; c++) {
      const m = S.track(new cv.Mat(H, W, cv.CV_8UC1));
      const md = m.data, mk = mask.data; // views taken after the allocation above
      let any = false;
      for (let i = 0; i < W * H; i++) {
        const on = mk[i] && labels[i] === c;
        md[i] = on ? 255 : 0;
        if (on) any = true;
      }
      if (!any) continue;
      const r = NS.rotateOnly(cv, S, m, rot);
      outW = r.cols; outH = r.rows;
      const contours = S.track(new cv.MatVector());
      const hierarchy = S.track(new cv.Mat());
      cv.findContours(r, contours, hierarchy, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
      const parts = [];
      for (let i = 0; i < contours.size(); i++) {
        const cnt = S.track(contours.get(i));
        if (cnt.rows < 3 || Math.abs(cv.contourArea(cnt)) < 2) continue;
        const ap = S.track(new cv.Mat());
        cv.approxPolyDP(cnt, ap, 0.7, true);
        const p = ap.data32S;
        let d = 'M' + p[0] + ' ' + p[1];
        for (let j = 2; j < p.length; j += 2) d += 'L' + p[j] + ' ' + p[j + 1];
        parts.push(d + 'Z');
      }
      if (parts.length) {
        const [r0, g0, b0] = NS.PALETTE[c];
        layers.push(`<g id="ink-${NS.CLASS_NAMES[c]}" fill="rgb(${r0},${g0},${b0})"><path fill-rule="evenodd" d="${parts.join('')}"/></g>`);
      }
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${outW} ${outH}">` +
      `<title>BoardSnap traced whiteboard</title><rect width="100%" height="100%" fill="#fff"/>` +
      layers.join('') + `</svg>`;
  }

  NS.vectorize = vectorize;
})(self.BoardCV);
