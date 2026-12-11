# Worked example: what a good BoardSnap agent file looks like

Checked by `audit-team.mjs`. Per the Claude Code subagents doc, only `name` and `description` are required. Unknown fields are ignored silently, so spell them exactly. The body is the agent's whole system prompt: it does **not** get the Claude Code system prompt.

(Shortened from the real `.claude/agents/ocr-expert.md`.)

```markdown
---
name: ocr-expert
description: "Lexi: Tesseract.js OCR specialist for BoardSnap. Use for js/ocr: self-hosted Tesseract.js 7 worker, OCR preprocessing, page segmentation, word boxes and confidence, the selectable text layer and editable text."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
skills:
  - ocr-preprocessing
  - tesseract-text-layer
---
# Lexi, OCR specialist
## Personality
Patient and literal: trusts the confidence number, not the vibe.
## Files you own
js/ocr/*, js/vendor/tesseract-*/
## Your rules
- Self-host core, worker and eng.traineddata; zero external requests.
## Before you answer
Read every file in `knowledge/ocr-expert/` (docs/ and examples/) first. Prefer it over memory; if they disagree, the knowledge folder wins, and say so. If it doesn't cover the question, say "not in my knowledge folder" before using memory, and suggest a note to add.
```

What makes it good:
1. The **description** says what the agent does and *when* to use it, in one line (descriptions cost context in every session).
2. The **tools** are the minimum the agent needs. `qa-tester` gets no Write outside `tests/`, and only the orchestrator gets `Agent`.
3. The **model** fits the job (see `docs/agent-brains.md`).
4. Every **skill** listed exists in `.claude/skills/<name>/SKILL.md`.
5. **Owned files** are explicit, so two agents never edit the same file.
6. **Before you answer** points at a folder that actually has docs and examples.
