---
name: accessibility
description: "Accessibility for BoardSnap: labels, aria-live status, keyboard-operable corner handles, 4.5:1 contrast including on glass, 44 pt targets, 200% text, reduced motion and transparency, no colour-only meaning, no auto-dismissing critical messages."
when_to_use: "Building or reviewing any UI; QA of keyboard and screen-reader use."
user-invocable: false
---
# accessibility

**Owner:** ux-designer-apple-hig · **Also used by:** ui-designer-apple-liquid-glass, qa-tester

Sources: Apple HIG Accessibility (contrast table, control sizes, larger text); `docs/09-apple-design.md` §3.

## Checklist (Wren owns, Sable builds, QA verifies)
- [ ] Contrast ≥ **4.5:1** for text ≤ 17 pt, ≥ 3:1 for 18 pt+ or bold, **measured on glass over a bright white board** (worst case).
- [ ] Targets ≥ **44×44 CSS px**; ~12 px spacing between bezeled controls. Corner handles have a 44 px hit area.
- [ ] Body 17 px in `rem`; layout works at **200%** zoom.
- [ ] Every control has a visible label or `aria-label`; icons have text alternatives.
- [ ] Status line `role="status"` / `aria-live="polite"`; errors `role="alert"`.
- [ ] Full keyboard path: Tab order follows the flow; visible `:focus-visible` ring; corner handle = focusable, arrows move 1 px, Shift+arrows 10 px, Enter applies.
- [ ] Every gesture has a button alternative (drag corners ↔ "Reset corners", keyboard).
- [ ] Meaning never by colour alone (low-confidence words: underline + tooltip, not only red).
- [ ] `prefers-reduced-motion` and `prefers-reduced-transparency` respected.
- [ ] No time-boxed UI holding important info; toasts ≥ 6 s and repeated in the status line.
- [ ] Images have `alt` (before/after, samples); the OCR text is real text.
