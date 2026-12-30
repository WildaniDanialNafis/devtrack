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

| Check | Status (Passed / Failed / Not Run) | Evidence / Reason |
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

## Archive Index

| Step ID(s) | Archive path | Original pointer | Notes |
|---|---|---|---|
| [None] | [None] | [None] | [Add only after complete verbatim archive move] |
