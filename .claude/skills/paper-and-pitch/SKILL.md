---
name: paper-and-pitch
description: "Write the 2-page paper (six headings, format rules) and the 10-slide, 7-minute pitch for BoardSnap, with every number traced to eval/results.json and the owner's own facts."
when_to_use: "Milestones M8 and M9; drafting README story parts; preparing demo and Q and A."
---
# paper-and-pitch

**Owner:** pitch-and-paper-writer · **Also used by:** orchestrator

Source: `PROJECT-SCOPE.md` §12 (paper), §13 (pitch), §16 (rubric).

## Paper (`deliverables/paper/`)
- Exactly 2 pages + optional references page; single-spaced; 11–12 pt; 1-inch margins; PDF from `paper.html` via headless Chromium (`page.pdf`, Letter); check page count by script.
- Top: name, BoardSnap, Netlify URL, GitHub URL.
- Headings in order: The problem · What the app does · The computer vision behind it · How well it works · Limits and responsible use · How I built it.
- "How I built it": agent team via orchestrator (from `docs/orchestrator-log.md`), and **one thing the owner fixed themself: the owner writes it**.
- Cite OpenCV, Tesseract.js, docx, jsPDF, course labs, any statistic.

## Pitch (`deliverables/pitch/`)
10 slides: what you sell · opening · app or business (canvas) · the pain (Jonathan, ~20 min) · life after · **live demo** (say "perspective transform", "adaptive threshold") · market size (dated sources) · money · competition · the ask (QR). Script timed to 6:30–7:30; backup video + screenshots.

## Rules
Numbers only from `eval/results.json` or sourced statistics; anything about Jonathan beyond ~20 min comes from the owner (honest-reporting).
