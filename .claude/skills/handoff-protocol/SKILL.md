---
name: handoff-protocol
description: "How work moves through the BoardSnap team: brief, work, handoff note, review, QA, log. Agents never call each other directly; every handoff goes through the orchestrator."
when_to_use: "Starting or finishing any task as a specialist; the orchestrator briefing, reviewing or logging; needing something from another agent."
---
# handoff-protocol

**Owner:** orchestrator · **Also used by:** meta-agent and every specialist

## The loop (one milestone at a time, scope §11)
1. **Brief** (orchestrator → specialist): goal, files the agent owns, acceptance criteria, the docs to read, what *not* to touch.
2. **Work**: the specialist edits only files it owns (roster §4).
3. **Handoff note** (specialist → orchestrator), returned as the agent's final message:
```
HANDOFF  from: <agent>  to: orchestrator  milestone: M<n>
Done: <what changed, files>
Checked: <commands run + real output summary>
Not done / risks: <honest list>
Needs from others: <agent>: <exact request>   (or "none")
```
4. **Route**: if "Needs from others" is not empty, the orchestrator briefs that agent next, pasting the request. Specialists never spawn or message each other.
5. **Review** by the orchestrator, then **QA** by `qa-tester` (read-only): `node tests/smoke.mjs` + acceptance criteria.
6. **Log** and push: entry in `docs/orchestrator-log.md`, the notes appended to `docs/handoff-log.md`, commit, push to `main`.

## Parallel work
Independent briefs (different files, no data dependency) are sent **at the same time**: several Agent calls in one message. Dependent ones wait for the handoff they need.

## Log entry format (`docs/orchestrator-log.md`)
```
## <date> · M<n> <title>
- Ran as separate subagents: <agents>   · Done by the main session itself: <work>
- Parallel batches: [a, b] then [c]
- QA: <pass/fail + smoke output line>  · Commit: <sha>
```
Be exact about what ran as a subagent and what the main session did (see honest-reporting).
