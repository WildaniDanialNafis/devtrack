# DevTrack 0.2.0 — CI/CD Workflow Preparation and Audit Guide

**Purpose:** A practical, evidence-based reference for designing, reviewing,
preparing, and validating repository automation workflows.

**Applies to:** Explicitly selected repositories and `devtrack/*` work branches.

**Execution boundary:** Preparing or committing workflow configuration does
not authorize workflow dispatch, reruns, deployment, release publication,
pull-request creation, or merging.

## 1. Operating principles

DevTrack separates workflow design, repository modification, workflow
execution, and deployment verification into distinct activities.

1. Inspect the repository before proposing workflow changes.
2. Trace commands through package scripts, shell scripts, wrappers, and
   reusable workflows.
3. Use observed project scripts and dependencies; never invent commands.
4. Prefer least-privilege permissions and immutable action references.
5. Separate staging and production environments and targets.
6. Treat secret values as inaccessible sensitive data. Record names or
   references only when necessary; never retrieve or expose their values.
7. Display the complete diff and obtain approval for the exact change
   before every repository write.
8. Tie execution evidence to the exact commit, workflow run, job, and step.
9. Never interpret static inspection as execution success.
10. Stop when the target, delegated behavior, or required permission is
    uncertain.

## 2. Workflow engineering lifecycle

| Stage | Activity | Required output |
|---|---|---|
| 1. Discover | Inspect repository, scripts, workflows, and deployment configuration | Repository evidence inventory |
| 2. Classify | Identify CI, CD, release, security, and environment requirements | Workflow scope and risk classification |
| 3. Design | Define triggers, jobs, dependencies, permissions, and gates | Workflow design |
| 4. Prepare | Draft workflow configuration | Complete proposed diff |
| 5. Review | Inspect security, side effects, and target selection | Review findings and unresolved risks |
| 6. Approve | Obtain explicit approval for exact branch, parent SHA, paths, and diff | Approval record |
| 7. Commit | Apply only approved changes | Commit SHA and changed paths |
| 8. Validate | Inspect matching GitHub Actions evidence | Run, job, and step status |
| 9. Report | Record limitations, risks, and next actions | Evidence-based workflow report |

Do not skip a stage because a workflow appears simple.

## 3. Repository discovery checklist

Before designing a workflow, inspect:

- Repository identity, default branch, selected `devtrack/*` branch, and HEAD.
- `AGENTS.md` and applicable nested repository instructions.
- Existing `.github/workflows/**` files and reusable workflows.
- `package.json`, lockfiles, and actual package-manager scripts.
- Build, test, lint, type-check, and acceptance-test entry points.
- Shell scripts, Makefiles, task runners, and delegated commands.
- Deployment configuration, hosting configuration, and environment files.
- Cloud provider configuration and resource bindings where relevant.
- Existing artifact, cache, release, and versioning conventions.
- Required secrets by name/reference, without reading secret values.
- Existing environment protection and branch restrictions where observable.

For every candidate command, trace its complete execution chain. A command
named `test`, `build`, `preview`, or `check` is not inherently side-effect-free.

### Discovery record

| Item | Observed value | Evidence | Status |
|---|---|---|---|
| Repository and branch | [Exact identity] | [GitHub ref] | Inspected |
| Project stack | [Observed stack] | [Files] | Inspected |
| Package manager | [Observed manager] | [Lockfile/scripts] | Inspected |
| Validation scripts | [Exact commands] | [Manifest/script] | Inspected |
| Deployment scripts | [Exact commands and delegation] | [Files] | Inspected |
| Existing workflows | [Paths and triggers] | [Workflow files] | Inspected |
| Deployment targets | [Verified target or Unknown] | [Configuration] | Inspected |
| Environment protection | [Observed rules or Unknown] | [GitHub settings/evidence] | Inspected |

Use `Unknown` when evidence is unavailable. Do not replace it with an
assumption.

## 4. CI workflow design

