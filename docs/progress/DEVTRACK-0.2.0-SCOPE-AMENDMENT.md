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


## 9. FIX-09 — CI/CD Workflow Preparation Capability

Date: 2026-12-31.
Repository: `WildaniDanialNafis/devtrack`.
Target branch: `devtrack/0.2.0`.
Parent commit: `5cfc62530be4ede453a0ef5af1454ae3c573ba20cbc6ec0ca48838962eb7b28a`.

### 9.1 Purpose

Expand DevTrack from repository progress tracking into an
evidence-based development workflow preparation and validation tool.

DevTrack may prepare CI, CD, security, environment, and release
workflow configurations for explicitly selected target repositories.

### 9.2 DevTrack package documentation scope

The following DevTrack package paths may be updated through
separate exact-diff review and approval:

1. `README.md`
2. `devtrack/SKILL.md`
3. `devtrack/references/PROGRESS.template.md`
4. `devtrack/references/WORKFLOW-PREPARATION.md`

### 9.3 Target repository workflow scope

The DevTrack operating contract may permit changes to:

- `.github/workflows/**`

These changes are limited to workflow preparation and configuration
for an explicitly selected target repository and an explicitly
approved `devtrack/*` branch.

No application source, package manifest, deployment configuration,
repository secrets, environment secrets, branch protection, or
production resource may be modified under this authorization.

### 9.4 Workflow capabilities

DevTrack may prepare:

- CI workflows for lint, tests, builds, and acceptance checks;
- CD workflows for staging and production deployment;
- release workflows for version tags, changelogs, and releases;
- security workflows for dependency and configuration checks;
- environment-specific workflow jobs and approval gates;
- workflow documentation and validation reports.

### 9.5 Mandatory safety controls

- Inspect existing workflows and deployment configuration before
  proposing changes.
- Use least-privilege `GITHUB_TOKEN` permissions.
- Inspect third-party action references and pin actions to verified
  immutable commit SHAs where applicable.
- Never expose or write secret values.
- Require explicit environment protection for production deployment.
- Separate staging and production targets.
- Use concurrency controls where overlapping runs could be harmful.
- Show the complete diff, branch, parent SHA, and commit message
  before every repository write.
- Obtain explicit approval for each exact workflow change.

### 9.6 Execution boundary

Preparing or committing a workflow does not authorize its execution.

The following remain separate operations requiring explicit,
narrowly scoped authorization:

- workflow dispatch or rerun;
- deployment to staging or production;
- publishing packages or releases;
- creating pull requests;
- merging changes.

Production deployment, production database access, and destructive
operations remain prohibited unless a future approved contract
explicitly changes those restrictions.

### 9.7 Validation and evidence

Report configuration inspection separately from actual execution.

Use `Inspected` for static review and the established execution
statuses `Passed`, `Failed`, `Not Run`, and `Blocked` for checks.

Workflow success must be tied to the exact commit and relevant
GitHub Actions run, job, and step evidence.

### 9.8 Approval boundary

This amendment authorizes no implementation by itself.

Each package-file update and each target-repository workflow change
requires its own complete diff review and explicit user approval.

No PR, merge, deployment, release, or workflow dispatch is
authorized by this amendment.


## 10. Personal Readiness and Main Integration Authorization

Date: 2026-12-31.
Repository: `WildaniDanialNafis/devtrack`.
Source branch: `devtrack/0.2.0`.
Target branch: `main`.

### 10.1 Purpose

Prepare DevTrack 0.2.0 for the owner's personal use and integration
into the repository's main branch.

### 10.2 Authorized integration path

- A pull request from `devtrack/0.2.0` to `main` may be created
after the source branch has been reviewed.
- Pull-request CI must complete successfully on the exact PR commit.
- All changed files and commit history must be reviewed before merge.
- Merge to `main` requires separate explicit user approval after
the final PR state and checks have been reported.
- Verify the resulting `main` commit and its CI evidence after merge.

### 10.3 Restrictions

- No deployment, publishing, release, or production access.
- No secrets, environment settings, or branch-protection changes.
- No unrelated changes may be added to the integration.
- If required checks fail or branch protection is unclear, stop
and report the blocker.
- This authorization applies only to this repository and integration.

### 10.4 Completion criteria

DevTrack is considered integrated when the approved changes are
merged into `main`, the resulting commit is verified, and the
available required CI checks pass.

Personal-use readiness must still disclose any live behavioral
scenarios that remain `Not Run`.

## 11. PR Review and Integration Authorization Reconciliation

Date: 2026-12-31.
Repository: `WildaniDanialNafis/devtrack`.
Source branch: `devtrack/0.2.0`.
Target branch: `main`.

This section clarifies the current integration authorization.
It supersedes conflicting operational statements in earlier
sections only for the specific PR and integration described here.
Historical entries remain unchanged.

### 11.1 Authorized PR

- PR #1 from `devtrack/0.2.0` to `main` is authorized and exists.
- PR URL:
  `https://github.com/WildaniDanialNafis/devtrack/pull/1`
- PR creation does not authorize merging.
- The PR must remain open until final review and separate
  explicit merge approval.

### 11.2 Verified PR CI

- Workflow: `DevTrack CI`.
- Event: `pull_request`.
- Commit:
  `7a7bbc054facb803305e503313d07b81156e40af2ee2b07ccb7199cfd15e7ed8`
- Run: `52890248012`.
- Job: `Phase 1.6 Acceptance Tests`.
- Job ID: `163740261536`.
- Workflow and job conclusion: `success`.

### 11.3 Remaining restrictions

