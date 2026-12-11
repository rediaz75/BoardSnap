# ui-designer: knowledge notes
Pages, controls, accessibility.

## Notes
44 px touch targets, labels on every control, aria-live status, corner handles focusable with arrow keys (Shift = 10 px), dialogs via <dialog>.

## Sources
- [WCAG 2.2 contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [WAI-ARIA slider pattern (corner handles)](https://www.w3.org/WAI/ARIA/apg/patterns/slider/)
- [prefers-reduced-motion (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- [HTML capture attribute (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture)

## Runnable example
```bash
node tests/serve.mjs 8080
```
