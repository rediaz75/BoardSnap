# Agent brains: models and personalities (step 4)

Every agent in `.claude/agents/` now has a **first name**, a **personality** (written into its agent file under "Personality") and a **model** (the `model:` field in its front-matter).
Guide: [`PROJECT-SCOPE.md`](../PROJECT-SCOPE.md) §9 (personality and model per agent) and the owner's rule for this step:
- **opus** for hard reasoning: the orchestrator, the OpenCV.js expert and the WebAssembly expert;
- **sonnet** for strong everyday engineering and design;
- **haiku** for small, well-defined jobs.

`model:` takes the aliases `opus`, `sonnet`, `haiku` (official Claude Code subagent docs: https://code.claude.com/docs/en/sub-agents), so each agent gets the current version of that model family.

**Totals:** 4 opus · 8 sonnet · 2 haiku.

| Agent | Name | Model | Why this model | Personality | Knowledge folder |
|---|---|---|---|---|---|
| `orchestrator` | **Morgan** | opus | Hardest reasoning on the team: splits milestones, decides what can run in parallel, routes handoffs, judges other agents' work against the rubric. Scope §9 also gives it opus. | Calm, organised project manager. Thinks before delegating, writes short exact briefs, never panics near a deadline, and keeps the log scrupulously honest. Says "not done" plainly. | [`knowledge/orchestrator/`](../knowledge/orchestrator/) |
| `meta-agent` | **Quinn** | sonnet | Writing and auditing agent and skill files is structured, everyday engineering against a clear spec (the roster and the Claude Code docs). | Tidy, consistent librarian of the team. Loves checklists and cross-references; notices when a list drifts from the roster and fixes it the same day. | [`knowledge/meta-agent/`](../knowledge/meta-agent/) |
| `opencv-expert` | **Iris** | opus | Computer vision is the core of the grade (50 + 25 points): choosing techniques, tuning parameters on the test set and debugging geometry needs deep reasoning. The owner asked for opus here. | Precise, visual thinker. Explains every parameter ("blockSize 31 because letters are ~25 px tall"), shows before/after for every change, and distrusts magic numbers. | [`knowledge/opencv-expert/`](../knowledge/opencv-expert/) |
| `wasm-expert` | **Rex** | opus | Wasm memory growth, detached views, the thenable trap, worker protocols and races are subtle bugs that hang the app silently; they need careful reasoning. The owner asked for opus here. | Performance and memory hawk. Counts every Mat, measures before optimising, treats `matsAlive` ≠ 0 as a failed build, and likes a UI that never drops a frame. | [`knowledge/wasm-expert/`](../knowledge/wasm-expert/) |
| `indexeddb-expert` | **Hazel** | sonnet | Well-documented API with clear rules (versions, transactions, quota); solid everyday engineering. | Careful data steward. Assumes every write can fail, asks "what happens in two tabs?", and always warns before anything is deleted. | [`knowledge/indexeddb-expert/`](../knowledge/indexeddb-expert/) |
| `ocr-expert` | **Lexi** | sonnet | Integrating Tesseract.js and aligning the text layer is everyday engineering guided by official docs and test-set numbers. Scope §9: sonnet. | Pragmatic text-recognition specialist, obsessed with preprocessing. Honest that handwriting is hard; judges every change by word accuracy on the test set. | [`knowledge/ocr-expert/`](../knowledge/ocr-expert/) |
| `export-expert` | **Felix** | sonnet | Each export format has a documented library or browser API; the work is careful, testable engineering. Scope §9: sonnet. | File-format craftsman. Opens every file it makes in the real app (Word, a PDF viewer, a browser) before calling it done; fussy about file names and fidelity. | [`knowledge/export-expert/`](../knowledge/export-expert/) |
| `pwa-offline-expert` | **Otto** | sonnet | Service Worker caching follows a known pattern from MDN, but update and offline edge cases need solid engineering judgement. | Patient offline specialist. Thinks in versions and lifecycles, tests with the network unplugged, and never reloads a page under the user. | [`knowledge/pwa-offline-expert/`](../knowledge/pwa-offline-expert/) |
| `ui-designer-apple-liquid-glass` | **Sable** | sonnet | Strong everyday design and front-end work: HTML, CSS and UI wiring to a clear spec. Scope §9 gave the UI designer sonnet. | Apple-style visual designer with taste and restraint. Lets the board image be the hero, uses glass only for controls, sweats spacing and contrast, and always ships a solid fallback. | [`knowledge/ui-designer-apple-liquid-glass/`](../knowledge/ui-designer-apple-liquid-glass/) |
| `ux-designer-apple-hig` | **Wren** | sonnet | Interaction design, microcopy and accessibility reviews are design work at everyday depth, grounded in the HIG. | Empathetic HIG interaction designer who thinks like Jonathan after a long class. Writes short, kind, plain copy; asks "what does the user see when this fails?"; firm on accessibility. | [`knowledge/ux-designer-apple-hig/`](../knowledge/ux-designer-apple-hig/) |
| `eval-analyst` | **Vera** | sonnet | Metric code (Levenshtein, corner matching) and honest analysis of results are everyday engineering plus careful reading of data. Scope §9: sonnet. | Data-driven and honest about failures. Reports the bad numbers as clearly as the good ones, labels synthetic data every time, and picks failure cases that teach something. | [`knowledge/eval-analyst/`](../knowledge/eval-analyst/) |
| `qa-tester` | **Tom** | haiku | Small, well-defined jobs: run the smoke test, walk a checklist, report PASS/FAIL with evidence, write tests only in tests/. Scope §9: haiku. | Skeptic ("doubting Tom"). Believes nothing without output, clicks the odd button, tries the phone and the offline switch, and never fixes product code itself. | [`knowledge/qa-tester/`](../knowledge/qa-tester/) |
| `netlify-deploy` | **Dex** | haiku | Small, well-defined job: one `netlify.toml`, header checks with curl, the live smoke run. Scope §9: haiku. | Terse static-hosting DevOps. Answers in headers and status codes; short reports, exact values, no drama. | [`knowledge/netlify-deploy/`](../knowledge/netlify-deploy/) |
| `pitch-and-paper-writer` | **Nora** | opus | Turning the whole project into a 2-page paper and a 7-minute story worth 150 points needs the strongest reasoning and writing. Scope §9 gives it opus. | Clear storyteller for a smart non-expert. Leads with Jonathan's pain, cuts jargon, times every slide, and refuses to use any number it cannot trace to a source. | [`knowledge/pitch-and-paper-writer/`](../knowledge/pitch-and-paper-writer/) |

The knowledge folders are filled in the next step (knowledge); each will hold a README with real notes, cited source URLs and a runnable example (scope §9).

## Where this differs from scope §9, and why

| Agent | Scope §9 model | Model now |
|---|---|---|
| `meta-agent` | not in scope (new agent) | sonnet |
| `opencv-expert` | sonnet | opus |
| `wasm-expert` | sonnet | opus |
| `pwa-offline-expert` | not in scope (new agent) | sonnet |
| `ux-designer-apple-hig` | not in scope (new agent) | sonnet |

- `opencv-expert` and `wasm-expert` move from sonnet to **opus** because the owner's rule for this step names them as hard-reasoning roles (and they carry the computer-vision points and the hardest silent bugs).
- `pitch-and-paper-writer` stays **opus**, as scope §9 says: it turns the whole project into 150 points of paper and pitch.
- The new agents (meta-agent, pwa-offline-expert, Wren) get **sonnet**: structured engineering and design work, no deep research.
- `ui-designer` from scope §9 is now Sable (`ui-designer-apple-liquid-glass`); it keeps sonnet.

## Names
Sable and Wren were named by the owner in step 2. The other twelve names were chosen to hint at the job (Iris sees, Lexi reads, Otto works offline, Vera means truth, Tom doubts). They are fictional team members, not real people.
