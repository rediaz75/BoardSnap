// Worked example of mat-cleanup: an error in the middle of the pipeline still frees every Mat because release()
// runs in `finally`. Counter-example without the scope shows the leak. Run: node knowledge/opencv-expert/examples/scope-finally.mjs
import { loadOpenCV } from '../../_tools/load-opencv-node.mjs';
await loadOpenCV(); const cv = globalThis.cv;
let matsAlive = 0;
const scope = () => { const l = []; return { track(m){ l.push(m); matsAlive++; return m; },
  release(){ while (l.length) { const m = l.pop(); if (!m.isDeleted()) m.delete(); matsAlive--; } } }; };
function pipeline(s, badKsize) {
  const src = s.track(new cv.Mat(400, 400, cv.CV_8UC4, new cv.Scalar(255, 255, 255, 255)));
  const gray = s.track(new cv.Mat()), blur = s.track(new cv.Mat());
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
  cv.GaussianBlur(gray, blur, new cv.Size(badKsize, badKsize), 0);   // even ksize → OpenCV throws
  return blur.rows;
}
const s = scope();
try { pipeline(s, 4); } catch (e) { // opencv.js throws a NUMBER (a pointer into the Wasm heap); cv.exceptionFromPtr(ptr).msg gives the real message
  console.log('pipeline threw (as expected):', typeof e === 'number' ? cv.exceptionFromPtr(e).msg.split('error: ')[1] : e.message); }
finally { s.release(); }
console.log('with track()/release() in finally -> matsAlive', matsAlive);
// counter-example: no scope, the throw skips the deletes
let leaked = 0; const before = [];
try { const a = new cv.Mat(400, 400, cv.CV_8UC4); before.push(a); leaked++; const b = new cv.Mat(); before.push(b); leaked++;
  cv.GaussianBlur(a, b, new cv.Size(4, 4), 0); a.delete(); b.delete(); leaked -= 2; } catch {}
console.log('without a scope -> Mats left undeleted:', before.filter(m => !m.isDeleted()).length);
before.forEach(m => m.isDeleted() || m.delete());
process.exit(matsAlive === 0 ? 0 : 1);
