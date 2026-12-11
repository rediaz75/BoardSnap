# Subagent files: frontmatter and scope (Claude Code docs)

**Sources (read 2026-12-11):**
- https://code.claude.com/docs/en/sub-agents

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Project subagents live in `.claude/agents/` and should be checked into version control. Identity comes only from the `name` frontmatter field.
- YAML frontmatter between `---` markers, then the system prompt in Markdown. **Only `name` and `description` are required.** A file with a `name` but no `description` is skipped.
- Supported fields include `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `skills`, `initialPrompt`, `memory`, `effort`, `background`, `isolation`. Field names are camelCase; **an unrecognised field is ignored without an error**, so typos fail silently.
- `model`: an alias (`sonnet`, `opus`, `haiku`), a full ID, or `inherit`.
- `skills`: preloads the full skill content into the subagent at startup.
- Descriptions are used to decide delegation and cost context; keep them short (warning above 15,000 tokens combined).
- Subagents get their own system prompt plus environment details, **not** the Claude Code system prompt: everything an agent needs must be in its file or knowledge folder.
- Omitting `Agent` from `tools` means the agent cannot spawn subagents.

## Measured
`examples/audit-team.mjs` checks every agent file: frontmatter fields, skills listed in scope §3 roster, non-empty `knowledge/<agent>/docs` and `examples`, and the "## Before you answer" section.
