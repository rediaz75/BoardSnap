---
name: rubric-check
description: "Walk the CAI 2840 300-point rubric and the submission checklist (PROJECT-SCOPE.md section 16) item by item with evidence for each."
when_to_use: "End of each milestone; before submitting; when asked whether a rubric item is met."
---
# rubric-check

**Owner:** qa-tester · **Also used by:** orchestrator, pitch-and-paper-writer

Source: `PROJECT-SCOPE.md` §16 (rubric, checklist), §11 (acceptance criteria).

## How
For each row print `PASS / FAIL / NOT YET` + the evidence (file:line, URL, command output). No evidence → not PASS.

| Part | Item | Pts | Evidence to look for |
|---|---|---|---|
| App | Real problem, named user | 20 | README names Jonathan + ~20 min re-typing |
| App | ≥3 techniques, ≥2 groups, real work | 50 | README technique table → files in `js/cv/`; each changes the output |
| App | Own photo / upload / webcam | 20 | upload, `capture`, getUserMedia work on laptop + phone |
| App | How-it-works: 20-image set, score, 2 failures | 25 | `how-it-works.html` reads `eval/results.json`; n ≥ 20 |
| App | Netlify, first try, laptop + phone | 20 | live smoke test passes; phone check logged |
| App | Public repo + complete README | 15 | README: user, techniques+files, run, results, AI use |
| Paper | 6 sections, 2 pages, format, citations | 75 | `deliverables/paper/paper.pdf` page count = 2 (+refs) |
| Pitch | 10 slides, 6:30–7:30, demo, ask | 75 | `deliverables/pitch/` slides PDF, timed script |

Checklist: private-window + phone test · public repo · How-it-works score + 2 failures · slides PDF + URLs · 2 timed rehearsals (owner) · backup demo video · paper uploaded.
