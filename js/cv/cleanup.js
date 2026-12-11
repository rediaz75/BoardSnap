/* Clean-up: remove shadows and glare, whiten the board, keep marker colours.
 *
 * Techniques (course labs):
 *  - Labs 01-02 Pixel arithmetic, thresholding & masks:
 *      background estimate (dilate + blur on a small copy) and per-channel
 *      division  image / background * 255  -> uneven light and glare cancel out;
 *      adaptiveThreshold (+ a global gate) -> binary ink mask.
 *  - Lab 03 Histograms & colour segmentation:
 *      calcHist -> automatic black/white points (auto-levels);
 *      HSV hue/saturation ranges -> each ink pixel labelled black/blue/red/green.
 * Output modes: 'color' (enhanced colour), 'marker' (snapped marker palette),
 *               'bw' (grayscale ink on white), 'none' (flattened photo only).
 */
'use strict';
(function (NS) {
  const CLASS = { NONE: 0, BLACK: 1, BLUE: 2, RED: 3, GREEN: 4 };
  const PALETTE = { 1: [28, 30, 36], 2: [24, 78, 196], 3: [200, 36, 44], 4: [26, 128, 64] };
  const NAMES = { 1: 'black', 2: 'blue', 3: 'red', 4: 'green' };

  /** OpenCV HSV (H 0-180, S/V 0-255) -> marker class. */
  function classify(h, s, v) {
    if (s < 70 || v < 50) return CLASS.BLACK;
    if (h <= 10 || h >= 160 || (h > 10 && h < 30)) return CLASS.RED;   // red (and orange)
    if (h >= 30 && h < 90) return CLASS.GREEN;
    return CLASS.BLUE;                                                  // blue (and purple)
  }

  function cleanup(cv, S, rgba, settings) {
    const mode = settings.mode || 'color';
    const W = rgba.cols, H = rgba.rows, N = W * H;
    const rgb = S.track(new cv.Mat());
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);

    // --- 1. Background estimate on a small copy (fast), then scale it back up.
    const f = Math.min(1, 480 / Math.max(W, H));
    const small = S.track(new cv.Mat());
    cv.resize(rgb, small, new cv.Size(Math.max(8, Math.round(W * f)), Math.max(8, Math.round(H * f))), 0, 0, cv.INTER_AREA);
    const k = NS.odd(Math.min(small.cols, small.rows) / 40, 5);
    const kernel = S.track(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(k, k)));
    const bgSmall = S.track(new cv.Mat());
    cv.dilate(small, bgSmall, kernel);                 // max filter: dark marker strokes disappear
    cv.GaussianBlur(bgSmall, bgSmall, new cv.Size(0, 0), k); // smooth lighting field
    const bg = S.track(new cv.Mat());
    cv.resize(bgSmall, bg, new cv.Size(W, H), 0, 0, cv.INTER_LINEAR);

    // --- 2. Pixel arithmetic: divide by the background (shadow & glare removal, white balance).
    const norm = S.track(new cv.Mat());
    cv.divide(rgb, bg, norm, 255);

    // --- 3. Histogram -> auto levels.
    const gray = S.track(new cv.Mat());
    cv.cvtColor(norm, gray, cv.COLOR_RGB2GRAY);
    const vec = S.track(new cv.MatVector());
    vec.push_back(gray);
    const hist = S.track(new cv.Mat());
    const noMask = S.track(new cv.Mat());
    cv.calcHist(vec, [0], noMask, hist, [256], [0, 256], false);
    const hd = hist.data32F;
    let acc = 0, black = 0, median = 255;
    let blackSet = false, medSet = false;
    for (let v = 0; v < 256; v++) {
      acc += hd[v];
      if (!blackSet && acc >= 0.01 * N) { black = v; blackSet = true; }
      if (!medSet && acc >= 0.5 * N) { median = v; medSet = true; }
    }
    black = Math.min(black, 110);
    const white = Math.max(150, Math.min(248, Math.round(median * 0.96)));
    const gamma = 1.25; // deepens mid-tone strokes a little
    const lutData = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      const x = Math.min(1, Math.max(0, (v - black) / (white - black)));
      lutData[v] = Math.round(255 * Math.pow(x, gamma));
    }
    const lut = S.track(cv.matFromArray(1, 256, cv.CV_8UC1, Array.from(lutData)));
    const levelled = S.track(new cv.Mat());
    cv.LUT(norm, lut, levelled);
    const lgray = S.track(new cv.Mat());
    cv.LUT(gray, lut, lgray);

    // --- 4. Adaptive threshold -> ink mask (plus a global "dark enough" gate).
    const block = Math.min(151, NS.odd(Math.min(W, H) / 20, 15));
    const mask = S.track(new cv.Mat());
    cv.adaptiveThreshold(lgray, mask, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, block, 10);
    const gate = S.track(new cv.Mat());
    cv.threshold(lgray, gate, 205, 255, cv.THRESH_BINARY_INV);
    cv.bitwise_and(mask, gate, mask);
    cv.medianBlur(mask, mask, 3);                       // drop salt-and-pepper specks
    // A sliver of the frame can survive the warp along the edges: clear a thin border band.
    const band = Math.max(2, Math.round(0.008 * Math.min(W, H)));
    cv.rectangle(mask, new cv.Point(0, 0), new cv.Point(W - 1, H - 1), new cv.Scalar(0), 2 * band);
    const maskD = S.track(new cv.Mat());
    const k3 = S.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    cv.dilate(mask, maskD, k3);                         // a 1-px margin keeps stroke edges smooth

    // --- 5. HSV colour segmentation of the ink.
    const hsv = S.track(new cv.Mat());
    cv.cvtColor(levelled, hsv, cv.COLOR_RGB2HSV);
    // Allocate outputs BEFORE taking typed-array views: a new Mat can grow wasm
    // memory, which detaches every view taken earlier.
    const out = S.track(new cv.Mat(H, W, cv.CV_8UC4));
    const ocr = S.track(new cv.Mat(H, W, cv.CV_8UC4));
    const od = new Uint8ClampedArray(out.data.buffer, out.data.byteOffset, out.data.length); // clamps 0..255
    const oc = ocr.data;
    const hs = hsv.data, md = maskD.data, mk = mask.data, lv = levelled.data, lg = lgray.data;
    const labels = new Uint8Array(N);
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      if (!md[i]) continue;
      const c = classify(hs[3 * i], hs[3 * i + 1], hs[3 * i + 2]);
      labels[i] = c;
      if (mk[i]) counts[c]++;
    }
    const inkPx = counts[1] + counts[2] + counts[3] + counts[4];

    // --- 6. Compose the output (masks decide white vs ink).
    const src = rgba.data;
    for (let i = 0; i < N; i++) {
      const j = 4 * i;
      const ink = md[i] !== 0;
      const g = ink ? lg[i] : 255;
      oc[j] = oc[j + 1] = oc[j + 2] = g; oc[j + 3] = 255;
      if (mode === 'none') {
        od[j] = src[j]; od[j + 1] = src[j + 1]; od[j + 2] = src[j + 2];
      } else if (!ink) {
        od[j] = od[j + 1] = od[j + 2] = 255;
      } else if (mode === 'bw') {
        od[j] = od[j + 1] = od[j + 2] = g;
      } else if (mode === 'marker') {
        const p = PALETTE[labels[i]] || PALETTE[1];
        const a = Math.min(1, Math.max(0, (255 - g) / 175)); // anti-aliased edges
        od[j] = 255 - a * (255 - p[0]); od[j + 1] = 255 - a * (255 - p[1]); od[j + 2] = 255 - a * (255 - p[2]);
      } else { // 'color': levelled colour with a saturation boost
        const r = lv[3 * i], gg = lv[3 * i + 1], b = lv[3 * i + 2];
        const l = 0.299 * r + 0.587 * gg + 0.114 * b;
        od[j] = l + (r - l) * 1.6; od[j + 1] = l + (gg - l) * 1.6; od[j + 2] = l + (b - l) * 1.6;
      }
      od[j + 3] = 255;
    }

    const inkStats = { inkPercent: Math.round(1000 * inkPx / N) / 10, colours: {} };
    for (let c = 1; c <= 4; c++) inkStats.colours[NAMES[c]] = inkPx ? Math.round(100 * counts[c] / inkPx) : 0;
    return { out, ocrRGBA: ocr, mask, labels, width: W, height: H, inkStats,
      levels: { black, white, gamma, block } };
  }

  NS.cleanup = cleanup;
  NS.PALETTE = PALETTE;
  NS.CLASS_NAMES = NAMES;
})(self.BoardCV);
