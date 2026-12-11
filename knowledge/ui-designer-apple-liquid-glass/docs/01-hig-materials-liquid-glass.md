# Apple HIG: Materials and Liquid Glass

**Sources (read 2026-12-11):**
- https://developer.apple.com/design/human-interface-guidelines/materials
- https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official (HIG Materials)
- Liquid Glass forms "a distinct functional layer for controls and navigation elements" that floats above the content layer.
- "**Don't use Liquid Glass in the content layer.** Liquid Glass works best when it provides a clear distinction between interactive elements and content"; in the content layer it gives "a confusing visual hierarchy". Use standard materials there instead.
- "**Use Liquid Glass effects sparingly.**" It "seeks to bring attention to the underlying content"; overuse distracts.
- "**Only use clear Liquid Glass for components that appear over visually rich backgrounds.**" Two variants: `regular` and `clear`. "If the underlying content is bright, consider adding a dark dimming layer of 35% opacity"; if it is dark enough, no dimming layer is needed.
- "Choose materials and effects based on semantic meaning", not on the colour they seem to give.
- "Help ensure legibility by using vibrant colors on top of materials."
- "Thicker materials, which are more opaque, can provide better contrast for text"; "thinner materials … help people retain their context".
- Standard materials: `ultraThin`, `thin`, `regular` (overlay views that partially obscure content), `thick`.

## Official (Adopting Liquid Glass overview)
Keep the most important content in focus; be judicious with colour in controls; use standard iconography and predictable placement of actions.

## Project rule (web translation)
Board image = content layer, never glass. Glass = top bar, bottom action bar, sheets: `backdrop-filter: blur(20px) saturate(180%)` + semi-opaque fill + 1 px light stroke; solid fill when `backdrop-filter` is unsupported or `prefers-reduced-transparency: reduce`. We recreate the look in CSS; no Apple assets or SF Symbols files.
