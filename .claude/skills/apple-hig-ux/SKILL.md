---
name: apple-hig-ux
description: "Apple Human Interface Guidelines applied to a one-task web tool: clarity, deference to content, in-context feedback, progressive disclosure of the editor, empty, loading and error states, warnings before data loss, plain microcopy."
when_to_use: "Designing flows, states and copy; reviewing a screen; writing the How-it-works or pitch story."
user-invocable: false
---
# apple-hig-ux

**Owner:** ux-designer-apple-hig · **Also used by:** ui-designer-apple-liquid-glass, pitch-and-paper-writer

Sources: Apple HIG Feedback, Liquid Glass overview; `docs/09-apple-design.md` §2; `docs/00-use-case-boardsnap.md`.

## Flow (Jonathan's ~20 minutes → under a minute)
Take/choose photo → corners found (adjust if needed) → flattened + cleaned (before/after) → Read text → edit → Export / Save. One primary action per screen; the editor sliders sit behind "Adjust".

## Feedback (official HIG)
- Status **in the interface**, near the thing it describes ("Finding the board…", "Reading text… 42%"), not in alerts.
- Alerts only for critical, actionable info. **Warn before** unexpected, irreversible data loss (delete, Reset).
- Confirm significant completions ("Saved to History", "PDF downloaded").
- When something can't run, say **why** and what to do ("Loading OpenCV… 3.2 MB", "Camera blocked: allow it in the address bar, or choose a photo").
- More than one channel: text + icon/colour.

## States to design for every screen
Empty (first visit: what BoardSnap does + Try a sample) · Loading (progress + time) · Success · Error (plain cause + next step) · Offline (works; says so) · No board found (drag the corners).

## Microcopy
Short, active, no jargon on the main path ("Flatten", "Read text"); technique names live on How-it-works.
