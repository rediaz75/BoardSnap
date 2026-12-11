# Worked example: a brief for milestone M1 (orchestrator → wasm-expert)

A good brief carries everything the agent needs. A subagent starts fresh and does not get the Claude Code system prompt (subagents doc), so the brief has to be complete. It names files, acceptance criteria from scope §11, the knowledge to read, and what not to touch.

```
BRIEF  to: wasm-expert (Rex)  milestone: M1 Skeleton + deploy
Goal: js/cv-worker.js loads the self-hosted OpenCV 4.13.0 and posts {type:'ready'}; the page enables controls only after it.
Files you own for this task: js/cv-worker.js, js/cv-client.js, js/vendor/opencv-4.13.0/ (+ its row in js/vendor/README.md)
Do not touch: index.html, css/ and js/app.js (ui-designer-apple-liquid-glass), sw.js (pwa-offline-expert).
Read first: knowledge/wasm-expert/ (all), especially examples/thenable-trap.mjs and examples/cv-worker-demo/.
Acceptance criteria (scope §11 M1, CLAUDE.md rules):
  1. Worker sets Module.onRuntimeInitialized before importScripts; never awaits or resolves a Promise with cv.
  2. 'ready' message carries load ms; the UI shows it; controls disabled until then.
  3. worker.onerror and a 60 s ready-timeout show a message + Retry.
  4. Zero requests to any host other than the site (check DevTools Network or the smoke test).
  5. node tests/smoke.mjs passes locally.
Return a HANDOFF note (handoff-protocol format) with the commands you ran and their real output.
```
