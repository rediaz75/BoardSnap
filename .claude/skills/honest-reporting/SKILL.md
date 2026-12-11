---
name: honest-reporting
description: "Rules for reporting truthfully: never invent the named user Jonathan's numbers, test results or the owner's own fix; label synthetic data; report failures as they are."
when_to_use: "Writing logs, README, the How-it-works page, the paper or the pitch; reporting test or eval results; describing who did the work."
user-invocable: false
---
# honest-reporting

**Owner:** orchestrator · **Also used by:** eval-analyst, qa-tester, pitch-and-paper-writer

## Rules
- **Jonathan** (the named user) spends **~20 minutes** re-typing board notes after class: that is the owner's stated figure. Any other number about him (classes/week, time saved) must come from the owner; ask, never estimate it as fact.
- Never write the paper's "one thing I fixed or changed myself"; the owner supplies it.
- Every number in README, How-it-works, paper and pitch traces to `eval/results.json` or a command whose output is in the log.
- Synthetic test images are labelled **synthetic** in file names, labels, tables and captions.
- A failing test is reported as failing, with its output. "Not run" is said as "not run".
- Logs say which work ran as a **separate subagent** and which the main session did itself.
- Sources: official claims carry a URL; unverified claims are marked **Open**.
