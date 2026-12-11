/* SVG export: the worker traces the ink mask into paths (Lab 05 contours);
 * this file only wraps the string as a file. One <g> layer per marker colour. */
export function svgBlob(svgText) {
  return new Blob([svgText], { type: 'image/svg+xml' });
}
