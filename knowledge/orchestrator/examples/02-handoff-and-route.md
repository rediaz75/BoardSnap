# Worked example: a handoff note, and how the orchestrator routes it

> Illustrative: the content shows the format. It is not a record of work done; real notes go in `docs/handoff-log.md`.

**The specialist's final message:**
```
HANDOFF  from: opencv-expert (Iris)  to: orchestrator  milestone: M2
Done: js/cv/detect.js (contours → largest 4-point approxPolyDP, Hough fallback), js/cv/warp.js; both wrap Mats in scope.track()/release().
Checked: node tests/smoke.mjs → 12/12 PASS; matsAlive after 5 scans = 0; detect 52 ms, warp 27 ms on the sample.
Not done / risks: glare removal still blows out red marker on sample-3; no phone run yet.
Needs from others: ui-designer-apple-liquid-glass: draggable corner handles that post {type:'corners', pts} to the worker.
```

**What the orchestrator does next:**
1. **Review.** It reads the diff for `delete()`-free paths and checks that no `await cv` appears (`grep -n "await cv" js/`).
2. **Route** the request. It briefs ui-designer-apple-liquid-glass and pastes the exact line from "Needs from others". Specialists never message each other.
3. **Track the risk.** It keeps "red marker on sample-3" as an open item for the next opencv-expert brief. The milestone is not marked done while an acceptance criterion (glare/shadow removal) is unmet.
4. **QA.** qa-tester re-runs the smoke test after the UI designer's handoff.
5. **Log.** It appends both notes to `docs/handoff-log.md`, adds an orchestrator-log entry that says which parts ran as subagents, then commits and pushes.
