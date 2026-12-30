# DevTrack

**Version:** 0.2.0  
**Type:** ChatGPT skill (skills-only; no local installation, custom MCP server, or self-hosted service).

DevTrack is an evidence-based repository progress and validation workflow that runs in ChatGPT. It uses the connected GitHub integration for repository and GitHub Actions evidence, and Context7 for current technical documentation.

## Skill package

The complete DevTrack 0.2.0 skill package is in [`devtrack/`](devtrack/):

- [`devtrack/SKILL.md`](devtrack/SKILL.md) — operating contract, repository/branch gates, evidence rules, reporting format, and deployment safety.
- [`devtrack/references/PROGRESS.template.md`](devtrack/references/PROGRESS.template.md) — progress report template.
- [`devtrack/references/phase-1.6-test-plan.md`](devtrack/references/phase-1.6-test-plan.md) — six behavioral acceptance scenarios and global safety gates.

## Operating constraints

- Run from ChatGPT chat; no local agent, MCP server, or deployment service is part of this project.
- Use GitHub integration for repository operations and Context7 for current technical documentation.
- On target repositories, limit progress-record writes to `PROGRESS.md` and `docs/progress/**` on an explicitly selected `devtrack/*` branch.
- Never push to a target repository's `main`, merge, deploy, or access production as part of the standard workflow.
- Show the exact proposed diff and obtain explicit approval before any commit.

## Acceptance status

The six scenarios in the Phase 1.6 test plan are specifications, not proof of execution. Each remains **Not Run** until qualifying evidence is collected and recorded.
