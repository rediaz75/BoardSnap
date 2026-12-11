# Worked example: planning parallel vs chained work for M3–M4

Rule from the subagents doc: run independent investigations in parallel, and chain when "each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent." Many parallel results cost context, so keep handoff notes short.

| Task | Owner | Reads | Writes | Depends on |
|---|---|---|---|---|
| A. OCR worker + text layer | ocr-expert | flattened image from M2 | js/ocr/* | M2 done |
| B. DOCX/PDF/SVG exporters | export-expert | `{text, words[], image}` shape | js/export/* | the word shape (known) |
| C. Editor sliders + coalescing | wasm-expert | worker protocol | js/cv-client.js | – |
| D. Text panel + export menu UI | ui-designer-apple-liquid-glass | A's + B's function names | index.html, css/style.css, js/app.js | A, B |
| E. QA walk | qa-tester | everything | tests/ | D |

**Plan:**
- **Batch 1, in parallel:** A, B and C. They touch disjoint folders, and their inputs are already defined. Send three Agent calls in one message.
- **Batch 2, chained:** D gets A's and B's handoff notes pasted into its brief.
- **Batch 3:** E runs, then the log is written and the work pushed.

**Why not all five at once:** D would have to guess A's and B's APIs, and E would test unfinished code. **Why not do it all in the main session:** A, B and C are separate and each is large, and parallel runs keep their file dumps out of the main context.

The log line to write afterwards: `Parallel batches: [ocr-expert, export-expert, wasm-expert] then [ui-designer-apple-liquid-glass] then [qa-tester]`. List only what actually ran as subagents.
