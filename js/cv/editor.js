/* Mini editor: manual fine-tuning applied after the automatic clean-up.
 *
 * Techniques (course labs):
 *  - Lab 10 Image restoration: denoise with an edge-preserving bilateral filter
 *    (this OpenCV.js build has no fastNlMeans; bilateral keeps stroke edges sharp).
 *  - Lab 08 Filtering: Gaussian blur; sharpen with an unsharp mask
 *    (image + amount * (image - blurred)).
 *  - Labs 01-02 Pixel arithmetic: levels (black/white/gamma), brightness and
 *    contrast folded into one 256-entry lookup table (cv.LUT); saturation scaling.
 */
'use strict';
(function (NS) {
  const DEFAULTS = { brightness: 0, contrast: 0, saturation: 100, black: 0, white: 255, gamma: 1,
    sharpen: 0, blur: 0, denoise: 0, rotate: 0 };

  function isIdentity(s) {
    for (const k of ['brightness', 'contrast', 'saturation', 'black', 'white', 'gamma', 'sharpen', 'blur', 'denoise']) {
      if (Number(s[k] ?? DEFAULTS[k]) !== DEFAULTS[k]) return false;
    }
    return true;
  }

  function applyEditor(cv, S, rgba, settings) {
    const s = Object.assign({}, DEFAULTS, settings || {});
    if (isIdentity(s)) return NS.rotateOnly(cv, S, rgba, s.rotate);

    let rgb = S.track(new cv.Mat());
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);

    if (s.denoise > 0) {
      const d = S.track(new cv.Mat());
      cv.bilateralFilter(rgb, d, 7, 25 * s.denoise, 5 * s.denoise, cv.BORDER_DEFAULT);
      rgb = d;
    }
    if (s.blur > 0) {
      const d = S.track(new cv.Mat());
      cv.GaussianBlur(rgb, d, new cv.Size(0, 0), Number(s.blur));
      rgb = d;
    }
    if (s.sharpen > 0) {
      const blurred = S.track(new cv.Mat());
      cv.GaussianBlur(rgb, blurred, new cv.Size(0, 0), 2);
      const d = S.track(new cv.Mat());
      const a = Number(s.sharpen);
      cv.addWeighted(rgb, 1 + a, blurred, -a, 0, d); // unsharp mask
      rgb = d;
    }

    // levels + brightness + contrast -> one lookup table
    const c = Number(s.contrast) * 2.55;
    const cf = (259 * (c + 255)) / (255 * (259 - c));
    const bl = Number(s.black), wh = Math.max(bl + 1, Number(s.white)), g = Number(s.gamma);
    const lut = new Array(256);
    for (let v = 0; v < 256; v++) {
      let x = Math.min(1, Math.max(0, (v - bl) / (wh - bl)));
      x = 255 * Math.pow(x, 1 / g);
      x = (x - 128) * cf + 128 + Number(s.brightness) * 1.28;
      lut[v] = Math.min(255, Math.max(0, Math.round(x)));
    }
    const lutMat = S.track(cv.matFromArray(1, 256, cv.CV_8UC1, lut));
    const leveled = S.track(new cv.Mat());
    cv.LUT(rgb, lutMat, leveled);
    rgb = leveled;

    if (Number(s.saturation) !== 100) {
      const k = Number(s.saturation) / 100;
      const d = rgb.data;
      const v = new Uint8ClampedArray(d.buffer, d.byteOffset, d.length);
      for (let i = 0; i < v.length; i += 3) {
        const l = 0.299 * v[i] + 0.587 * v[i + 1] + 0.114 * v[i + 2];
        v[i] = l + (v[i] - l) * k; v[i + 1] = l + (v[i + 1] - l) * k; v[i + 2] = l + (v[i + 2] - l) * k;
      }
    }
    const outRGBA = S.track(new cv.Mat());
    cv.cvtColor(rgb, outRGBA, cv.COLOR_RGB2RGBA);
    return NS.rotateOnly(cv, S, outRGBA, s.rotate);
  }

  NS.applyEditor = applyEditor;
  NS.EDITOR_DEFAULTS = DEFAULTS;
})(self.BoardCV);
