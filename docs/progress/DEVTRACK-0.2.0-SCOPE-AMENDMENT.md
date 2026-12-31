# DevTrack 0.2.0 — Scope Amendment

- Date: 2026-12-31
- Repository: `WildaniDanialNafis/devtrack`
- Target branch: `devtrack/0.2.0`
- Base commit: `726b39e5de8378562815096560d077414a654cf96edd25675491c76fe13fc554`

## 1. Purpose

This amendment formally expands the permitted change scope for DevTrack
0.2.0 to address the Phase 1.6 PR-readiness findings.

The amendment does not authorize deployment, production access, database
writes, merging, or changes to the main branch.

## 2. Authorized File Scope

The following paths are authorized for changes under this amendment:

1. `docs/progress/DEVTRACK-0.2.0-SCOPE-AMENDMENT.md`
2. `.github/workflows/ci.yml`
3. `tests/acceptance/policy-model.mjs`
4. `tests/acceptance/phase-1.6.test.mjs`
5. `devtrack/references/phase-1.6-test-plan.md`
6. `PROGRESS.md`
7. `docs/progress/phase-1.6-acceptance.md`

No other repository path is authorized.

## 3. Change Objectives

### FIX-01 — Pull Request CI Coverage

Correct the workflow trigger configuration so that pull requests targeting
`main` receive the intended CI validation.

Preserve the existing development-branch push validation.

### FIX-02 — Acceptance Evidence Consistency

Align Phase 1.6 acceptance statuses across the progress report,
acceptance record, and test plan.

Every status must distinguish:

- directly observed automated test evidence;
- manual behavioral analysis;
- evidence supplied by the user;
- static code inspection;
- checks that have not been run.

Do not claim that DevTrack executed a remote SQL query when the evidence
was supplied by the user.

### FIX-03 — Policy Model Regression Coverage

Review and strengthen policy checks for:

- deployment delegation through package managers and command wrappers;
- remote resource configuration, including `remote: true`;
- consistency between the approved SQL command and the SQL payload;
- regression tests for the identified cases.

Do not weaken existing safety controls to make tests pass.

## 4. Change and Review Procedure

Before each commit:

1. Inspect the current branch head and parent commit.
2. Show every changed path and the complete proposed diff.
3. State the exact commit message.
4. Obtain explicit user approval for that specific commit.
5. Stop if approval is absent or the branch head has changed.

A general approval of this amendment is not approval of future implementation
diffs or commits.

## 5. Validation

- Use GitHub Actions evidence for CI results.
- Report workflow, event, commit SHA, run, job, and step conclusions.
- Static inspection must be labeled `Inspected`, not `Passed`.
- Use only `Passed`, `Failed`, `Not Run`, and `Blocked` for execution
  validation statuses.
- Do not claim local test execution by ChatGPT.
- Do not fabricate test results or workflow evidence.

## 6. Prohibited Operations

This amendment does not authorize:

- writes to `main`;
- merging or creating a pull request;
- deployment or publishing;
- production or staging database access;
- database mutations;
- changes outside the seven authorized paths;
- changes to repository permissions or branch protection.

Each prohibited operation requires separate authorization and must also
comply with the applicable project safety contract.

## 7. Completion Criteria

The scope amendment is considered recorded only after its approved commit
is created and verified on `devtrack/0.2.0`.

FIX-01, FIX-02, and FIX-03 remain separate implementation tasks. Each task
requires its own diff review and explicit commit approval.

## 8. FIX-08 — Additional Documentation Scope

Date: 2026-12-31.
Repository: `WildaniDanialNafis/devtrack`.
Target branch: `devtrack/0.2.0`.
Parent commit: `2a3ac39f13eda69454b7728d8028053e97a1bb7e4a7a80f53b7882ebdbbfac48`.

### 8.1 Purpose

This addendum records the three additional documentation paths
identified during the PR-readiness audit. It preserves the
original scope amendment and its historical record.

### 8.2 Additional paths identified

The following paths are identified for a separate scope review:

1. `README.md`
2. `devtrack/SKILL.md`
3. `devtrack/references/PROGRESS.template.md`

Their presence in the current branch comparison does not
constitute approval to modify them.

### 8.3 Authorization boundary

- `README.md` and `devtrack/references/PROGRESS.template.md`
  may be considered for a future change only after their
  complete diffs are reviewed and separately approved.
- `devtrack/SKILL.md` remains subject to its own strict
  operating contract. This addendum does not override that
  contract or authorize changing it.
- Every future commit requires its own exact diff approval.
- No pull request, merge, deployment, publishing, or database
  operation is authorized by this addendum.

### 8.4 PR-readiness status

- Scope discrepancy: identified.
- Additional file changes: pending separate approval.
- Pull-request validation: Not Run.
- Pull-request creation: not authorized.
- Merge to `main`: not authorized.

This addendum is append-only and does not rewrite the
original seven-path authorization.
