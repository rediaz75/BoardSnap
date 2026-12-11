# Evaluation metrics (scope §8) and how we compute them

**Sources (read 2026-12-11):**
- ../../../PROJECT-SCOPE.md §8 (owner-approved evaluation plan)
- Levenshtein distance: standard dynamic-programming definition (implemented and self-tested in `examples/metrics.mjs`)

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Project rule (scope §8, rubric 1.4)
- Test set: ≥ 20 real whiteboard photos taken by the owner; optional 5–10 synthetic photos, **labelled synthetic everywhere**. No faces.
- Labels in `testset/labels.json`: `file`, `corners` (4 points), `text` (exact transcription), `conditions`.
- Board detection success: mean corner error **< 3 % of the image diagonal**.
- OCR word accuracy = 1 − WER (case-insensitive, punctuation stripped), reported **raw photo vs after BoardSnap clean-up**: the key result.
- CER = character Levenshtein distance / reference length, same two columns.
- Timing: median ms per stage, laptop + one phone run.
- `how-it-works.html` loads its numbers from `eval/results.json` (with the run date) and shows two failure cases.

## Measured (`node knowledge/eval-analyst/examples/metrics.mjs`)
`self-checks passed` for hand-computed answers: WER("Exam review Monday","exam review monday!") = 0 (case + punctuation ignored); one substitution of 3 words = 1/3; one deletion of 3 = 1/3; CER("cat","cut") = 1/3; a corner off by (3,4) px on a 300×400 image → mean error 1.25 px = 0.25 % of the diagonal, detected. It then prints a mini results JSON for 2 **synthetic** rows (shape only, not real results).

## Rules
Never invent numbers; every number in the paper, pitch or page comes from `eval/results.json`. A metric that has not been run says "not run yet".
