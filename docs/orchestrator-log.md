# Orchestrator log

Honest record of who did what. "Main session" = Claude Code working directly, not through a subagent.

## 2026-12-11 · Step 1: research (docs 00–05)
- Done by the **main session itself**; no subagents (the team did not exist yet). Web pages were read through the Firecrawl scraper because this session's network blocks most doc sites.
- Commit `921720d`.

## 2026-12-11 · Step 2: expert roster
- Done by the **main session itself**: `docs/expert-roster.md` (14 agents, 32 skills), `PROJECT-SCOPE.md` added, OpenCV 4.13.0 decision recorded. No subagents.
- Commits `bae9bd8`, `20766c8`.

## 2026-12-11 · Step 3: research 06–09, agents, skills, CLAUDE.md
- Research docs 06–09 (Tesseract.js, docx/jsPDF, Service Worker/Cache/getUserMedia, Apple HIG/Liquid Glass): **main session itself**, no subagents. Commit `511ee1b`.
- Read the official Claude Code docs on subagents and skills; built 14 agents in `.claude/agents/`, 32 skills in `.claude/skills/`, wired by `skills:` exactly as roster §3; wrote `CLAUDE.md`. **Main session itself**, no subagents: this is the meta-agent's job, but the meta-agent is one of the files being created.
- Check run: a script confirmed every `skills:` entry exists, all 32 skills are used, and each skill's owner matches roster §2.
- Not done yet: personalities and models (next step, `docs/agent-brains.md`), `knowledge/<agent>/` folders, milestone M1.

## 2026-12-11 · Step 4: agent brains
- Gave all 14 agents a first name, a personality (in each agent file) and a `model:` (4 opus, 8 sonnet, 2 haiku); table in `docs/agent-brains.md`; names added to `CLAUDE.md`. **Main session itself**, no subagents (the agents are not yet loaded as subagent types in this session).
- Owner decision: `qa-tester` keeps write access only for `tests/`.
- Models follow scope §9 except opencv-expert and wasm-expert (sonnet → opus, owner's rule for this step); new agents get sonnet.

## 2026-12-11 · Step 5: knowledge folders
- Created `knowledge/<agent>/docs/` and `knowledge/<agent>/examples/` for all 14 agents (42 reference notes, 39 example files), plus `knowledge/README.md` and shared helpers in `knowledge/_tools/`. Added a **"Before you answer"** section to every agent file (read the whole knowledge folder first, prefer it over memory) and a Knowledge paragraph to `CLAUDE.md`. **Main session itself**, no subagents.
- Sources: only pages actually read in this session (docs.opencv.org, webassembly.org, MDN, Chrome DevTools, Tesseract.js/docx/jsPDF docs and source, Apple HIG, Netlify, Playwright, Claude Code docs). Pages read through the Firecrawl scraper; libraries downloaded from GitHub releases and npm by `knowledge/_tools/fetch-deps.sh`.
- Checks run: 23 runnable examples (Node + headless Chromium) all exit 0; `meta-agent/examples/audit-team.mjs` PASS (14 agents, 32 skills). Results table in `knowledge/README.md`.
- Problems found and fixed along the way: `await cv` hung the whole test process (now demonstrated safely in a worker thread with a timeout); searchable-PDF text came out scrambled with per-word text (fixed: one text run per line); dark-mode button `#4a9bff` failed axe contrast (2.83:1 → `#0a5bd3`, 6.09:1); `requestfailed` misses 404s (QA checks `response.status()`); several OpenCV notes first cited pages not yet read; those pages were then read and the notes corrected.
- Not done: `netlify-deploy/examples/check-live.sh` was not run (the session's proxy blocks boardsnap.netlify.app). Open: how Netlify combines several matching header rules.
- Resolved an Open item in `docs/06`: the Tesseract.js word nesting is now measured.

## 2026-12-11 · M1 planning (orchestrator Morgan, run as a subagent)
- Wrote `docs/build-plan.md`: the owner's request mapped onto scope §11 M1–M9, owners, inputs, parallel batches, and paste-ready M1 briefs (Wren, wasm-expert, netlify-deploy, eval-analyst, Sable, three peer reviews, qa-tester).
- **M1 not built.** This orchestrator session had no `Agent` tool (tools available: Read, Write, Edit, Bash, Glob, Grep), so no specialist could be spawned. The brief said not to write specialists' files directly, so none were written. Ran as separate subagents: **none** (besides the orchestrator itself). Done by the orchestrator itself: the plan and this entry only.
- Parallel batches planned (not run): [Wren, wasm-expert, netlify-deploy, eval-analyst] then [Sable] then [review: Wren, wasm-expert, netlify-deploy] then [fixes] then [qa-tester].
- QA: not run (no `tests/smoke.mjs` exists yet). Push: not done (no milestone completed).