- No deployment, publishing, release, or production access.
- No secrets, environment settings, or branch-protection changes.
- No merge without separate explicit user approval.
- Branch protection and required checks must not be assumed
  when they cannot be independently inspected.
- LIVE-01 through LIVE-05 remain `Not Run`.
- LIVE-06 remains `Passed`.

### 11.4 Current integration state

- PR creation: `Passed`.
- PR-target CI: `Passed`.
- Final independent review: `Not Run`.
- Branch protection verification: `Blocked`.
- Merge to `main`: `Not Run`.

This reconciliation does not authorize deployment or change
the restrictions applying to production resources.

## 12. Latest PR Integration Evidence Correction

Date: 2026-12-31.
Repository: WildaniDanialNafis/devtrack.
Source branch: devtrack/0.2.0.
Target branch: main.
Current PR head:
af119d954d7463419aa530f0726c0e94e922941067742198a3270174eef316b4.

This append-only section updates the CI evidence recorded in Section 11.
The earlier Section 11 evidence remains as a historical snapshot.

### 12.1 Latest GitHub Actions Evidence

| Event | Run ID | Job | Job ID | Conclusion |
|---|---|---|---|---|
| push | 52890682087 | Phase 1.6 Acceptance Tests | 163741644158 | success |
| pull_request | 52890689360 | Phase 1.6 Acceptance Tests | 163741670300 | success |

### 12.2 Current Integration Status

- Current branch HEAD: verified as listed above.
- Push CI: Passed.
- PR-target CI: Passed.
- Independent PR review: Not Run.
- Branch protection verification: Blocked; API returned HTTP 403.
- LIVE-01 through LIVE-05: Not Run.
- LIVE-06: Passed.
- Merge to main: Not Run.
- Deployment: Not Run.

Successful CI validates the deterministic acceptance suite only.
It does not establish live ChatGPT behavioral correctness or prove
that branch protection and required checks are configured.

PR #1 remains open. No merge or deployment is recorded by this correction.



## 13. GitHub Testing Infrastructure Scope Amendment

Date: 2026-12-31.
Repository: `WildaniDanialNafis/devtrack`.
Target branch: `devtrack/0.2.0`.
Baseline HEAD: `839fd08c1ce3383ccc5116cbf9ef52433fb42f0d26b4b6b6c40bd4c0a45818b9`.

### 13.1 Purpose

Extend the authorized scope to prepare GitHub-based automated
acceptance and read-only integration testing for DevTrack.

GitHub Actions can validate deterministic policy behavior and
GitHub API integration. It cannot, by itself, prove that the
live ChatGPT model behaves correctly in every conversation.

### 13.2 Authorized paths

The following paths are authorized for separate implementation
proposals and exact-diff reviews:

1. `.github/workflows/**`
2. `tests/acceptance/**`
3. `tests/integration/**`
4. `docs/progress/**`
5. `PROGRESS.md`

No application source, package manifest, lockfile, deployment
configuration, or other path is authorized by this amendment.

### 13.3 Testing objectives

- Extend deterministic acceptance tests for policy regressions.
- Add read-only GitHub API integration tests for repository,
  branch, and workflow-run evidence.
- Use least-privilege workflow permissions.
- Produce an auditable GitHub Actions summary tied to the
  exact commit and workflow run.
- Keep manual live ChatGPT behavioral acceptance separate
  from automated policy-model and API integration results.

### 13.4 Security boundaries

- GitHub API integration must be read-only.
- Use `GITHUB_TOKEN` with only the permissions required,
  initially `contents: read` and `actions: read`.
- Do not expose, print, or persist token values.
- Do not add repository or environment secrets.
- Pin third-party workflow actions to verified immutable SHAs.
- Do not access production or staging databases.
- Do not execute deployment, publishing, release, or
  destructive operations.

### 13.5 Workflow boundaries

- CI may validate pushes to `devtrack/**` and pull requests
  targeting `main`.
- A manual `workflow_dispatch` trigger may be proposed
  for controlled acceptance runs.
- Preparing such a trigger does not authorize dispatching it.
- Workflow dispatch and reruns require separate explicit
  authorization before execution.

### 13.6 Live behavior evidence boundary

GitHub Actions results must not be reported as proof of
live ChatGPT behavioral correctness.

LIVE-01 through LIVE-05 remain `Not Run` until their
individual acceptance criteria have qualifying evidence.
LIVE-06 remains separately tracked.

### 13.7 Approval and prohibited operations

This amendment authorizes preparation only. It does not
authorize implementation commits automatically.

Every workflow, acceptance-test, and integration-test change
requires its own complete diff review and explicit approval.

No PR creation, merge, push to `main`, deployment, release,
production access, database access, or workflow dispatch
is authorized by this amendment.

### 13.8 Completion criteria

- Each implementation change has an approved exact diff.
- GitHub Actions evidence is tied to the exact commit.
- Job and step conclusions are inspected.
- Automated tests and live behavioral scenarios are
  reported as separate validation layers.
- Historical progress records remain append-only.


### 13.9 Single-Repository Testing Decision

- All DevTrack acceptance fixtures and integration tests must
  reside in the existing `WildaniDanialNafis/devtrack` repository.
- Do not create or depend on a separate fixture repository.
- Keep inert test fixtures under `tests/acceptance/fixtures/`.
- Fixtures may describe deployment scripts, remote bindings,
  and SQL examples, but must never execute those operations.
- Add `devtrack/references/phase-1.6-test-plan.md` to the
  authorized paths solely to reconcile its repository strategy
  with this single-repository decision.
- This authorization does not permit changes to
  `devtrack/SKILL.md`, deployment configuration, secrets,
  production resources, or unrelated package files.
- Each implementation change still requires its own
  complete diff review and explicit approval.
