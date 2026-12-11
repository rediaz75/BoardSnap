/* Shared helpers for the OpenCV worker: Mat tracking and small geometry utils.
 * Loaded with importScripts() inside js/cv-worker.js (classic worker script). */
'use strict';
(function (root) {
  let alive = 0;

  /** A per-request scope. track() every Mat/MatVector you create (including
   *  MatVector.get(i) results); release() deletes them all, in a finally. */
  function scope() {
    const mats = [];
    return {
      track(m) { mats.push(m); alive++; return m; },
      release() {
        while (mats.length) {
          const m = mats.pop();
          try { if (!m.isDeleted || !m.isDeleted()) m.delete(); } catch (e) { /* already gone */ }
          alive--;
        }
      },
    };
  }

  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  function quadArea(q) { // shoelace
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % 4];
      s += x1 * y2 - x2 * y1;
    }
    return Math.abs(s) / 2;
  }

  /** Order 4 points as top-left, top-right, bottom-right, bottom-left. */
  function orderCorners(pts) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
    const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
    const sorted = pts.slice().sort((a, b) =>
      Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    // sorted is clockwise on screen starting near the left; rotate so TL (min x+y) is first
    let k = 0;
    for (let i = 1; i < 4; i++) if (sorted[i][0] + sorted[i][1] < sorted[k][0] + sorted[k][1]) k = i;
    return [0, 1, 2, 3].map((i) => sorted[(k + i) % 4]);
  }

  function odd(n, min) { n = Math.max(min || 1, Math.round(n)); return n % 2 ? n : n + 1; }

  root.BoardCV = {
    scope, dist, quadArea, orderCorners, odd,
    matsAlive: () => alive,
    loadMs: 0,
  };
})(self);
