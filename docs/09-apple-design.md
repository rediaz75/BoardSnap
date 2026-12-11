# 09 · Apple design: Liquid Glass, HIG feedback and accessibility

Labels as in doc 06. Sources: Apple [Liquid Glass overview](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), HIG [Materials](https://developer.apple.com/design/human-interface-guidelines/materials), HIG [Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), HIG [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).

BoardSnap is a web app, not native iOS. **Project rule:** we borrow Apple's *principles* and recreate the look with CSS; we don't copy Apple assets, SF Symbols or trademarks.

## 1. Liquid Glass (materials)
**Official:**
- Liquid Glass is "a distinct functional layer for controls and navigation elements" that "floats above the content layer".
- **Don't use Liquid Glass in the content layer.** Use it sparingly, for the most important functional elements.
- Two variants: **regular** (blurs and adjusts luminosity, keeps text legible; most components) and **clear** (very translucent, for controls over photos/media). Over bright content, clear glass needs a dimming layer (Apple: ~35% dark).
- Use vibrant colours on top of materials; watch contrast. Standard materials (ultra-thin, thin, regular, thick) give more or less separation.
- Overview principles: keep focus on the content; be judicious with colour in controls; standard icons and predictable placement.

**Project rules (Sable):**
- The board image is **content**: no glass on it, ever.
- Glass only for the toolbar, the bottom action bar and sheets: `backdrop-filter: blur(20px) saturate(180%)` with a semi-opaque fill, 1px light border, large radius. Over the photo use the "clear" look plus a dark scrim.
- `@supports not (backdrop-filter: blur(1px))` → solid fill. `prefers-reduced-transparency: reduce` → solid fill. `prefers-reduced-motion: reduce` → no springy animations.
- Light and dark (`prefers-color-scheme`), system font stack (`-apple-system, system-ui, …`).

## 2. Feedback
**Official (HIG Feedback):**
- Make feedback accessible: more than one channel (text + icon/colour + optional sound/haptic).
- Put status feedback in the interface, near what it refers to, not in alerts.
- Use alerts only for critical, actionable information.
- **Warn before** an unexpected, irreversible loss of data.
- Confirm significant completions; when a command can't run, say why.

**Project rules (Wren):**
- Inline status line for each stage ("Finding the board…", "Reading text… 42%") + per-stage timings.
- Confirm dialog only for delete-scan and Reset app data, with the exact consequence.
- Disabled buttons explain why (e.g. "Loading OpenCV… 3.2 MB").
- Toast after export/save ("Saved to History").

## 3. Accessibility
**Official (HIG Accessibility):**
- Text should enlarge to at least **200%**; iOS default body 17 pt, minimum 11 pt.
- Contrast minimums: text up to 17 pt **4.5:1**; 18 pt+ or bold **3:1** (WCAG-based).
- Don't convey information with colour alone (add shapes, icons, text).
- Controls: default **44×44 pt** on iOS (minimum 28×28); spacing ~12 pt around bezeled controls, ~24 pt around borderless ones.
- Simple gestures for common actions, and an on-screen alternative to every gesture.
- Full keyboard navigation; label everything for VoiceOver / Voice Control.
- Avoid time-boxed UI that auto-dismisses; prefer explicit dismissal.

**Project rules (Wren checks, Sable builds):**
- Body 17px, `rem` units, works at 200% zoom. Hit targets ≥ 44×44 CSS px; corner handles have a 44px invisible hit area.
- Contrast checked on both glass variants over a bright white board (worst case).
- Corner handles: drag **and** keyboard (Tab to a handle, arrow keys move it, Shift = 10px).
- Every control has a visible label or `aria-label`; status line is `aria-live="polite"`; errors `role="alert"`.
- Toasts stay until dismissed or 6s+ and never hold the only copy of important info.
