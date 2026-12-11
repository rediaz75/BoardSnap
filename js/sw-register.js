// js/sw-register.js (owner: pwa-offline-expert). Classic script. globalThis.BoardSW = { register(onUpdate), resetCaches() }.
// Never reloads the page itself: onUpdate(applyFn) is called when a new version is waiting; the app shows "A new version
// is ready. Reload" and calls applyFn() on click (posts skip-waiting; the page reloads once the new worker takes control).
(function () {
  let reg = null, reloading = false;
  const ok = () => 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  async function register(onUpdate = () => {}) {
    if (!ok()) return null;
    const hadController = !!navigator.serviceWorker.controller;
    const apply = () => { const w = reg && reg.waiting; if (w) w.postMessage({ type: 'skip-waiting' }); };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;       // first install claims the page: not an update, no reload
      reloading = true; location.reload();           // only reached after the user clicked Reload (skip-waiting)
    });
    try { reg = await navigator.serviceWorker.register('sw.js'); } catch (e) { console.warn('[sw] register failed', e); return null; }
    const announce = () => { if (reg.waiting && navigator.serviceWorker.controller) onUpdate(apply); };
    announce();
    reg.addEventListener('updatefound', () => {
      const n = reg.installing;
      if (n) n.addEventListener('statechange', () => { if (n.state === 'installed') announce(); });
    });
    return reg;
  }

  async function resetCaches() {
    if ('caches' in globalThis) for (const k of await caches.keys()) if (k.startsWith('boardsnap-')) await caches.delete(k);
    if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  }

  globalThis.BoardSW = { register, resetCaches };
})();
