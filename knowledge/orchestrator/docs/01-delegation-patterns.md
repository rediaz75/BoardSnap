# Delegation patterns (Claude Code subagents docs)

**Sources (read 2026-12-11):**
- https://code.claude.com/docs/en/sub-agents

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- **Parallel research:** "For independent investigations, spawn multiple subagents to work simultaneously … Each subagent explores its area independently, then Claude synthesizes the findings." Many detailed results can consume significant context.
- **Chain subagents:** "Each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent."
- **Nesting:** "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation." At the limit the `Agent` tool is withheld; `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` changes it.
- **Use the main conversation** when the task needs frequent back-and-forth, phases share a lot of context, the change is quick, or latency matters (a non-fork subagent starts fresh).
- A subagent does not get the Claude Code system prompt; the brief must carry the context.

## Project rule
Parallel only for independent files (e.g. ocr-expert and export-expert on separate folders); chain when one output feeds the next (opencv-expert → wasm-expert review → qa-tester). Log honestly in `docs/orchestrator-log.md` which work ran as subagents and which the main session did.
