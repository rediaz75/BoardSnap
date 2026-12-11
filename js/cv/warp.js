/* Perspective flatten (Lab 11: alignment & transforms).
 * getPerspectiveTransform maps the 4 board corners to a straight-on rectangle;
 * warpPerspective resamples every pixel through that 3x3 homography. */
'use strict';
(function (NS) {
  function warp(cv, S, src, corners, maxSide) {
    const [tl, tr, br, bl] = corners;
    let w = Math.max(NS.dist(tl, tr), NS.dist(bl, br));
    let h = Math.max(NS.dist(tl, bl), NS.dist(tr, br));
    const k = Math.min(1, maxSide / Math.max(w, h));
    w = Math.max(16, Math.round(w * k));
    h = Math.max(16, Math.round(h * k));
    const srcPts = S.track(cv.matFromArray(4, 1, cv.CV_32FC2, [].concat(tl, tr, br, bl)));
    const dstPts = S.track(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, w - 1, 0, w - 1, h - 1, 0, h - 1]));
    const M = S.track(cv.getPerspectiveTransform(srcPts, dstPts));
    const dst = S.track(new cv.Mat());
    cv.warpPerspective(src, dst, M, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());
    return dst; // RGBA
  }

  /** Rotate by 0/90/180/270 degrees (clockwise). Returns a new tracked Mat (or src for 0). */
  function rotateOnly(cv, S, src, deg) {
    deg = ((deg % 360) + 360) % 360;
    if (!deg) return src;
    const code = { 90: cv.ROTATE_90_CLOCKWISE, 180: cv.ROTATE_180, 270: cv.ROTATE_90_COUNTERCLOCKWISE }[deg];
    const dst = S.track(new cv.Mat());
    cv.rotate(src, dst, code);
    return dst;
  }

  NS.warp = warp;
  NS.rotateOnly = rotateOnly;
})(self.BoardCV);
