# DevTrack — PROGRESS.md Template

> Template version: 0.2.0. Use this only on a confirmed `devtrack/*` branch after inspecting relevant workflows and deployment configuration. Replace placeholders only with observed facts or clearly attributed user-provided output. Do not invent evidence.

## 1. Project Information

| Field | Value |
|---|---|
| Project | [Observed project name] |
| Repository | [owner/repository] |
| Branch | [Exact `devtrack/*` branch] |
| Base/head commit | [Exact SHA] |
| Last updated | [YYYY-MM-DD or Not recorded] |
| Progress owner | [Owner or Not specified] |
| Current phase | [Observed phase] |

## 2. Project Overview

[Purpose, architecture, and current state based on GitHub files or attributed user evidence.]

## 3. Summary Before vs After

| Area | Before | After | Evidence |
|---|---|---|---|
| [Area] | [Observed baseline] | [Verified result or Pending] | [GitHub path/commit or user output] |

## 4. Work Log

> Append new entries only. Do not edit, reorder, or delete old entries. Corrections are new entries referencing the original. The only exception is a complete, verbatim archive move to `docs/progress/`, with a pointer retained here.

### [STEP-001] — [Actual task title]

- **Objective:** [Goal]
- **Scope:** [Only `PROGRESS.md` and/or `docs/progress/**`]
- **Date:** [YYYY-MM-DD or Not recorded]
- **Branch / commit:** [Exact `devtrack/*` branch and relevant SHA]
- **Before:** [Observed baseline]
- **Implementation:** [Exact progress record or archive action; do not imply code changes]
- **Validation Results:** [Passed/Failed/Not Run with qualifying GitHub Actions evidence tied to this commit or exact user-provided output]
- **After:** [Verified state]
- **Roadmap Before vs After:** [Previous and current status, reason]
- **Langkah Berikutnya:**
  - **Task:** [Concrete next task]
  - **Command:** [Exact user-run command or `No command — [reason]`]
  - **Passing Criteria:** [Objective criteria]
  - **Dependencies:** [Prerequisites]
  - **Risk:** [Scope and side effects]
- **Production Safety:** [Workflow/config inspected; no deploy/production access; no forbidden file touched]

## 5. Current Roadmap

| ID | Task | Before | After | Dependencies / Evidence |
|---|---|---|---|---|
| R-01 | [Task] | [Previous state] | [Current state] | [Evidence or reason] |

## 6. Validation Status

| Check | Status (Passed / Failed / Not Run / Blocked / Inspected) | Evidence / Reason |
|---|---|---|
| [Check] | Not Run | [No matching Actions run or no user output] |
| GitHub Actions workflow | Not Run | [Exact commit SHA and why no qualifying run is available] |

## 7. GitHub Actions Jobs / Checks

| Workflow | Run ID / Commit SHA | Job / Check | Status | URL / Evidence |
|---|---|---|---|---|
| [Workflow] | [Run ID / exact SHA] | [Job] | [Passed / Failed / Not Run] | [URL or reason] |

## 8. Known Issues

- [Issue, impact, evidence; or None identified]

## 9. Decisions & Changes

- [Decision, rationale, date, and source]

## 10. Pending Actions

- [Action, dependency, owner if known, blocker]

## 11. Langkah Berikutnya

- **Task:** [Next concrete task]
- **Command:** [Exact proposed user-run command] or `No command — [reason]`
- **Passing Criteria:** [Objective success conditions]
- **Dependencies:** [Prerequisites]
- **Risk:** [Expected scope and side effects]

## 12. Production Safety

- **Repository / branch gate:** [Confirmed repo, exact `devtrack/*` branch, head SHA]
- **Workflows inspected:** [Paths and trigger/branch/job findings]
- **Deploy configuration inspected:** [Paths and relevant target findings]
- **Production impact:** [Checked / Unknown; explain]
- **Production access / deploy:** Not performed; prohibited.
- **Git operations:** [No commit / exact approved commit; no push to main; no merge]
- **Files changed:** [Only allowed paths]
- **Secrets:** No secret values recorded; redact evidence.

## 13. Workflow Engineering / CI/CD Status

> Complete this section when CI, CD, release, security, or environment
> workflow preparation or audit is relevant. Keep static inspection separate
> from actual workflow execution and deployment evidence.

### 13.1 Workflow scope

