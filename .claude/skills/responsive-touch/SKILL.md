---
name: responsive-touch
description: "Phone-first layout for BoardSnap: touch targets of 44 pt, pointer events for dragging corners, safe areas, viewport units, bottom action bar, the camera input on iOS and Android."
when_to_use: "Layout or interaction work; phone QA; corner dragging bugs."
user-invocable: false
---
# responsive-touch

**Owner:** ui-designer-apple-liquid-glass · **Also used by:** ux-designer-apple-hig, qa-tester

Sources: Apple HIG Accessibility (control sizes, simple gestures); MDN Pointer events, `env(safe-area-inset-*)`, `capture`.

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`; pad bars with `env(safe-area-inset-bottom)`.
- Phone: image fills width, primary actions in a bottom glass bar within thumb reach. Laptop (≥ 900 px): image left, panel right.
- Use `100dvh`, not `100vh` (mobile toolbars).
- Corner drag: `pointerdown` → `setPointerCapture` → `pointermove` (coalesce to one rAF) → `pointerup`; `touch-action: none` on handles only, so the page still scrolls elsewhere. Show a magnifier loupe while dragging (finger hides the corner).
- Simple gestures only; no multi-finger requirements; every gesture has a button.
- Test on a real iPhone (Safari) and Android (Chrome): upload, camera via `capture`, drag corners, export download.
