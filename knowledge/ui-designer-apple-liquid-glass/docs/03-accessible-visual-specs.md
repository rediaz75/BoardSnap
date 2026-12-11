# Visual specs Sable must meet (from HIG Accessibility)

**Sources (read 2026-12-11):**
- https://developer.apple.com/design/human-interface-guidelines/accessibility

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Contrast minimums: text up to 17 pt **4.5:1**; 18 pt **3:1**; bold text **3:1**.
- Default control size on iOS/iPadOS **44×44 pt** (minimum 28×28); about **12 pt** padding around bezeled elements, about **24 pt** around elements without a bezel.
- iOS default text 17 pt, minimum 11 pt; support enlarging text to at least **200 %**.
- "Convey information with more than color alone."
- "Prefer system-defined colors" (they adapt to Increase Contrast and dark mode).

## Measured (`examples/contrast.mjs`, `../ux-designer-apple-hig/examples/a11y-check.mjs`)
- Dark text on light glass (72 % white) over a white board: 16.8:1; over a dark photo: 9.3:1. Glass at 30 % over a dark photo: **2.8:1 (fails)**.
- White text on `#4a9bff` (first dark-mode button): **2.83:1, failed axe**; `#0a5bd3` gives 6.09:1 and passes in both modes.
- Clear glass (18 %) + 35 % scrim over a white board with white text: **2.44:1 (fails)**: Apple's 35 % scrim is not enough for white text on a white board, so use the regular variant there.
