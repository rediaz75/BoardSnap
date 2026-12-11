# Skill files (Claude Code docs)

**Sources (read 2026-12-11):**
- https://code.claude.com/docs/en/skills

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Every skill needs a `SKILL.md`: YAML frontmatter between `---` markers, then markdown instructions.
- The directory name (or frontmatter `name`) becomes the command; the `description` helps Claude decide when to load it automatically: say what it does **and when to use it**.
- `disable-model-invocation: true` stops Claude from invoking it on its own.
- `allowed-tools` pre-approves tools while the skill runs (not applied when managed-only permission rules are on).
- Claude Code sanitises descriptions (control characters removed, angle brackets escaped).

## Project rule
Skills live in `.claude/skills/<name>/SKILL.md`; each project skill is listed in the owning agent's `skills:` field.
