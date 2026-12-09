# Website build app

An app for building agency-quality business websites with Claude, based on
"The $10K Website Kit" guide (full transcript in [docs/website-kit-transcript.md](docs/website-kit-transcript.md)).

## What's installed in this repo

Anyone who opens Claude Code inside this folder gets these automatically:

| Tool | Job | Where it lives |
| --- | --- | --- |
| Taste Skill (`design-taste-frontend`) | Art director: picks the design direction | `.claude/skills/design-taste-frontend` |
| Impeccable (`/impeccable ...`, 24 commands) | Senior designer: critique, audit, layout, typeset, polish | `.claude/skills/impeccable`, `.claude/agents/impeccable-*` |
| Emil Kowalski's skills (`emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `break-ui`) | Motion specialist and stress tester | `.claude/skills/...` |
| Playwright MCP | QA tester: drives a real browser | `.mcp.json` |
| Figma MCP (optional) | Reads and writes Figma files; needs a one-time sign-in with `/mcp` | `.mcp.json` |

Sources are pinned in `skills-lock.json` (Taste and Emil) and came from
github.com/Leonxlnx/taste-skill, github.com/emilkowalski/skills and
github.com/pbakaus/impeccable (plugin version 4.13.1).
