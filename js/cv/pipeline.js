// BoardSnap computer-vision pipeline (owner: opencv-expert). Classic script: the worker loads it with
// importScripts('cv/pipeline.js') after OpenCV.js is ready. Defines self.BoardCV = { detect, warp, clean, vectorize }.
//
// Contract (M2): every function is (cv, scope, ...). Every Mat / MatVector is allocated through
// scope.track(); nothing here deletes or releases (the worker's `finally` does). `cv` is never awaited
// (it is a thenable). Pixels are copied out of the Wasm heap before returning.
//
// Parameters and why (tuned on the 2 SYNTHETIC samples only, real photos still to come; see the M2 handoff):
//   DETECT_SIDE 800   detection runs on a copy with long side 800 px: the board edge is >100 px long there,
//                     and Canny/contours cost ~4x less than at 1600. Corners are scaled back up.
//   blur 5x5          removes sensor noise / JPEG blocks before Canny (Canny's own 5x5 is fixed, ours adds to it).
//   Canny 50/150      board-vs-wall and frame-vs-board steps are > 50 grey levels; 1:3 ratio from the tutorial.
//   close 3x3         closes 1-2 px gaps in the board outline (dilate+erode, so the edge stays thin and
//                     the inner contour sits on the edge, not 1-2 px inside it as with a plain dilate).
//   approx eps 2 %    of the perimeter (tutorial value): straightens the outline into 4 vertices.
//   area > 20 %       of the image: a board photo is framed on the board; text boxes are far smaller.
//   nested >= 60 %    a framed board gives 2 quads (outer frame, inner writable area); we keep the inner one
//                     when it is at least 60 % of the outer (the frame is a thin border, never 40 % of it).
//   Hough             threshold 60 votes, minLineLength 30 % of the shorter side, maxLineGap 20 px.
//   WARP_MAX 2000     long side of the flattened board (contract); protects phone memory.
//   clean: background = morphological CLOSE on a 1/4-size copy, kernel = width/60 (odd, >= 3) at that size
//                     (~ 4x wider than a marker stroke), then a 5x5 blur to remove its blocky steps.
//   auto-levels       black point = 1st percentile, white point = 60th percentile of the divided grey image
//                     (more than half the board is empty, so the 60th percentile is board, not ink).
//   bw                adaptiveThreshold Gaussian, blockSize = width/40 (odd, 15..61) ~ one letter height,
//                     C = 15 (ink must be 15 levels below the local mean), AND an Otsu global threshold so
//                     thick strokes stay solid; then medianBlur 3 for specks; 0.4 % white margin hides frame slivers.
// M4 sliders (each is a no-op at its default, so defaults give byte-identical output to M2):
//   whiten 0..100 (50)   white point = 60th percentile + (50 - whiten) * 0.8 grey levels: 100 -> 40 levels lower
//                        (faint smudges and pale ink go white), 0 -> 40 higher (board left greyish, nothing clipped).
//   ink 0..100 (50)      color: gamma 2^((ink-50)/50) on the levelled image (100 -> gamma 2: mid-tone ink darker,
//                        white stays 255; 0 -> gamma 0.5: ink lighter). bw: adaptive C = 15 at 50, 40 at 0
//                        (only clearly dark ink), 2.5 at 100 (faint ink too; C < 0 would turn board noise black),
//                        and the Otsu cut moves (ink-50)*1.2 levels (+-60), since Otsu decides thick strokes.
//   saturation 0..200    color only: HSV S channel x saturation/100 (0 = grey ink, 200 = vivid markers).
// vectorize: ink = grey < Otsu (on the cleaned image) OR HSV S > 60 (pale colour markers lighter than Otsu).
//   Palette (<= 8) from strong ink only (255 - min channel >= 100, so anti-aliased edges don't add greys):
//   4 levels/channel bins, largest first, a bin that is a white-blend of a kept colour (residual < 56) merges
//   (40 left a 2nd navy on a blue title with a light-to-dark gradient; blue vs black is ~100 apart).
//   Each ink pixel -> the palette colour it is a blend of (least-squares a), so a red arrow touching a green
//   box stays red and the grey rim of a black letter stays black. Per colour layer: RETR_CCOMP (outer shapes +
//   holes for o, a, e), approxPolyDP eps 1.0 px (letters stay legible), regions < minArea 8 px^2 are specks.
(function (root) {
  'use strict';

  const DETECT_SIDE = 800;
  const WARP_MAX = 2000;
  const CONF = { contour: 0.9, hough: 0.6, fallback: 0.1 }; // coarse per-method score, not a probability

  const odd = (n) => { n = Math.max(1, Math.round(n)); return n % 2 ? n : n + 1; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const num = (v, def, lo, hi) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : def);

  // OpenCV.js throws a number (a pointer); turn it into a readable Error.
  function wrap(cv, fn) {
    return function (...args) {
      try { return fn(...args); }
      catch (e) {
        if (typeof e === 'number' && cv && typeof cv.exceptionFromPtr === 'function') {
          let msg = String(e);
          try { msg = cv.exceptionFromPtr(e).msg; } catch (_) { /* keep pointer text */ }
          throw new Error('OpenCV: ' + msg);
        }
        throw e;
      }
    };
  }

  function checkImageData(img) {
    if (!img || !img.data || img.width < 1 || img.height < 1 || img.data.length !== img.width * img.height * 4) {
      throw new Error('BoardCV: expected an RGBA ImageData');
    }
  }

  // Copy an RGBA Mat out of the Wasm heap into a standalone ImageData.
  function toImageData(mat) {
    const data = new Uint8ClampedArray(mat.data); // copy, not a view
    return typeof ImageData === 'function' ? new ImageData(data, mat.cols, mat.rows)
      : { data, width: mat.cols, height: mat.rows };
  }

  // TL = min(x+y), TR = min(y-x), BR = max(x+y), BL = max(y-x).
  function orderCorners(pts) {
    const pick = (f, max) => pts.reduce((a, b) => ((max ? f(b) > f(a) : f(b) < f(a)) ? b : a));
    const s = (p) => p[0] + p[1], d = (p) => p[1] - p[0];
    return [pick(s, false), pick(d, false), pick(s, true), pick(d, true)];
  }

  function polyArea(p) {
    let a = 0;
    for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
    return Math.abs(a) / 2;
  }

  function isConvexQuad(p) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
      const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (z === 0) return false;
      if (!sign) sign = Math.sign(z); else if (Math.sign(z) !== sign) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- detect
  function detect(cv, scope, imageData, opts) {
    checkImageData(imageData);
    opts = opts || {};
    const W = imageData.width, H = imageData.height;
    const k = Math.min(1, DETECT_SIDE / Math.max(W, H));
    const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));

    const src = scope.track(cv.matFromImageData(imageData));
    const small = scope.track(new cv.Mat());
    const gray = scope.track(new cv.Mat());
    const blur = scope.track(new cv.Mat());
    const edges = scope.track(new cv.Mat());
    const kernel = scope.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    if (k < 1) cv.resize(src, small, new cv.Size(w, h), 0, 0, cv.INTER_AREA); else src.copyTo(small);
    cv.cvtColor(small, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
    cv.Canny(blur, edges, 50, 150);
    cv.morphologyEx(edges, edges, cv.MORPH_CLOSE, kernel); // closes 1-2 px gaps without thickening the edge

    const minArea = 0.2 * w * h;
    let quad = null, method = 'fallback';

    if (opts.force !== 'hough') {
      const contours = scope.track(new cv.MatVector());
      const hier = scope.track(new cv.Mat());
      cv.findContours(edges, contours, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
      const cands = [];
      for (let i = 0; i < contours.size(); i++) {
        const c = scope.track(contours.get(i));
        if (cv.contourArea(c) < minArea) continue; // cheap reject before approxPolyDP
        const approx = scope.track(new cv.Mat());
        cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
        if (approx.rows !== 4 || !cv.isContourConvex(approx)) continue;
        const a = cv.contourArea(approx);
        if (a < minArea) continue;
        const d = Array.from(approx.data32S); // copy out of the heap now
        cands.push({ area: a, pts: [[d[0], d[1]], [d[2], d[3]], [d[4], d[5]], [d[6], d[7]]] });
      }
      if (cands.length) {
        const largest = cands.reduce((a, b) => (b.area > a.area ? b : a));
        // Framed board: prefer the smallest quad that still covers >= 60 % of the largest (inner writable area).
        const inner = cands.filter((c) => c.area >= 0.6 * largest.area).reduce((a, b) => (b.area < a.area ? b : a));
        quad = inner.pts; method = 'contour';
      }
    }

    if (!quad) {
      const lines = scope.track(new cv.Mat());
      const minLen = 0.3 * Math.min(w, h);
      cv.HoughLinesP(edges, lines, 1, Math.PI / 180, 60, minLen, 20);
      const L = lines.data32S ? Array.from(lines.data32S) : [];
      const hz = [], vt = [];
      for (let i = 0; i + 3 < L.length; i += 4) {
        const x1 = L[i], y1 = L[i + 1], x2 = L[i + 2], y2 = L[i + 3];
        const dx = x2 - x1, dy = y2 - y1;
        if (Math.abs(dx) > 2 * Math.abs(dy)) hz.push({ x1, y1, x2, y2, at: y1 + (dy / dx) * (w / 2 - x1) });
        else if (Math.abs(dy) > 2 * Math.abs(dx)) vt.push({ x1, y1, x2, y2, at: x1 + (dx / dy) * (h / 2 - y1) });
      }
      if (hz.length >= 2 && vt.length >= 2) {
        const ext = (arr, max) => arr.reduce((a, b) => ((max ? b.at > a.at : b.at < a.at) ? b : a));
        const top = ext(hz, false), bot = ext(hz, true), lef = ext(vt, false), rig = ext(vt, true);
        const cross = (p, q) => { // intersection of two infinite lines
          const a1 = p.y2 - p.y1, b1 = p.x1 - p.x2, c1 = a1 * p.x1 + b1 * p.y1;
          const a2 = q.y2 - q.y1, b2 = q.x1 - q.x2, c2 = a2 * q.x1 + b2 * q.y1;
          const det = a1 * b2 - a2 * b1;
          return det ? [(c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det] : null;
        };
        const pts = [cross(top, lef), cross(top, rig), cross(bot, rig), cross(bot, lef)];
        if (pts.every(Boolean) && isConvexQuad(pts) && polyArea(pts) >= minArea &&
            pts.every((p) => p[0] > -0.1 * w && p[0] < 1.1 * w && p[1] > -0.1 * h && p[1] < 1.1 * h)) {
          quad = pts; method = 'hough';
        }
      }
    }

    let corners;
    if (quad) {
      corners = orderCorners(quad).map((p) => [
        Math.min(W - 1, Math.max(0, p[0] / k)), Math.min(H - 1, Math.max(0, p[1] / k))]);
      corners = corners.map((p) => [Math.min(W - 1, Math.max(0, Math.round(p[0] * 10) / 10)),
        Math.min(H - 1, Math.max(0, Math.round(p[1] * 10) / 10))]);
    } else {
      const mx = 0.05 * W, my = 0.05 * H; // inset 5 %: the user drags the handles
      corners = [[mx, my], [W - 1 - mx, my], [W - 1 - mx, H - 1 - my], [mx, H - 1 - my]];
    }
    return { corners, method, confidence: CONF[method] };
  }

  // ---------------------------------------------------------------- warp
  function warp(cv, scope, imageData, corners) {
    checkImageData(imageData);
    if (!Array.isArray(corners) || corners.length !== 4) throw new Error('BoardCV.warp: need 4 corners TL,TR,BR,BL');
    const [tl, tr, br, bl] = corners.map((p) => [Number(p[0]), Number(p[1])]);
    if (polyArea([tl, tr, br, bl]) < 16) throw new Error('BoardCV.warp: corners enclose no area');
    let ow = Math.max(dist(tl, tr), dist(bl, br)), oh = Math.max(dist(tl, bl), dist(tr, br));
    const f = Math.min(1, WARP_MAX / Math.max(ow, oh));
    ow = Math.max(2, Math.round(ow * f)); oh = Math.max(2, Math.round(oh * f));

    const src = scope.track(cv.matFromImageData(imageData));
    const sp = scope.track(cv.matFromArray(4, 1, cv.CV_32FC2, [...tl, ...tr, ...br, ...bl]));
    const dp = scope.track(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, ow - 1, 0, ow - 1, oh - 1, 0, oh - 1]));
    const M = scope.track(cv.getPerspectiveTransform(sp, dp));
    const out = scope.track(new cv.Mat());
    cv.warpPerspective(src, out, M, new cv.Size(ow, oh), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    return toImageData(out);
  }

  // ---------------------------------------------------------------- clean
  function clean(cv, scope, imageData, params) {
    checkImageData(imageData);
    params = params || {};
    const mode = params.mode === 'bw' ? 'bw' : 'color';
    const whiten = num(params.whiten, 50, 0, 100), ink = num(params.ink, 50, 0, 100);
    const sat = num(params.saturation, 100, 0, 200);
    const W = imageData.width, H = imageData.height;

    const src = scope.track(cv.matFromImageData(imageData));
    const rgb = scope.track(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);

    // 1. Background estimate (the board without ink), on a 1/4 copy for speed.
    const q = 4;
    const sw = Math.max(1, Math.round(W / q)), sh = Math.max(1, Math.round(H / q));
    const small = scope.track(new cv.Mat());
    const bgSmall = scope.track(new cv.Mat());
    const bg = scope.track(new cv.Mat());
    const ksz = Math.max(3, odd(sw / 60));
    const kernel = scope.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(ksz, ksz)));
    cv.resize(rgb, small, new cv.Size(sw, sh), 0, 0, cv.INTER_AREA);
    cv.morphologyEx(small, bgSmall, cv.MORPH_CLOSE, kernel, new cv.Point(-1, -1), 1, cv.BORDER_REPLICATE);
    cv.GaussianBlur(bgSmall, bgSmall, new cv.Size(5, 5), 0, 0, cv.BORDER_REPLICATE);
    cv.resize(bgSmall, bg, new cv.Size(W, H), 0, 0, cv.INTER_LINEAR);

    // 2. Divide: pixel / background * 255 -> flat white board, shadow and glare gone, ink hue kept.
    const flat = scope.track(new cv.Mat());
    cv.divide(rgb, bg, flat, 255);

    // 3. Auto-levels from the grey histogram (same stretch on all channels so colours keep their hue).
    const gray = scope.track(new cv.Mat());
    cv.cvtColor(flat, gray, cv.COLOR_RGB2GRAY);
    const hist = new Uint32Array(256);
    const g = gray.data; // all Mats above are allocated; the view is used right away
    for (let i = 0; i < g.length; i++) hist[g[i]]++;
    const pct = (p) => { const n = p * g.length; let c = 0; for (let v = 0; v < 256; v++) { c += hist[v]; if (c >= n) return v; } return 255; };
    const lo = pct(0.01), hi = Math.max(lo + 16, Math.max(lo + 32, pct(0.60)) + (50 - whiten) * 0.8);
    const alpha = 255 / (hi - lo), beta = -lo * alpha;

    const out = scope.track(new cv.Mat());
    if (mode === 'color') {
      const lev = scope.track(new cv.Mat());
      flat.convertTo(lev, -1, alpha, beta); // saturates at 0 / 255
      if (ink !== 50) { // gamma via a 256-entry lookup table, same curve on R, G, B
        const gam = Math.pow(2, (ink - 50) / 50);
        const lut = scope.track(new cv.Mat(1, 256, cv.CV_8UC1));
        const t = lut.data;
        for (let v = 0; v < 256; v++) t[v] = Math.round(255 * Math.pow(v / 255, gam));
        cv.LUT(lev, lut, lev);
      }
      if (sat !== 100) {
        const hsv = scope.track(new cv.Mat());
        const ch = scope.track(new cv.MatVector());
        cv.cvtColor(lev, hsv, cv.COLOR_RGB2HSV);
        cv.split(hsv, ch);
        const S = scope.track(ch.get(1));
        S.convertTo(S, -1, sat / 100, 0);
        ch.set(1, S);
        cv.merge(ch, hsv);
        cv.cvtColor(hsv, lev, cv.COLOR_HSV2RGB);
      }
      cv.cvtColor(lev, out, cv.COLOR_RGB2RGBA);
    } else {
      const lev = scope.track(new cv.Mat());
      const bw = scope.track(new cv.Mat());
      gray.convertTo(lev, -1, alpha, beta);
      const block = Math.min(61, Math.max(15, odd(W / 40)));
      const C = Number.isFinite(params.C) ? params.C : (ink <= 50 ? 15 + (50 - ink) * 0.5 : 15 - (ink - 50) * 0.25);
      const dark = scope.track(new cv.Mat());
      cv.adaptiveThreshold(lev, bw, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, block, C);
      // Adaptive alone hollows strokes wider than ~blockSize/3 (their local mean is dark too), so a pixel
      // is also ink when it is globally dark (Otsu on the already-flattened image): AND of the white sides.
      const otsu = cv.threshold(lev, dark, 0, 255, cv.THRESH_BINARY | cv.THRESH_OTSU);
      if (ink !== 50) cv.threshold(lev, dark, Math.min(254, Math.max(1, otsu + (ink - 50) * 1.2)), 255, cv.THRESH_BINARY);
      cv.bitwise_and(bw, dark, bw);
      cv.medianBlur(bw, bw, 3);
      cv.cvtColor(bw, out, cv.COLOR_GRAY2RGBA);
    }
    // A 1-3 px sliver of the board frame survives the warp when a corner lands just outside the writable
    // area; paint a thin white margin (0.4 % of the long side, >= 2 px) so it does not show as a line.
    const m = Math.max(2, Math.round(0.004 * Math.max(W, H)));
    cv.rectangle(out, new cv.Point(0, 0), new cv.Point(W - 1, H - 1), new cv.Scalar(255, 255, 255, 255), 2 * m);
    return toImageData(out);
  }

  // ---------------------------------------------------------------- vectorize
  // A pixel c on a white board is a blend c = 255 - a*(255 - p) of marker colour p; residual of that fit.
  function blendRes(c, p) {
    const c0 = 255 - c[0], c1 = 255 - c[1], c2 = 255 - c[2], p0 = 255 - p[0], p1 = 255 - p[1], p2 = 255 - p[2];
    const a = Math.max(0, (c0 * p0 + c1 * p1 + c2 * p2) / (p0 * p0 + p1 * p1 + p2 * p2 || 1));
    return (c0 - a * p0) ** 2 + (c1 - a * p1) ** 2 + (c2 - a * p2) ** 2;
  }

  function vectorize(cv, scope, imageData, opts) {
    checkImageData(imageData);
    opts = opts || {};
    const minArea = num(opts.minArea, 8, 0, 1e9), eps = num(opts.epsilon, 1.0, 0, 50);
    const W = imageData.width, H = imageData.height, N = W * H, px = imageData.data;

    const src = scope.track(cv.matFromImageData(imageData));
    const rgb = scope.track(new cv.Mat());
    const gray = scope.track(new cv.Mat());
    const hsv = scope.track(new cv.Mat());
    const mask = scope.track(new cv.Mat());
    const satMask = scope.track(new cv.Mat());
    const lo = scope.track(new cv.Mat(1, 1, cv.CV_8UC3, new cv.Scalar(0, 61, 0)));
    const hi = scope.track(new cv.Mat(1, 1, cv.CV_8UC3, new cv.Scalar(180, 255, 255)));
    const layer = scope.track(new cv.Mat(H, W, cv.CV_8UC1));
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    cv.cvtColor(rgb, gray, cv.COLOR_RGB2GRAY);
    cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    cv.threshold(gray, mask, 0, 255, cv.THRESH_BINARY_INV | cv.THRESH_OTSU); // ink = white
    cv.inRange(hsv, lo, hi, satMask);
    cv.bitwise_or(mask, satMask, mask);
    const ink = new Uint8Array(mask.data); // copy: later allocations may detach the heap view

    // Palette from strong ink only (255 - min channel >= 100: anti-aliased edges are excluded), 4 levels/channel
    // bins, largest first; a bin that is a white-blend of a kept colour (residual < 56) is the same marker. <= 8.
    const bins = new Map();
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      if (!ink[i] || 255 - Math.min(px[j], px[j + 1], px[j + 2]) < 100) continue;
      const key = (px[j] >> 6) * 16 + (px[j + 1] >> 6) * 4 + (px[j + 2] >> 6);
      const b = bins.get(key) || bins.set(key, { w: 0, s: [0, 0, 0] }).get(key);
      b.w++; b.s[0] += px[j]; b.s[1] += px[j + 1]; b.s[2] += px[j + 2];
    }
    const pal = [];
    for (const b of [...bins.values()].sort((x, y) => y.w - x.w)) {
      const c = b.s.map((v) => Math.round(v / b.w));
      if (pal.length < 8 && pal.every((p) => blendRes(c, p) > 56 * 56)) pal.push(c);
    }
    if (!pal.length) pal.push([0, 0, 0]);

    // Every ink pixel -> the palette colour it is a blend of, so touching strokes of different colours separate.
    const lab = new Uint8Array(N).fill(255);
    const memo = new Map();
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      if (!ink[i]) continue;
      const key = (px[j] << 16) | (px[j + 1] << 8) | px[j + 2];
      let k = memo.get(key);
      if (k === undefined) {
        const c = [px[j], px[j + 1], px[j + 2]];
        k = 0; for (let q = 1; q < pal.length; q++) if (blendRes(c, pal[q]) < blendRes(c, pal[k])) k = q;
        memo.set(key, k);
      }
      lab[i] = k;
    }

    const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
    const toD = (c) => {
      const a = scope.track(new cv.Mat());
      cv.approxPolyDP(c, a, eps, true);
      const p = a.data32S; let d = 'M' + p[0] + ' ' + p[1];
      for (let i = 2; i < p.length; i += 2) d += 'L' + p[i] + ' ' + p[i + 1];
      return d + 'Z';
    };
    const body = []; let used = 0;
    for (let k = 0; k < pal.length; k++) {
      const L = layer.data; // fresh view, filled before the next allocation
      let any = false;
      for (let i = 0; i < N; i++) { const on = lab[i] === k; L[i] = on ? 255 : 0; any = any || on; }
      if (!any) continue;
      const contours = scope.track(new cv.MatVector());
      const hier = scope.track(new cv.Mat());
      cv.findContours(layer, contours, hier, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE); // outer shapes + holes
      const hd = Array.from(hier.data32S); // [next, prev, firstChild, parent] per contour
      const n0 = body.length;
      for (let i = 0; i < contours.size(); i++) {
        if (hd[4 * i + 3] !== -1) continue; // holes are added to their parent
        const c = scope.track(contours.get(i));
        if (cv.contourArea(c) < minArea) continue;
        let d = toD(c);
        for (let j = hd[4 * i + 2]; j !== -1; j = hd[4 * j]) {
          const h = scope.track(contours.get(j));
          if (cv.contourArea(h) >= minArea) d += toD(h);
        }
        body.push('<path fill="' + hex(pal[k]) + '" d="' + d + '"/>');
      }
      if (body.length > n0) used++;
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W +
      '" height="' + H + '"><rect width="' + W + '" height="' + H + '" fill="#ffffff"/><g fill-rule="evenodd">' +
      body.join('') + '</g></svg>';
    return { svg, width: W, height: H, paths: body.length, colors: used };
  }

  root.BoardCV = {
    detect: (cv, scope, img, opts) => wrap(cv, detect)(cv, scope, img, opts),
    warp: (cv, scope, img, corners) => wrap(cv, warp)(cv, scope, img, corners),
    clean: (cv, scope, img, params) => wrap(cv, clean)(cv, scope, img, params),
    vectorize: (cv, scope, img, opts) => wrap(cv, vectorize)(cv, scope, img, opts),
  };
})(typeof self !== 'undefined' ? self : globalThis);
