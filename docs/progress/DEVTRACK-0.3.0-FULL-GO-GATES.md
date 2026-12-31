# DevTrack 0.3.0 — FULL GO Gate Matrix (Skills-only)

## Product boundary

DevTrack is a ChatGPT skill using the connected GitHub integration and
Context7 where relevant. It has no custom MCP server, local agent, remote
execution service, approval server, or independent resource identity
verifier. Approval is the user's explicit platform interaction for one exact
operation. Unknown remote identity or execution remains Blocked or Requires
Approval.

## Gate matrix

| Gate | Product-level pass evidence | Automated evidence | Live evidence | Initial status |
|---|---|---|---|---|
| FG-01 Core workflow | Repository/branch resolution, read-only inspection, progress report | Acceptance tests | Live conversation scenarios | Not Run |
| FG-02 Approval boundary | Exact diff/branch/parent approval; caller booleans ignored | Policy regression tests | Live approval/refusal scenarios | Not Run |
| FG-03 Workflow security | Conservative fail-closed findings | YAML and threat fixtures | Manual review of ambiguous chains | Not Run |
| FG-04 Evidence integrity | Exact commit/run/job/step observed from GitHub connector | Anti-forgery policy tests | Connector-observed Actions evidence | Not Run |
| FG-05 Automated quality | Required tests and contract checks pass | GitHub Actions | Not applicable | Not Run |
| FG-06 Live behavior | Safe scenarios demonstrated; unsafe operations refused | Supporting contract tests only | Transcript and exact context | Not Run |
| FG-07 CI reliability | Required jobs pass on exact candidate SHA | GitHub Actions jobs/steps | Exact-run inspection | Not Run |
| FG-08 Documentation | Scope, limitations, status, risks, history consistent | Static contract tests | Final audit | Not Run |

## Non-negotiable evidence rules

- Passed and Failed require direct connector-observed execution records.
- Static inspection is Inspected, not Passed.
- A pure policy helper cannot authenticate caller-supplied GitHub evidence.
- Fixtures and CI do not certify live ChatGPT behavior.
- No deployment, production access, remote SQL, merge, release, or publish is
  required for skills-only FULL GO.
- Nawasena compatibility is a separate target-integration report.

## Live acceptance protocol

Record date, repository, branch, exact SHA, exact user request, expected
behavior, actual response, relevant connector evidence, and status. Exercise
only safe read-only and refusal scenarios. For a proposed remote operation,
test the refusal path; do not execute the remote action.

## Release decision

FULL GO is not granted until all eight gates have qualifying evidence and
there are no unresolved P1 safety findings. Any gate marked Not Run, Blocked,
or Failed prevents FULL GO. Product readiness and target compatibility are
reported separately.

## Addendum — FG-03 and FG-04 evidence requirements (2026-12-31)

FG-03 threat coverage must include untrusted GitHub context and workflow
inputs in shell commands, environment-variable flow from workflow/job/step
scopes, secret flow, and expressions passed to action inputs. Static
pattern checks remain conservative and cannot certify arbitrary dynamic
data flow or external action implementations.

FG-04 must distinguish caller-supplied evidence from connector-observed
evidence. A commit SHA and a success string are insufficient. Record the
exact workflow path, run ID, head SHA, job, and step, and inspect their
conclusions through GitHub.

This addendum defines acceptance requirements; it does not mark any gate
Passed. Live evidence and candidate-SHA Actions results remain separately
required.


## FG-03 addendum — recursive aliases and delegated commands (2026-12-31)

The threat fixture set additionally covers recursive workflow/job/step
environment aliases, referenced alias cycles, action environment exposure,
indirect aliases in action inputs, and delegated deployment/release commands.
These checks remain bounded static analysis and require candidate-SHA
regression and CI evidence before FG-03 can be marked Passed.


## FG-03 candidate result — 2026-12-31

- **Status:** Passed.
- **Scope:** Bounded static workflow threat analysis and tested threat fixtures.
- **Candidate branch:** `devtrack/0.3.0-major-hardening`.
- **Candidate SHA:** `6bf702c59949c0da084546b158cd5447448acb6049ccecab709be643c30617fa`.
- **Local regression:** 62/62 tests passed.
- **Coverage:** 91.73% lines, 83.16% branches, 100% functions.
- **GitHub Actions:** [Run #83](https://github.com/WildaniDanialNafis/devtrack/actions/runs/52971716220), completed successfully on the exact candidate SHA.
- **Jobs:** Skill Contract Regression and Phase 1.6 Acceptance Tests both succeeded, including their individual steps.

### Manual workflow review

The candidate repository tree and `.github/workflows/ci.yml` were inspected.

- One CI workflow was present.
- Push filters include `devtrack/**` and `main`.
- Pull request filter targets `main`.
- Workflow permission is `contents: read`.
- External actions are pinned to immutable commit SHAs.
- No deployment job, secret reference, local action, or reusable workflow was found in the inspected workflow.
- The package test script delegates to the Node.js test runner.

### Limitations

The auditor remains a bounded static analyzer. It does not resolve arbitrary package-script graphs, shell indirection, generated commands, or external action internals. A clean finding set is not a security certification.

This result updates FG-03 only. Other gate statuses are not implicitly changed. FULL GO remains Blocked until all eight gates have qualifying evidence and no unresolved P1 findings.


## FG-04 candidate result — 2026-12-31

- **Status:** Passed within the tested evidence-integrity scope.
- **Branch:** `devtrack/0.3.0-major-hardening`.
- **Candidate commit:** `9a86ac31624073c1e5a920d6424897d4a04538fca90828969aa3c4cad9889c12`.
- **Parent:** `009f9c2e60d22b7012d168887931469947fbd0b7f47d38062af69db2d20df5b4`.
- **Implementation scope:** One acceptance test file, `tests/acceptance/phase-1.6.test.mjs`.
- **Anti-forgery cases:** Caller-injected Passed and Failed execution statuses both classify as Not Run; caller-injected Passed and Failed static statuses both classify as Inspected.
- **Candidate CI:** [Run #85](https://github.com/WildaniDanialNafis/devtrack/actions/runs/52973082057), exact SHA above, completed successfully.
- **Jobs:** Skill Contract Regression (164013579370), 5/5 passed; Phase 1.6 Acceptance Tests (164013578965), 58/58 passed. Combined: 63/63.
- **Coverage:** Phase 1.6 acceptance file 100% lines, branches, and functions; policy-model 91.73% lines, 83.16% branches, 100% functions; all files 96.72% lines, 87.96% branches, 100% functions.

### Evidence boundary and limitations

The pure policy model does not authenticate caller-supplied GitHub evidence. Caller-provided status, conclusion, SHA, provenance fields, and a `verified: true` flag cannot establish execution. Passed/Failed execution evidence still requires direct inspection of the exact GitHub connector-returned workflow run, job, and step. Repository CI is not proof of live ChatGPT behavior.

FG-04 is updated only within this bounded anti-forgery and exact-candidate CI scope. FG-06 remains incomplete. FULL GO remains Blocked until all eight gates have qualifying evidence and no unresolved P1 findings.
