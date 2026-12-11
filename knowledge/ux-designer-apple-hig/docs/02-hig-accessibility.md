# Apple HIG: Accessibility

**Sources (read 2026-12-11):**
- https://developer.apple.com/design/human-interface-guidelines/accessibility

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- "Support larger text sizes": enlarge text by at least **200 %**; iOS default 17 pt, minimum 11 pt; thin weights need larger sizes.
- "Strive to meet color contrast minimum standards": up to 17 pt **4.5:1**, 18 pt **3:1**, bold **3:1** (WCAG and APCA cited).
- "Prefer system-defined colors"; "Convey information with more than color alone" (red-green and blue-orange pairs are hard for colour-blind users).
- "Describe your app's interface and content for VoiceOver."
- "Offer sufficiently sized controls": iOS 44×44 pt default, 28×28 minimum; "Consider spacing between controls as important as size": ~12 pt around bezeled, ~24 pt around borderless elements.
- "Support simple gestures for common interactions" and "Offer alternatives to gestures" (an on-screen way to do the same thing).
- "Let people use the keyboard alone to navigate and interact with your app"; label elements for Voice Control.
- "Minimize use of time-boxed interface elements": prefer dismissing views with an explicit action.

## Measured (`examples/a11y-check.mjs`)
axe-core 4.14.1 (WCAG 2 A/AA rules) on Sable's toolbar: 0 violations in light, dark and reduced-motion runs after the button fix; 0 targets under 44 px; corner handle moves by keyboard (Shift+→ = 10 px, ↓ = 1 px).
