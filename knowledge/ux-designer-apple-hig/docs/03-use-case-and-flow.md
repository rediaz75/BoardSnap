# Jonathan's flow (project source)

**Sources (read 2026-12-11):**
- ../../../docs/00-use-case-boardsnap.md (project research)
- ../../../PROJECT-SCOPE.md §3–4 (owner-approved scope)

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Project facts (owner, 2026-12-11)
- Named user: **Jonathan**, who spends about **20 minutes** re-typing board notes after class. Any other number about him must come from the owner.
- Flow: take/choose photo → corners found (drag to fix) → flattened + cleaned (before/after) → Read text → edit → Export / Save to History.

## Design goals that follow
- One primary action per screen; editor sliders behind "Adjust" (progressive disclosure).
- The board image stays the hero (content layer); controls float on glass.
- Every screen designed in five states: empty, loading, success, error, offline.
