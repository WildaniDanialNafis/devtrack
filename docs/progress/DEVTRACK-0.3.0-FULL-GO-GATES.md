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