| Field | Value |
|---|---|
| Workflow category | [CI / CD / Release / Security / Environment / Audit] |
| Objective | [Observed requirement] |
| Target repository | [Exact owner/repository] |
| Target branch | [Exact approved `devtrack/*` branch] |
| Parent / head SHA | [Full SHA] |
| Workflow paths | [Exact `.github/workflows/**` paths or None] |
| Preparation reference | [Relevant guide or documentation path] |

### 13.2 Workflow design and configuration

| Area | Observed design / configuration | Evidence | Status |
|---|---|---|---|
| Triggers and branch filters | [Events and filters] | [Workflow path] | Inspected |
| Jobs and dependencies | [Job names and dependency chain] | [Workflow path] | Inspected |
| Commands and delegated scripts | [Exact commands and traced scripts] | [Files] | Inspected |
| Token permissions | [Workflow/job permissions] | [Workflow path] | Inspected |
| Third-party actions | [Action references and SHA pinning] | [Workflow path] | Inspected |
| Secrets references | [Names/references only; never values] | [Workflow path] | Inspected |
| Environments and targets | [Verified target or Unknown] | [Configuration] | Inspected |
| Concurrency | [Group and cancellation behavior] | [Workflow path] | Inspected |
| Artifacts and retention | [Observed configuration] | [Workflow path] | Inspected |

Use `Unknown` when target identity or configuration cannot be verified.
Do not infer a staging target from its label alone.

### 13.3 Environment and deployment safety

| Control | Staging | Production |
|---|---|---|
| Target identity | [Verified / Unknown] | [Verified / Unknown] |
| Credential scope | [Reference only / Unknown] | [Reference only / Unknown] |
| Approval protection | [Observed / Not configured / Unknown] | [Observed / Not configured / Unknown] |
| Execution status | [Not Run / Blocked / other evidence-based status] | [Not Run / Blocked / other evidence-based status] |

- **Deployment command chain:** [Exact command and delegated scripts, or Not inspected]
- **Remote-resource impact:** [Observed impact or Unknown]
- **Production access:** Not performed unless separately authorized by an applicable contract.
- **Unresolved risks:** [Risks or None identified]

### 13.4 Workflow validation evidence

| Evidence class | Workflow / check | Commit SHA | Run ID / Job | Status | Evidence URL / Reason |
|---|---|---|---|---|---|
| Static configuration inspection | [Workflow/path] | [SHA] | [Not applicable] | Inspected | [File reference] |
| Static security review | [Permissions/secrets/actions] | [SHA] | [Not applicable] | Inspected | [File reference or finding] |
| GitHub Actions execution | [Workflow name] | [Exact SHA] | [Run ID and job] | Not Run | [Canonical URL or reason] |
| Deployment verification | [Target] | [Exact SHA] | [Deployment evidence] | Not Run | [Evidence URL or reason] |
| Release verification | [Release/tag] | [Exact SHA] | [Release evidence] | Not Run | [Evidence URL or reason] |

Only use `Passed` or `Failed` for qualifying observed execution evidence.
Use `Not Run` when no matching evidence exists and `Blocked` when a safety
gate or missing prerequisite prevents proceeding. Static review is
`Inspected`, not `Passed`.

### 13.5 Approval and repository change record

| Field | Value |
|---|---|
| Exact diff approval | [Approved / Pending / Not required for read-only inspection] |
| Approved paths | [Exact paths] |
| Commit message | [Exact message or Not committed] |
| Commit SHA | [Full SHA or Not committed] |
| Changed paths | [Exact paths or None] |
| Matching CI result | [Evidence tied to exact commit or Not Run] |
| PR / merge | Not performed unless separately authorized |
| Deployment / release | Not performed unless separately authorized |

### 13.6 Workflow next actions

- **Next task:** [Concrete workflow task]
- **Prerequisites:** [Required evidence, permissions, or approvals]
- **Passing criteria:** [Objective evidence required]
- **Risk / execution boundary:** [Side effects and prohibited actions]

## Archive Index

| Step ID(s) | Archive path | Original pointer | Notes |
|---|---|---|---|
| [None] | [None] | [None] | [Add only after complete verbatim archive move] |

### Evidence provenance reminder

For each validation result, record the exact command or connector source,
repository, branch, commit SHA, and relevant workflow/run/job/step identifiers.
Use `Inspected` for static review. Use `Passed` or `Failed` only for
qualifying observed execution. Caller-provided success claims and fixtures
are not execution evidence.
