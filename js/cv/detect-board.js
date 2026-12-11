/* Board detection: find the whiteboard's four corners.
 *
 * Techniques (course labs):
 *  - Lab 08 Filtering & edge detection: GaussianBlur + Canny edge map.
 *  - Lab 01-02 Thresholding: Otsu threshold to find the bright board surface.
 *  - Lab 05 Contours & shape measurement: findContours -> convexHull ->
 *    approxPolyDP -> keep the largest convex 4-sided shape.
 *  - Lab 09 Hough transform: fallback when the board's outline is broken
 *    (cut off, cluttered): HoughLinesP -> two horizontal + two vertical lines
 *    -> intersect them into 4 corners.
 * Returns normalized corners (0..1) ordered TL, TR, BR, BL.
 */
'use strict';
(function (NS) {
  const DETECT_MAX = 800; // detection runs on a small copy: faster and less noise

  function detectBoard(cv, S, src) {
    const W0 = src.cols, H0 = src.rows;
    const s = Math.min(1, DETECT_MAX / Math.max(W0, H0));
    const small = S.track(new cv.Mat());
    cv.resize(src, small, new cv.Size(Math.round(W0 * s), Math.round(H0 * s)), 0, 0, cv.INTER_AREA);
    const W = small.cols, H = small.rows, imgArea = W * H;

    const gray = S.track(new cv.Mat());
    cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
    const blur = S.track(new cv.Mat());
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);

    const candidates = [];

    // 1) Canny edges -> contours
    const edges = S.track(new cv.Mat());
    cv.Canny(blur, edges, 30, 90);
    const k3 = S.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    const edgesD = S.track(new cv.Mat());
    cv.dilate(edges, edgesD, k3, new cv.Point(-1, -1), 2);
    quadsFromBinary(cv, S, edgesD, cv.RETR_LIST, imgArea, 'contours on Canny edges', candidates, true, W, H);

    // 2) Bright, low-detail surface: Otsu threshold -> close (fills the writing) -> contours
    const bright = S.track(new cv.Mat());
    cv.threshold(blur, bright, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    const k15 = S.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(15, 15)));
    cv.morphologyEx(bright, bright, cv.MORPH_CLOSE, k15);
    cv.morphologyEx(bright, bright, cv.MORPH_OPEN, k3);
    quadsFromBinary(cv, S, bright, cv.RETR_EXTERNAL, imgArea, 'contours on bright board region', candidates, false, W, H);

    let best = null;
    for (const c of candidates) if (!best || c.score > best.score) best = c;
    // If the winner is the outer edge of the frame, snap to the board surface
    // inside it: a smaller candidate lying inside with >= 80 % of its area.
    if (best) {
      let inner = null;
      for (const c of candidates) {
        if (c === best || c.area > best.area || c.area < 0.8 * best.area) continue;
        if (!c.quad.every((p) => insideQuad(p, best.quad, 0.01 * Math.max(W, H)))) continue;
        if (!inner || c.area < inner.area) inner = c;
      }
      if (inner) best = Object.assign({}, inner, { method: inner.method + ' (inner edge of frame)' });
    }

    let method, quad, confidence;
    if (best) {
      method = best.method; quad = best.quad; confidence = Math.min(1, best.fill);
    } else {
      const h = houghQuad(cv, S, edges, W, H);
      if (h) { method = 'Hough lines (fallback)'; quad = h.quad; confidence = h.confidence; }
      else {
        method = 'whole image (nothing found)';
        const m = 0.02;
        quad = [[W * m, H * m], [W * (1 - m), H * m], [W * (1 - m), H * (1 - m)], [W * m, H * (1 - m)]];
        confidence = 0;
      }
    }
    const corners = NS.orderCorners(quad).map(([x, y]) => [
      Math.min(1, Math.max(0, x / W)), Math.min(1, Math.max(0, y / H))]);
    return { corners, method, confidence: Math.round(confidence * 100) / 100, candidates: candidates.length };
  }

  /** Find large convex quadrilaterals in a binary image. */
  function quadsFromBinary(cv, S, bin, mode, imgArea, method, out, useHull, W, H) {
    const contours = S.track(new cv.MatVector());
    const hierarchy = S.track(new cv.Mat());
    cv.findContours(bin, contours, hierarchy, mode, cv.CHAIN_APPROX_SIMPLE);
    const n = contours.size();
    for (let i = 0; i < n; i++) {
      const c = S.track(contours.get(i));
      const hull = S.track(new cv.Mat());
      cv.convexHull(c, hull, false, true);
      // Edge contours can be thin, broken loops (a gap from glare), so size them by
      // their convex hull; filled regions are sized by their own area.
      const area = useHull ? cv.contourArea(hull) : cv.contourArea(c);
      if (area < 0.15 * imgArea) continue;
      const peri = cv.arcLength(hull, true);
      let quad = null;
      for (const eps of [0.02, 0.03, 0.045, 0.06]) {
        const approx = S.track(new cv.Mat());
        cv.approxPolyDP(hull, approx, eps * peri, true);
        if (approx.rows === 4 && cv.isContourConvex(approx)) {
          quad = [];
          for (let j = 0; j < 4; j++) quad.push([approx.data32S[2 * j], approx.data32S[2 * j + 1]]);
          break;
        }
        if (approx.rows < 4) break;
      }
      if (!quad) continue;
      const qa = NS.quadArea(quad);
      if (qa > 0.97 * imgArea || qa < 0.15 * imgArea) continue; // the photo border is not a board
      const fill = Math.min(area, qa) / Math.max(area, qa); // how well 4 corners describe the shape
      if (fill < 0.8) continue;
      // A board may run off ONE side of the photo; a shape glued to two or more
      // sides is usually the wall or ceiling leaking into the region.
      const m = 0.015;
      const sides = [quad.filter((p) => p[0] < W * m).length >= 2, quad.filter((p) => p[0] > W * (1 - m)).length >= 2,
        quad.filter((p) => p[1] < H * m).length >= 2, quad.filter((p) => p[1] > H * (1 - m)).length >= 2]
        .filter(Boolean).length;
      // A corner sitting exactly in a photo corner is the same kind of leak.
      const inPhotoCorner = quad.some((p) => (p[0] < W * m || p[0] > W * (1 - m)) && (p[1] < H * m || p[1] > H * (1 - m)));
      const penalty = (sides >= 2 || inPhotoCorner) ? 0.3 : 1;
      out.push({ quad, method, fill, area: qa, score: qa * fill * penalty });
    }
  }

  /** Hough fallback: strongest top/bottom/left/right lines -> intersections.
   *  A missing side (board runs off the photo) is replaced by the photo's border. */
  function houghQuad(cv, S, edges, W, H) {
    const lines = S.track(new cv.Mat());
    const minLen = 0.2 * Math.min(W, H);
    cv.HoughLinesP(edges, lines, 1, Math.PI / 180, 60, minLen, 15);
    const horiz = [], vert = [];
    for (let i = 0; i < lines.rows; i++) {
      const [x1, y1, x2, y2] = lines.data32S.slice(i * 4, i * 4 + 4);
      const ang = Math.abs(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const seg = { p: [x1, y1], q: [x2, y2], mx: (x1 + x2) / 2, my: (y1 + y2) / 2, len };
      if (ang < 30 || ang > 150) horiz.push(seg);
      else if (ang > 60 && ang < 120) vert.push(seg);
    }
    const pick = (arr, key, fn) => arr.reduce((b, s) => (b === null || fn(s[key], b[key]) ? s : b), null);
    let top = pick(horiz.filter((s) => s.my < H * 0.5), 'my', (a, b) => a < b);
    let bottom = pick(horiz.filter((s) => s.my >= H * 0.5), 'my', (a, b) => a > b);
    let left = pick(vert.filter((s) => s.mx < W * 0.5), 'mx', (a, b) => a < b);
    let right = pick(vert.filter((s) => s.mx >= W * 0.5), 'mx', (a, b) => a > b);
    const found = [top, bottom, left, right].filter(Boolean).length;
    if (found < 2) return null;
    top = top || { p: [0, 0], q: [W, 0] };
    bottom = bottom || { p: [0, H - 1], q: [W, H - 1] };
    left = left || { p: [0, 0], q: [0, H] };
    right = right || { p: [W - 1, 0], q: [W - 1, H] };
    const quad = [intersect(top, left), intersect(top, right), intersect(bottom, right), intersect(bottom, left)];
    if (quad.some((p) => !p || p[0] < -0.1 * W || p[0] > 1.1 * W || p[1] < -0.1 * H || p[1] > 1.1 * H)) return null;
    if (NS.quadArea(quad) < 0.15 * W * H) return null;
    return { quad, confidence: found / 4 * 0.6 };
  }

  /** Is point p inside the convex quad q (with a small tolerance in pixels)? */
  function insideQuad(p, q, tol) {
    const o = NS.orderCorners(q);
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = o[i], b = o[(i + 1) % 4];
      const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const d = cross / Math.hypot(b[0] - a[0], b[1] - a[1]); // signed distance to the edge
      if (Math.abs(d) <= tol) continue;
      const s = Math.sign(d);
      if (sign && s !== sign) return false;
      sign = s;
    }
    return true;
  }

  function intersect(a, b) {
    const [x1, y1] = a.p, [x2, y2] = a.q, [x3, y3] = b.p, [x4, y4] = b.q;
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(d) < 1e-6) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  }

  NS.detectBoard = detectBoard;
})(self.BoardCV);
