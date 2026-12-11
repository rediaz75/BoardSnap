/* IndexedDB wrapper: "IndexedDB remembers what the tab forgets."
 * DB boardsnap-db v1
 *   sessions (keyPath id, autoIncrement, index createdAt):
 *     { id, createdAt, updatedAt, title, originalBlob, cleanedBlob, thumbBlob,
 *       corners:[[x,y]x4] (normalized), settings:{...},
 *       ocr:{ text, editedText, words, lines, meanConf, lang, ms, width, height } | null,
 *       timings:{...}, detect:{ method, confidence } }
 *   settings (keyPath key): { key, value }
 * Everything stays on this device. Reset deletes the database, Tesseract's cached
 * language data and the Service Worker caches. */

const DB_NAME = 'boardsnap-db';
const DB_VERSION = 1;
let dbPromise = null;
let dbHandle = null;

export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('sessions')) {
          const s = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          s.createIndex('createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      req.onsuccess = () => {
        dbHandle = req.result;
        dbHandle.onversionchange = () => { dbHandle.close(); dbHandle = null; dbPromise = null; };
        resolve(dbHandle);
      };
      req.onerror = () => { dbPromise = null; reject(req.error); };
      req.onblocked = () => console.warn('IndexedDB open blocked');
    });
  }
  return dbPromise;
}

function tx(store, mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('transaction aborted'));
  }));
}

const p = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

export function addSession(session) {
  const now = Date.now();
  return tx('sessions', 'readwrite', (s) => p(s.add({ ...session, createdAt: now, updatedAt: now })));
}

/** Merge `patch` into an existing session (read and write in ONE transaction). */
export function updateSession(id, patch) {
  return tx('sessions', 'readwrite', async (s) => {
    const cur = await p(s.get(id));
    if (!cur) return false;
    await p(s.put({ ...cur, ...patch, id, updatedAt: Date.now() }));
    return true;
  });
}

export function getSession(id) { return tx('sessions', 'readonly', (s) => p(s.get(id))); }
export function deleteSession(id) { return tx('sessions', 'readwrite', (s) => p(s.delete(id))); }

/** Newest first, via the createdAt index. Returns light records (no full-size blobs). */
export function listSessions() {
  return tx('sessions', 'readonly', (s) => new Promise((resolve, reject) => {
    const out = [];
    const req = s.index('createdAt').openCursor(null, 'prev');
    req.onsuccess = () => {
      const c = req.result;
      if (!c) { resolve(out); return; }
      const v = c.value;
      out.push({ id: v.id, title: v.title, createdAt: v.createdAt, updatedAt: v.updatedAt, thumbBlob: v.thumbBlob,
        words: v.ocr && v.ocr.words ? v.ocr.words.length : 0, meanConf: v.ocr ? v.ocr.meanConf : null });
      c.continue();
    };
    req.onerror = () => reject(req.error);
  }));
}

export function getSetting(key, fallback) {
  return tx('settings', 'readonly', (s) => p(s.get(key))).then((r) => (r ? r.value : fallback), () => fallback);
}
export function setSetting(key, value) { return tx('settings', 'readwrite', (s) => p(s.put({ key, value }))); }

/** Export the whole history as one JSON file (images as base64 data URLs). */
export async function exportHistory() {
  const db = await openDB();
  const all = await new Promise((resolve, reject) => {
    const req = db.transaction('sessions').objectStore('sessions').getAll();
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  const toUrl = (b) => (b ? new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }) : null);
  const sessions = [];
  for (const s of all) {
    sessions.push({ ...s, originalBlob: await toUrl(s.originalBlob), cleanedBlob: await toUrl(s.cleanedBlob), thumbBlob: await toUrl(s.thumbBlob) });
  }
  return new Blob([JSON.stringify({ app: 'BoardSnap', version: 1, exportedAt: new Date().toISOString(), sessions })], { type: 'application/json' });
}

/** Import a file made by exportHistory(). Returns the number of sessions added. */
export async function importHistory(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'BoardSnap' || !Array.isArray(data.sessions)) throw new Error('Not a BoardSnap history file');
  const fromUrl = async (u) => (u ? (await fetch(u)).blob() : null);
  let n = 0;
  for (const s of data.sessions) {
    const rec = { ...s, originalBlob: await fromUrl(s.originalBlob), cleanedBlob: await fromUrl(s.cleanedBlob), thumbBlob: await fromUrl(s.thumbBlob) };
    delete rec.id;
    await tx('sessions', 'readwrite', (st) => p(st.add(rec)));
    n++;
  }
  return n;
}

function deleteDatabase(name) {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve(true);
    req.onerror = () => resolve(false);
    req.onblocked = () => resolve(false);
  });
}

/** Reset app data: close OUR connection first (or deleteDatabase is blocked),
 *  delete our DB, Tesseract's cached language data, and the Service Worker caches. */
export async function resetAll(extraDbNames = []) {
  if (dbHandle) { dbHandle.close(); dbHandle = null; }
  dbPromise = null;
  const results = { db: await deleteDatabase(DB_NAME) };
  for (const n of extraDbNames) results[n] = await deleteDatabase(n);
  if (self.caches) {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    results.caches = keys.length;
  }
  return results;
}
