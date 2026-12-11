---
name: storage-quota
description: "Storage limits for BoardSnap: navigator.storage.estimate and persist, QuotaExceededError handling, browser eviction rules, and why export is the real backup."
when_to_use: "Saving big images; showing storage used; designing history or help text about data loss."
user-invocable: false
---
# storage-quota

**Owner:** indexeddb-expert · **Also used by:** pwa-offline-expert, ux-designer-apple-hig

Source: MDN Storage quotas and eviction criteria; `docs/03-indexeddb.md` §5.

- Best-effort by default. Chrome: origin up to 60% of disk; Firefox best-effort min(10% disk, 10 GiB); Safari ~60% but evicts script data after **7 days** without user interaction.
- Eviction removes **all** origin data at once (IndexedDB + Cache Storage). Private windows lose it at close.
- `navigator.storage.persist()` after the first saved scan (no prompt in Chrome/Safari; granted by engagement).
- `const {usage, quota} = await navigator.storage.estimate()` → "Storage used: 42 MB of 2.1 GB" in History.
- Catch `QuotaExceededError` → offer to delete old scans; never lose the current scan silently.
- Copy: "Your scans live only in this browser. Export the ones you need; refresh-safe is not a backup."
