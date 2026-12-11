---
name: agent-authoring
description: "How to write a BoardSnap agent file, a SKILL.md and a knowledge folder that match the roster and the official Claude Code docs."
when_to_use: "Creating or auditing anything in .claude/agents, .claude/skills or knowledge/; adding a skill to an agent; checking the team matches docs/expert-roster.md."
---
# agent-authoring

**Owner:** meta-agent · **Also used by:** orchestrator

Sources: https://code.claude.com/docs/en/sub-agents · https://code.claude.com/docs/en/skills · `docs/expert-roster.md`

## Agent file: `.claude/agents/<name>.md`
- YAML front-matter, then the body = the agent's system prompt.
- Required: `name` (lowercase, hyphens) and `description` (when the orchestrator should delegate to it).
- `tools`: comma list. Omit = inherits all. Only the orchestrator lists `Agent` (it spawns the others). `qa-tester` is read-only: `Read, Bash, Glob, Grep`.
- `skills`: the exact list from roster §3. The **full** text of each listed skill is preloaded into the agent at start, so keep skills short.
- `model`: `opus` / `sonnet` / `haiku` as in `docs/agent-brains.md`. The body starts with the agent's first name and a Personality section; keep the file, the table in `docs/agent-brains.md` and `CLAUDE.md` in step.
- Body sections, in this order: Name + role (roster §1) · Personality · Files you own (roster §4) · Rules · How you work (handoff-protocol) · Read first (docs/…).

## Skill: `.claude/skills/<skill-name>/SKILL.md`
- Front-matter: `name` (= folder), `description` (key use first), `when_to_use`. Combined text is cut at 1,536 characters. No angle brackets in them.
- `user-invocable: false` for background knowledge (hidden from the `/` menu, still loaded by agents). Never `disable-model-invocation: true`: it also stops preloading into subagents.
- Body: owner + users line, rules, a sketch, done-checks, sources. Under 500 lines; long reference goes into a sibling file.

## Knowledge: `knowledge/<agent>/README.md`
- Real notes, cited source URLs, at least one runnable example (scope §9). Label claims official / measured / project rule / open, as in `docs/`.

## Audit (run after any change)
```bash
for f in .claude/agents/*.md; do grep -A1 '^skills:' "$f" >/dev/null || echo "no skills: $f"; done
grep -ho '^  - [a-z-]*' .claude/agents/*.md | sort -u | sed 's/  - //' | while read s; do [ -f .claude/skills/$s/SKILL.md ] || echo "missing skill $s"; done
```
Every skill has one owner (roster §2); every agent owns at least one skill; no two agents own the same file (roster §4).
