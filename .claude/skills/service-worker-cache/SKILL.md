---
name: service-worker-cache
description: Offline support: versioned caches, pre-cache, network-first app code, cache-first vendor files.
---
# Service worker cache
- `sw.js`, cache name `boardsnap-vN`: bump N when the shell list changes; `activate` deletes other versions.
- Install pre-caches the app shell + OpenCV; warms Tesseract core/model, docx, jsPDF in the background.
- Fetch: `/js/vendor/*` cache-first (immutable, pinned versions); everything else network-first with cache fallback
  (so a new deploy shows at once, and offline still works). Dedicated workers' requests go through the SW too.
- Test: smoke test sets the context offline and reloads; the vision engine must still post ready.