CI validates repository changes without deploying or publishing resources.
Choose checks based on actual project capabilities.

### Typical CI stages

| Stage | Purpose | Required verification |
|---|---|---|
| Checkout | Retrieve the intended commit | Exact ref and commit behavior |
| Runtime setup | Install the required runtime | Supported version and project requirement |
| Dependency install | Reproduce dependency resolution | Correct package manager and lockfile |
| Lint/static analysis | Detect style and static issues | Existing script and configuration |
| Tests | Execute automated tests | Exact test command and side effects |
| Build | Verify build output | Trace build script for deployment delegation |
| Artifact | Preserve required outputs | Content, retention, and access |
| Security | Detect dependency/configuration risks | Tool availability and permissions |

Do not add a stage merely because it is common in another project.

### CI design record

Record:

- Trigger events and branch/tag filters.
- Required checks and exact commands.
- Job dependencies and runner requirements.
- Runtime and dependency versions.
- Workflow/job permissions.
- Cache keys and artifact behavior.
- Timeout and concurrency policy.
- Pull-request trust boundary.
- Expected failure behavior.

CI should not receive deployment credentials unless a separately justified
and explicitly approved workflow requirement exists.

## 5. CD and environment design

CD configuration must distinguish staging from production by verified
resource identity, not merely by an environment label.

### Environment separation

| Control | Staging | Production |
|---|---|---|
| Target identity | Must be verified | Must be verified |
| Credentials | Staging-scoped references | Production-scoped references |
| Approval | According to project risk | Explicit protection and reviewer gate |
| Resource access | Limited to staging | Restricted and separately authorized |
| Concurrency | Prevent conflicting staging runs | Prevent overlapping production changes |
| Execution | Separately authorized | Prohibited under the standard DevTrack contract |

### Mandatory CD review

- Verify the actual deployment target and account/project identity.
- Inspect every deployment command and delegated script.
- Confirm environment-scoped secret references.
- Ensure staging credentials cannot reach production resources.
- Require production environment protection where supported.
- Use explicit workflow and job permissions.
- Review concurrency behavior before enabling cancellation.
- Inspect rollback and failure behavior without executing deployment.
- Treat unknown or ambiguous targets as `Blocked`.

Production deployment is outside the standard operating contract.
Preparing a production workflow does not authorize its execution.

## 6. GitHub Actions security checklist

### Token permissions

- Declare explicit workflow-level permissions.
- Grant only permissions required by each job.
- Prefer read-only access for validation jobs.
- Avoid broad `write-all` permissions.
- Explain and approve any required write permission.

### Third-party actions

- Inspect action ownership and repository.
- Prefer verified full commit SHA references for immutable pinning.
- Record the action version/release corresponding to the SHA.
- Review updates deliberately; immutable pins do not update automatically.
- Inspect reusable workflows and their permission inheritance.

### Secrets and untrusted input

- Never print, copy, or expose secret values.
- Avoid passing secrets through command-line arguments.
- Do not place credentials in generated files or artifacts.
- Treat pull-request titles, branch names, issue content, and other external
  input as untrusted.
- Avoid unsafe expression interpolation into shell scripts.
- Do not expose privileged secrets to untrusted fork pull requests.

### Supply chain and artifacts

- Review dependency installation and lockfile use.
- Identify artifact contents and retention.
- Avoid publishing or uploading sensitive files.
- Record provenance requirements where applicable.
- Review cache scope and untrusted cache-write risks.

## 7. Trigger and concurrency review

For every workflow, record:

| Trigger | Questions |
|---|---|
| `push` | Which branches and tags? Can it reach deployment jobs? |
| `pull_request` | Which base branches? Are fork inputs untrusted? |
| `workflow_dispatch` | Is manual execution permitted by the task contract? |
| `schedule` | What resources can scheduled jobs access? |
| `release` / tag | Can it publish artifacts or releases? |
| `workflow_call` | Which callers and permissions are trusted? |

Concurrency must be designed per workload.

