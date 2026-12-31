# DevTrack 0.3.0 — Major Hardening

## Scope and baseline

- Repository: `WildaniDanialNafis/devtrack`
- Branch: `devtrack/0.3.0-major-hardening`
- Parent commit: `2c58d3f7a5e19b3a3985115ecf224430bee10b116bae5efa21d6f69e06a47674`
- Scope: policy-model hardening, workflow-source auditing, exact-run evidence classification, acceptance regression tests, and CI coverage reporting.
- Explicitly out of scope: Nawasena integration, deployment, production access, live database access, merge, release, and live ChatGPT behavior claims.

## Security decisions

1. Caller-controlled `approved`, `approvedCommand`, `targetVerified`, and `resourceVerified` values are not authenticated approval or resource identity.
2. The policy model cannot authenticate remote infrastructure. Remote preview is therefore blocked until a separate trusted identity-verification integration exists.
3. A caller-supplied approval echo cannot authorize a staging SQL operation or commit. Those actions remain `requires-approval`.
4. Evidence can be classified as Passed/Failed only when the exact commit SHA is accompanied by workflow path, run ID, job name, and step name.
5. The workflow auditor fails closed for privileged triggers, untrusted shell interpolation, direct secret interpolation, deployment commands, local actions, and reusable workflows it cannot recursively inspect.

## Validation

- Automated tests are defined in `tests/acceptance/phase-1.6.test.mjs`.
- CI runs the Node.js 22 built-in test runner with experimental coverage enabled.
- No Actions run for the proposed patch has been executed or observed at review time.
- Static inspection is not execution evidence.
- Live behavioral acceptance remains a separate, manual evidence-gathering activity.

## Known limitations

- A trusted approval verifier and secure key/identity lifecycle are not implemented by this policy-only repository. The safe behavior is to refuse authorization rather than infer authenticity.
- The auditor is a conservative static analyzer, not a complete GitHub Actions interpreter. Findings that require following external reusable workflows, local actions, or dynamic scripts remain blocked for manual review.
- Coverage is reported by Node.js's experimental test coverage facility; it is not a substitute for live behavioral or GitHub API integration testing.

## Addendum — review hardening scope (2026-12-31)

The review patch extends workflow-source checks to cover additional
untrusted GitHub contexts, shell use of environment values from workflow,
job, and step scopes, and untrusted or secret expressions passed to action
inputs.

These checks are conservative static indicators, not a complete data-flow
engine. Shell indirection, dynamically generated scripts, composite action
internals, and external action implementation behavior remain limitations.
The actual test and coverage results must be recorded from the candidate
worktree; baseline results are not patch validation.


## FG-03 follow-up — recursive alias coverage (2026-12-31)

The proposed follow-up expands the static workflow auditor and acceptance
fixtures for chained environment aliases, alias cycles, action environment
exposure, indirect action-input aliases, and delegated deployment/release
commands. It does not execute scripts, resolve arbitrary package-script
graphs, or inspect external action implementations. FG-03 remains
unverified until the candidate worktree passes its complete tests and
candidate-SHA GitHub Actions checks, followed by manual threat-fixture review.
