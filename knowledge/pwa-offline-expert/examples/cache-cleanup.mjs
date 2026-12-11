// Worked example: the activate-step rule "delete only OUR old caches", as a pure function with self-checks.
// Same rule as sw-demo/sw.js: keep the current APP and VENDOR caches; never touch caches another app on the origin made.
// Run: node knowledge/pwa-offline-expert/examples/cache-cleanup.mjs
import assert from 'node:assert/strict';
export const cachesToDelete = (keys, keep, prefix = 'boardsnap-') => keys.filter(k => k.startsWith(prefix) && !keep.includes(k));
const keep = ['boardsnap-app-v3', 'boardsnap-vendor-v2'];
assert.deepEqual(cachesToDelete(['boardsnap-app-v2', 'boardsnap-app-v3', 'boardsnap-vendor-v1', 'boardsnap-vendor-v2', 'other-app-cache'], keep),
  ['boardsnap-app-v2', 'boardsnap-vendor-v1']);                 // old versions go, current stay, other apps' caches untouched
assert.deepEqual(cachesToDelete([], keep), []);                 // first install: nothing to delete
assert.deepEqual(cachesToDelete(keep, keep), []);               // re-activation of the same version: no-op
// Bumping only the app version must keep the big vendor cache (opencv.js ~10.9 MB) so a code deploy doesn't re-download it.
assert.deepEqual(cachesToDelete(['boardsnap-app-v3', 'boardsnap-vendor-v2'], ['boardsnap-app-v4', 'boardsnap-vendor-v2']), ['boardsnap-app-v3']);
console.log('PASS  cache cleanup rule: 4 cases');
