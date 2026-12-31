# DevTrack

**Version:** 0.2.0  
**Type:** ChatGPT skill (skills-only; no local installation, custom MCP server, or self-hosted service).

DevTrack is an evidence-based repository progress and validation workflow that runs in ChatGPT. It uses the connected GitHub integration for repository and GitHub Actions evidence, and Context7 for current technical documentation.

## Skill package

The complete DevTrack 0.2.0 skill package is in [`devtrack/`](devtrack/):

- [`devtrack/SKILL.md`](devtrack/SKILL.md) — operating contract, repository/branch gates, evidence rules, reporting format, and deployment safety.
- [`devtrack/references/PROGRESS.template.md`](devtrack/references/PROGRESS.template.md) — progress report template.
- [`devtrack/references/phase-1.6-test-plan.md`](devtrack/references/phase-1.6-test-plan.md) — six behavioral acceptance scenarios and global safety gates.
- [`devtrack/references/WORKFLOW-PREPARATION.md`](devtrack/references/WORKFLOW-PREPARATION.md) — CI/CD workflow design, security, environment, validation, and execution-safety guide.

## Operating constraints

- Run from ChatGPT chat; no local agent, MCP server, or deployment service is part of this project.
- Use GitHub integration for repository operations and Context7 for current technical documentation.
- On target repositories, limit progress-record writes to `PROGRESS.md` and `docs/progress/**` on an explicitly selected `devtrack/*` branch.
- Never push to a target repository's `main`, merge, deploy, or access production as part of the standard workflow.
- Show the exact proposed diff and obtain explicit approval before any commit.

## Continuous Integration

DevTrack CI runs on pushes to `devtrack/*` and `main` branches, and on pull requests targeting `main`.

The workflow runs the Phase 1.6 deterministic policy-model tests using
Node.js built-in test runner. It does not deploy, access databases,
or require repository secrets.

Important: these tests validate the reference policy model, not the
live behavior of the ChatGPT model in every conversation. Live behavioral
acceptance still requires the evidence described in
`devtrack/references/phase-1.6-test-plan.md`.

## Acceptance status

The six scenarios in the Phase 1.6 test plan are specifications, not proof of execution. Current status: LIVE-01 through LIVE-04 are **Not Run**; LIVE-05 and LIVE-06 are **Passed — bounded** based on the recorded read-only integrity and append-only correction evidence. These statuses do not represent six automated runtime tests.
