---
name: apple-liquid-glass-ui
description: "Apple Liquid Glass look in plain CSS for BoardSnap: glass only on the control layer, regular and clear variants with backdrop-filter, dimming over photos, solid fallbacks, reduced-transparency and reduced-motion, system fonts, restrained colour."
when_to_use: "Styling index.html, how-it-works.html or css/style.css; designing toolbars, sheets and buttons."
user-invocable: false
---
# apple-liquid-glass-ui

**Owner:** ui-designer-apple-liquid-glass · **Also used by:** ux-designer-apple-hig

Sources: Apple Adopting Liquid Glass, HIG Materials; `docs/09-apple-design.md` §1.

## Principles (official)
- Liquid Glass is a functional layer for **controls and navigation** that floats above content. **Never on the content layer** (the board image, the text). Use sparingly.
- *Regular* variant: blur + luminosity adjust, for most controls. *Clear*: very translucent, for controls over photos; add a ~35% dark dimming layer over bright content.
- Keep focus on content; colour in controls is judicious; standard icons, predictable placement.

## CSS tokens (Sable)
```css
:root{ --glass: rgba(255,255,255,.62); --glass-clear: rgba(255,255,255,.18); --scrim: rgba(0,0,0,.35);
  --stroke: rgba(255,255,255,.55); --radius: 22px; --blur: blur(20px) saturate(180%);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
.glass{ background: var(--glass); backdrop-filter: var(--blur); -webkit-backdrop-filter: var(--blur);
  border:1px solid var(--stroke); border-radius: var(--radius); box-shadow: 0 8px 32px rgba(0,0,0,.12); }
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))){ .glass{ background: #f2f2f7; } }
@media (prefers-reduced-transparency: reduce){ .glass{ background:#f2f2f7; backdrop-filter:none; } }
@media (prefers-reduced-motion: reduce){ *{ animation:none!important; transition:none!important; } }
@media (prefers-color-scheme: dark){ :root{ --glass: rgba(28,28,30,.62); --stroke: rgba(255,255,255,.12); } }
```
- Accent: one system-like blue for primary actions; red only for destructive.
- Motion: short (200–300 ms) ease-out; glass bars slide/fade, content does not bounce.
- No Apple logos, SF Symbols files or trademarks: use our own simple SVG icons.