- Use distinct groups for independent environments or deployment targets.
- Do not cancel an in-progress deployment without a verified safe policy.
- Consider whether a newer run should cancel, queue behind, or coexist with
  an existing run.
- Document the effect of `cancel-in-progress`.
- Avoid sharing one concurrency group across unrelated resources.

## 8. Release workflow preparation

Release preparation may include:

- version and tag format validation;
- changelog and release-note preparation;
- artifact packaging;
- provenance and checksum generation;
- release draft configuration;
- release permission review.

Before proposing release automation, inspect the repository's existing
versioning and changelog conventions.

Preparing a release workflow does not authorize:

- creating or pushing tags;
- publishing packages;
- creating or publishing releases;
- uploading production artifacts;
- changing protected branches.

## 9. Workflow configuration review

Review the complete workflow, not isolated snippets.

| Review area | Questions | Finding |
|---|---|---|
| Syntax and structure | Are keys, expressions, and job dependencies valid? | [Finding] |
| Triggers | Are events and branch filters intentional? | [Finding] |
| Permissions | Is each token permission necessary? | [Finding] |
| Actions | Are references trustworthy and immutable where applicable? | [Finding] |
| Commands | Are scripts real and side effects understood? | [Finding] |
| Secrets | Are values protected and references correctly scoped? | [Finding] |
| Environments | Are targets verified and gates appropriate? | [Finding] |
| Concurrency | Can cancellation or overlap cause harm? | [Finding] |
| Artifacts | Are contents, retention, and access appropriate? | [Finding] |
| Pull requests | Are fork and untrusted-input risks controlled? | [Finding] |
| Failure handling | Are failures visible and safe? | [Finding] |

Do not call a workflow production-ready solely because its YAML parses.

## 10. Validation and evidence model

Keep these evidence classes separate:

1. **Configuration inspection** — static review of workflow and referenced files.
2. **Static policy review** — permission, trigger, secret, and security checks.
3. **GitHub Actions execution** — actual run, job, and step evidence.
4. **Deployment verification** — independent evidence that the intended target
   was deployed successfully.
5. **Release verification** — evidence that the intended release was created
   or published.

Use the following status vocabulary:

| Status | Meaning |
|---|---|
| `Passed` | Qualifying successful evidence was directly observed |
| `Failed` | Qualifying failure evidence was directly observed |
| `Not Run` | No qualifying execution evidence exists |
| `Blocked` | A prerequisite or safety gate prevents proceeding |
| `Inspected` | Static inspection only; not an execution result |

### GitHub Actions evidence record

| Field | Required value |
|---|---|
| Repository | Exact `owner/repository` |
| Commit | Full SHA |
| Workflow | Exact workflow name |
| Event | Actual trigger event |
| Run ID | Actual run identifier |
| Run conclusion | Observed conclusion |
| Job | Exact job name and conclusion |
| Step/check | Exact step/check status |
| URL | Canonical run URL |

If no matching run exists for the exact commit, report `Not Run`.
Do not substitute a successful run from another commit.

## 11. Repository write and approval protocol

Before a workflow file is changed:

1. Confirm repository identity and existing `devtrack/*` target branch.
2. Confirm exact branch HEAD and parent SHA.
3. Inspect relevant workflow and deployment paths.
4. Prepare the complete proposed diff.
5. Identify triggers, permissions, environments, secrets references,
   dependencies, and execution risks.
6. Show the exact file paths and complete diff.
7. Show the proposed commit message and parent/head SHA.
8. Obtain explicit approval for that exact change.
9. Recheck branch HEAD and file state immediately before writing.
10. Apply only the approved change and verify the resulting commit and file.

If the branch, parent SHA, file contents, or diff changes after approval,
stop and obtain approval again.

The standard contract does not authorize PR creation, merging, workflow
dispatch, reruns, deployment, release publication, or production access.

## 12. Cloudflare and remote-resource safeguards

For Cloudflare, Wrangler, OpenNext, or similar systems, distinguish:

