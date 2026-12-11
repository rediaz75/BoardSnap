// js/db.js (owner: indexeddb-expert). Classic script -> globalThis.BoardDB. Schema v1: migrations only by oldVersion steps.
// Rules: build every Blob BEFORE a transaction; no await inside a transaction; resolve on tx.oncomplete.
// List decision: add() stores a small `thumb` Blob (<= 320 px JPEG) so list() never has to hand out the big images.
(function () {
  'use strict';
  const DB_NAME = 'boardsnap-db', DB_VERSION = 1, THUMB_MAX = 320;
  // Tesseract.js 7 language cache (idb-keyval defaults); name measured in Chromium, see handoff.
  const TESS_DBS = ['keyval-store'];
  let dbp = null, handlers = {};

  function fail(name, message, cause) { const e = new Error(message); e.name = name; if (cause) e.cause = cause; return e; }
  function wrapErr(err) {
    const n = err && err.name;
    if (n === 'QuotaExceededError') return fail('QuotaExceededError', 'Not enough storage space. Delete old scans or export them, then try again.', err);
    if (n === 'VersionError') return fail('VersionError', 'Saved data comes from a newer BoardSnap. Reset app data to continue.', err);
    return err instanceof Error ? err : fail('DBError', String(err));
  }

  function open(opts) {
    if (opts) handlers = opts;
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) return reject(fail('DBError', 'Saving is not available in this browser.'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = req.result;
        if (e.oldVersion < 1) {
          const s = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          s.createIndex('createdAt', 'createdAt');
          db.createObjectStore('settings', { keyPath: 'key' });
        }
        // if (e.oldVersion < 2) { ... }  future steps go here, cumulative, never edit old ones
      };
      req.onblocked = () => { if (handlers.onBlocked) handlers.onBlocked('Close other BoardSnap tabs to finish updating.'); };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); dbp = null; if (handlers.onVersionChange) handlers.onVersionChange('BoardSnap was updated. Please reload.'); };
        db.onclose = () => { dbp = null; };
        resolve(db);
      };
      req.onerror = () => reject(wrapErr(req.error));
    }).catch(e => { dbp = null; throw e; });
    return dbp;
  }

  // Run one short transaction. fn(store/tx) only queues requests (no await); result read after tx completes.
  async function run(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      let tx, out;
      try { tx = db.transaction(storeName, mode); } catch (e) { return reject(wrapErr(e)); }
      tx.oncomplete = () => resolve(out ? out.value : undefined);
      tx.onerror = () => reject(wrapErr(tx.error));
      tx.onabort = () => reject(wrapErr(tx.error));
      try { out = fn(tx.objectStore(storeName), tx); } catch (e) { try { tx.abort(); } catch (_) {} reject(wrapErr(e)); }
    });
  }
  const reqVal = req => { const o = { value: undefined }; req.onsuccess = () => { o.value = req.result; }; return o; };

  async function makeThumb(blob) {
    try {
      if (!blob || typeof createImageBitmap !== 'function') return null;
      const bmp = await createImageBitmap(blob);
      const k = Math.min(1, THUMB_MAX / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      let out;
      if (typeof OffscreenCanvas === 'function') {
        const c = new OffscreenCanvas(w, h); c.getContext('2d').drawImage(bmp, 0, 0, w, h);
        out = await c.convertToBlob({ type: 'image/jpeg', quality: 0.7 });
      } else {
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
        out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.7));
      }
      if (bmp.close) bmp.close();
      return out;
    } catch (_) { return null; } // thumbnail is optional; the UI shows a placeholder
  }

  async function add(rec) {
    const r = Object.assign({}, rec); delete r.id;
    if (!r.createdAt) r.createdAt = Date.now();
    if (!r.thumb) { const t = await makeThumb(r.result); if (t) r.thumb = t; }   // before the transaction
    return run('sessions', 'readwrite', s => reqVal(s.add(r)));
  }
  async function put(rec) { if (rec == null || rec.id == null) throw fail('DBError', 'put() needs a record with an id.'); return run('sessions', 'readwrite', s => reqVal(s.put(rec))); }
  async function get(id) { return run('sessions', 'readonly', s => reqVal(s.get(id))); }
  async function remove(id) { return run('sessions', 'readwrite', s => { s.delete(id); }); }
  async function count() { return run('sessions', 'readonly', s => reqVal(s.count())); }

  async function list() {
    const items = [];
    await run('sessions', 'readonly', s => {
      s.index('createdAt').openCursor(null, 'prev').onsuccess = e => {
        const c = e.target.result; if (!c) return;
        const v = c.value; items.push({ id: v.id, name: v.name, createdAt: v.createdAt, width: v.width, height: v.height, thumb: v.thumb || null });
        c.continue();
      };
    });
    return items;
  }

  async function estimate() {
    try { if (navigator.storage && navigator.storage.estimate) { const { usage, quota } = await navigator.storage.estimate(); return { usage, quota }; } } catch (_) {}
    return null;
  }
  async function persist() {
    try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (_) {}
    return false;
  }

  function toDataURL(blob) {
    return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });
  }
  async function exportAll() {
    const all = await run('sessions', 'readonly', s => reqVal(s.getAll()));   // read first, convert after the tx
    const out = [];
    for (const r of all) {
      const o = Object.assign({}, r);
      for (const k of ['original', 'result', 'thumb']) if (o[k] instanceof Blob) o[k] = await toDataURL(o[k]);
      out.push(o);
    }
    return new Blob([JSON.stringify({ app: 'BoardSnap', version: DB_VERSION, exportedAt: new Date().toISOString(), sessions: out })], { type: 'application/json' });
  }

  function deleteDB(name) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(wrapErr(req.error));
      req.onblocked = () => { if (handlers.onBlocked) handlers.onBlocked('Close other BoardSnap tabs to finish clearing.'); };
    });
  }
  async function resetAll() {
    const deleted = [];
    if (dbp) { try { (await dbp).close(); } catch (_) {} dbp = null; }
    await deleteDB(DB_NAME); deleted.push(DB_NAME);
    for (const n of TESS_DBS) { await deleteDB(n); deleted.push(n); }
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('boardsnap')) { localStorage.removeItem(k); deleted.push('localStorage:' + k); }
    } catch (_) {}
    return { deleted };
  }

  globalThis.BoardDB = { open, add, put, get, list, remove, count, estimate, persist, exportAll, resetAll, DB_NAME, DB_VERSION };
})();