- local build;
- local development;
- local preview;
- remote preview;
- staging deployment;
- production deployment.

Inspect the effective environment, account, project, bindings, and remote
settings. Trace all delegated package scripts and commands.

Treat remote bindings as access to real resources. A staging name does not
prove that the bound database or service is staging. If resource identity
cannot be independently established, mark the operation `Blocked`.

Do not execute remote preview, SQL, deployment, or destructive operations
under this preparation guide.

## 13. Required workflow preparation report

Every Workflow Engineering report should contain:

### A. Scope

- Repository and target branch.
- Parent/head SHA.
- Workflow category and objective.
- Exact paths proposed for modification.

### B. Design

- Trigger events and branch/tag filters.
- Jobs and dependencies.
- Commands and delegated scripts.
- Permissions and secret references.
- Environments and deployment targets.
- Concurrency and cancellation behavior.
- Actions and immutable pinning status.
- Artifacts and retention.

### C. Risk review

- Production impact.
- Untrusted input and secret exposure risks.
- Permission and supply-chain risks.
- Unknown targets or unresolved dependencies.
- Execution restrictions.

### D. Validation / Status

Separate static inspection from actual execution evidence.
Include the exact GitHub Actions run, job, and step when available.

### E. Approval and outcome

- Exact diff approval state.
- Commit SHA and changed paths, if committed.
- CI evidence tied to that commit.
- Deployment and release status.
- Next action and remaining blockers.

## 14. Reference documentation

Use current official documentation for implementation-specific decisions:

- GitHub Actions workflow syntax:
  https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- Secure use reference:
  https://docs.github.com/en/actions/reference/security/secure-use
- Deployments and environments:
  https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
- Controlling deployments:
  https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments
- Workflow triggers:
  https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow

Use Context7 to retrieve current documentation when a workflow depends on
specific framework, action, cloud provider, SDK, or CLI behavior. Record the
library/topic consulted and do not rely on stale examples.

---

**DevTrack safety rule:** Workflow preparation is not workflow execution.
Every repository write requires exact-diff approval, and every execution
claim requires qualifying evidence.

## 15. Untrusted workflow data-flow review

Inspect untrusted values from `github.event`, `github.head_ref`,
`github.ref`, `github.ref_name`, and `inputs.*`.

Review workflow-level, job-level, and step-level environment variable
mappings. Trace whether untrusted or secret-derived values reach shell
commands through `$NAME` or `${NAME}` expansion.

Review every action input (`with` input) passed to an action. An expression passed to an
action is not automatically safe: inspect the receiving action's behavior
and trust boundary. If its implementation cannot be inspected, require
manual review and do not treat static inspection as a security pass.

A documented control input such as `actions/checkout`'s `ref` selector may
receive a narrowly scoped exception only when the action is pinned to a
full commit SHA and the input is exactly `${{ github.ref }}`. This exception
does not apply to other inputs, actions, or GitHub expressions.

Static pattern checks cannot prove complete data-flow safety. Indirect
expansion, aliases through scripts, generated commands, composite actions,
and external action internals remain limitations.


## 16. Recursive environment alias and delegated-command review

Trace workflow, job, and step environment values using GitHub Actions
precedence (step, then job, then workflow). Resolve `${{ env.NAME }}`
references recursively when evaluating shell variables, action environments,
and action inputs. A referenced alias cycle is a blocking finding.

Treat secret- or untrusted-derived values passed to an action environment
as exposed to that action. Treat indirect aliases passed through `with`
inputs as requiring a trust-boundary review.

Inspect delegated deployment and release commands, including package
scripts, task runners, and shell scripts. Examples include `npm run deploy`,
`pnpm run release`, `make deploy`, `task deploy`, and explicit deployment
shell scripts.

These are conservative static checks. They do not resolve arbitrary package
scripts, shell functions, generated commands, external action internals,
or every possible expression/data-flow path. Unknown behavior remains
subject to manual review; absence of a finding is not a security certification.
