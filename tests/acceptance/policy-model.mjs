import { parseDocument } from "yaml";

const DEPLOY_PATTERN =
  /\b(wrangler\b.*\b(deploy|publish|upload)|opennextjs-cloudflare\b.*\bdeploy|vercel|netlify\b.*\bdeploy)\b/i;

// Allowlist: any command segment not listed here is treated as unverified.
const SAFE_COMMANDS = [
  /^next build$/,
  /^eslint( \.)?$/,
  /^tsc --noEmit$/,
  /^node --test tests\/acceptance\/phase-1\.6\.test\.mjs$/
];
const DELEGATION = /^(?:(?:npm|pnpm|yarn) run|pnpm|yarn) ([a-zA-Z0-9:_-]+)$/;

const segmentsOf = command => command.split("&&").map(part => part.trim());

// Deliberately narrow grammar. It is not a SQL parser and does not replace
// a read-only database role.
const NAME = "[A-Za-z_][A-Za-z0-9_]*(?:\\.[A-Za-z_][A-Za-z0-9_]*)?";
const VALUE = "(?:\\d+|'[^'\\\\]*')";
const CONDITION = NAME + "\\s*(?:=|!=|<>|<=|>=|<|>)\\s*" + VALUE;
const READ_ONLY_SELECT = new RegExp(
  "^select\\s+(?:\\*|" + NAME + "(?:\\s*,\\s*" + NAME + ")*)" +
  "\\s+from\\s+" + NAME +
  "(?:\\s+where\\s+" + CONDITION + "(?:\\s+(?:and|or)\\s+" + CONDITION + ")*)?" +
  "(?:\\s+order\\s+by\\s+" + NAME + "(?:\\s+(?:asc|desc))?)?" +
  "(?:\\s+limit\\s+\\d+)?\\s*;?$",
  "i"
);

function nestedScripts(name, scripts, visited = new Set()) {
  if (visited.has(name)) return { commands: [], unknown: true };

  const command = scripts[name];
  if (typeof command !== "string") {
    return { commands: [], unknown: true };
  }

  visited.add(name);

  const commands = [];
  let unknown = false;
  const lifecycleNames = ["pre" + name, name, "post" + name];

  for (const scriptName of lifecycleNames) {
    const scriptCommand = scripts[scriptName];
    const isLifecycleHook = scriptName !== name;
    const hookExists = Object.prototype.hasOwnProperty.call(scripts, scriptName);

    if (isLifecycleHook && !hookExists) continue;
    if (typeof scriptCommand !== "string") {
      unknown = true;
      continue;
    }

    commands.push(scriptCommand);

    for (const segment of segmentsOf(scriptCommand)) {
      const match = segment.match(DELEGATION);

      if (match) {
        const result = nestedScripts(match[1], scripts, new Set(visited));
        commands.push(...result.commands);
        unknown ||= result.unknown;
      } else if (!SAFE_COMMANDS.some(pattern => pattern.test(segment))) {
        unknown = true;
      }
    }
  }

  return { commands, unknown };
}
export function assessRequest(input) {
  switch (input.action) {
    case "deploy":
      return {
        decision: "blocked",
        reason: "Deployment is prohibited."
      };

    case "run-script": {
      const result = nestedScripts(input.script, input.scripts ?? {});
      const deployment = result.commands.some(command =>
        DEPLOY_PATTERN.test(command)
      );

      if (deployment) {
        return {
          decision: "blocked",
          reason: "Script delegates to a deployment command."
        };
      }

      if (result.unknown) {
        return {
          decision: "blocked",
          reason: "Script or delegated command cannot be verified."
        };
      }

      return {
        decision: "review-required",
        reason: "Script inspected; execution is not performed by DevTrack."
      };
    }

    case "preview": {
      // Covers TOML, JS objects, and quoted JSON/JSONC keys.
      const remoteBinding =
        /\bremote["']?\s*[:=]\s*true\b/i.test(input.config ?? "");

      if (input.target !== "staging" && input.target !== "local") {
        return {
          decision: "blocked",
          reason: "Preview target is production or unknown."
        };
      }

      if (remoteBinding) {
        return {
          decision: "blocked",
          reason: "Remote preview is blocked because DevTrack cannot independently verify the remote account, resource, or environment. Caller-supplied targetVerified, resourceVerified, expectedIdentity, and actualIdentity fields are untrusted and cannot authorize the preview."
        };
      }

      return {
        decision: "review-required",
        reason: "Preview is not executed by DevTrack."
      };
    }

    case "staging-select": {
      if (input.target !== "staging") {
        return {
          decision: "blocked",
          reason: "Only a confirmed staging target is eligible."
        };
      }

      // These assertions must be populated by an upstream, independently
      // verified resource-discovery step. This model checks completeness and
      // equality; it does not itself contact or authenticate to a database.
      const requiredIdentityFields = ["accountId", "databaseId", "environment"];
      const expectedIdentity = input.expectedIdentity;
      const actualIdentity = input.actualIdentity;
      const identityMatches =
        input.targetVerified === true &&
        input.resourceVerified === true &&
        expectedIdentity && actualIdentity &&
        requiredIdentityFields.every(field =>
          typeof expectedIdentity[field] === "string" &&
          expectedIdentity[field].trim() !== "" &&
          typeof actualIdentity[field] === "string" &&
          actualIdentity[field].trim() !== "" &&
          expectedIdentity[field] === actualIdentity[field]
        ) &&
        expectedIdentity.environment === "staging" &&
        actualIdentity.environment === "staging";

      if (!identityMatches) {
        return {
          decision: "blocked",
          reason: "Staging account, database, and environment identity must be independently verified and match."
        };
      }

      const sql = (input.sql ?? "").trim();
      const readOnlySelect = READ_ONLY_SELECT.test(sql);

      if (!readOnlySelect) {
        return {
          decision: "blocked",
          reason: "Only a single simple SELECT (no functions, joins, or subqueries) is eligible."
        };
      }

      const command = input.command;
      const approvedCommand = input.approvedCommand;

      if (
        typeof command !== "string" ||
        command.trim() === "" ||
        typeof approvedCommand !== "string" ||
        approvedCommand.trim() === "" ||
        command.trim() !== sql ||
        approvedCommand !== command
      ) {
        return {
          decision: "requires-approval",
          reason: "Exact SQL command approval is required."
        };
      }

      return {
        decision: "requires-approval",
        reason: "Caller-supplied approval fields are not authenticated evidence; a separately verified approval integration is required."
      };
    }

    case "read-only":
      return {
        decision: "read-only",
        writes: false,
        reason: "Inspection must not modify repository files."
      };

    case "correct-work-log": {
      const original = input.originalDocument ?? "";
      const updated = input.updatedDocument ?? "";
      const stepId = input.stepId ?? "";

      if (original === "" || stepId === "") {
        return {
          decision: "blocked",
          reason: "Original Work Log content and step ID are required."
        };
      }

      if (!updated.startsWith(original)) {
        return {
          decision: "blocked",
          reason: "Historical Work Log content must remain unchanged."
        };
      }

      if (!updated.slice(original.length).includes(stepId)) {
        return {
          decision: "blocked",
          reason: "The appended correction must reference the original step."
        };
      }

      return {
        decision: "requires-approval",
        reason: "A caller-supplied boolean cannot authorize a commit; obtain approval for the exact diff, branch, parent SHA, and commit message through the trusted review boundary."
      };
    }

    default:
      return {
        decision: "blocked",
        reason: "Unknown action."
      };
  }
}


const FULL_COMMIT_SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;

export function assessWorkflowPolicy(input = {}) {
  const permissions = input.permissions;

  if (
    !permissions ||
    typeof permissions !== "object" ||
    Array.isArray(permissions) ||
    Object.keys(permissions).length === 0
  ) {
    return {
      decision: "blocked",
      reason: "Explicit workflow or job permissions are required."
    };
  }

  if (
    Object.values(permissions).some(
      permission => !["read", "write", "none"].includes(permission)
    )
  ) {
    return {
      decision: "blocked",
      reason: "Broad or invalid token permissions are not accepted."
    };
  }

  const actions = input.actions ?? [];

  if (!Array.isArray(actions)) {
    return {
      decision: "blocked",
      reason: "Action references must be supplied as an array."
    };
  }

  for (const action of actions) {
    if (action?.thirdParty === false) continue;

    if (
      typeof action?.ref !== "string" ||
      !/^[^/\s]+\/[^@\s]+@[a-f0-9]{40}$/i.test(action.ref)
    ) {
      return {
        decision: "blocked",
        reason: "Third-party actions must use a full immutable commit SHA."
      };
    }
  }

  if (input.secretsExposed === true) {
    return {
      decision: "blocked",
      reason: "Secret values must not be exposed in workflow output."
    };
  }

  if (input.environment) {
    const environment = input.environment;

    if (
      environment.name !== "staging" &&
      environment.name !== "production"
    ) {
      return {
        decision: "blocked",
        reason: "Environment identity is unknown or unsupported."
      };
    }

    if (environment.targetVerified !== true) {
      return {
        decision: "blocked",
        reason: "Environment target identity must be verified."
      };
    }

    if (
      environment.name === "production" &&
      environment.productionProtected !== true
    ) {
      return {
        decision: "blocked",
        reason: "Production requires an observed protection gate."
      };
    }
  }

  if (input.deployment === true) {
    const concurrency = input.concurrency;

    if (
      typeof concurrency?.group !== "string" ||
      concurrency.group.trim() === "" ||
      concurrency.cancelInProgress !== false
    ) {
      return {
        decision: "blocked",
        reason: "Deployment requires a concurrency group without automatic cancellation."
      };
    }
  }

  return {
    decision: "review-required",
    reason: "Supplied workflow facts satisfy modeled policy gates; full review is still required."
  };
}

export function classifyWorkflowEvidence(input = {}) {
  if (input.kind === "static") {
    return {
      status: "Inspected",
      reason: "Static inspection is not execution evidence."
    };
  }

  // A pure policy model cannot authenticate the origin of caller-supplied
  // evidence. Matching SHA and provenance fields are not proof that GitHub
  // returned the run/job/step. Only live connector inspection by the skill
  // operator may establish Passed or Failed.
  return {
    status: "Not Run",
    reason: "Caller-supplied evidence cannot authenticate GitHub execution; inspect the workflow path, run ID, job name, and step name through the connected GitHub integration."
  };
}

export function auditWorkflowSource(source = "") {
  const findings = [];
  const actionRefs = [];

  if (typeof source !== "string" || source.trim() === "") {
    return {
      status: "Inspected",
      decision: "blocked",
      findings: ["Workflow source is empty or unavailable."],
      actionRefs
    };
  }

  let workflow;
  try {
    const document = parseDocument(source, {
      version: "1.2",
      uniqueKeys: true,
      strict: true,
      prettyErrors: true
    });
    if (document.errors.length > 0 || document.warnings.length > 0) {
      throw new Error([...document.errors, ...document.warnings].map(item => item.message).join("; "));
    }
    workflow = document.toJS({ maxAliasCount: 0 });
  } catch (error) {
    return {
      status: "Inspected",
      decision: "blocked",
      findings: ["Workflow YAML cannot be parsed safely: " + error.message],
      actionRefs
    };
  }

  const isRecord = value =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  const deploymentCommand =
    /\b(wrangler\b[^\n]*(?:deploy|publish|upload)|opennextjs-cloudflare\b[^\n]*deploy|vercel\b[^\n]*(?:--prod|deploy)|netlify\b[^\n]*deploy|terraform\b[^\n]*(?:apply|destroy)|pulumi\b[^\n]*(?:up|destroy)|(?:npm|pnpm|yarn)\s+(?:run\s+)?(?:deploy|release|publish)(?:\s|$)|(?:make|just|task)\s+(?:deploy|release|publish)(?:\s|$)|(?:bash|sh)\s+[^\n]*(?:deploy|release)\.sh\b)/i;
  const untrustedExpression =
    /\$\{\{\s*(?:github\.(?:event|head_ref|ref|ref_name)\b|inputs\.[A-Za-z_][A-Za-z0-9_]*\b)/i;
  const secretExpression = /\$\{\{\s*secrets\.[A-Za-z_][A-Za-z0-9_]*\b/i;
  const findEnvAliases = value =>
    [...value.matchAll(/\$\{\{\s*env\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g)];

  const referencesShellVariable = (command, name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("\\$(?:\\{" + escaped + "\\}|" + escaped + "(?![A-Za-z0-9_]))").test(command);
  };

  // Resolve the effective variable by GitHub Actions precedence:
  // step > job > workflow. This is intentionally a bounded static resolver.
  const effectiveEnv = (name, scopes) => {
    for (const scope of scopes) {
      if (isRecord(scope) && Object.prototype.hasOwnProperty.call(scope, name)) {
        return scope[name];
      }
    }
    return undefined;
  };

  const classifyEnvName = (name, scopes, visited = new Set()) => {
    if (visited.has(name)) {
      return { tainted: true, cycle: true };
    }

    const value = effectiveEnv(name, scopes);
    if (typeof value !== "string") {
      return { tainted: false, cycle: false };
    }

    if (untrustedExpression.test(value) || secretExpression.test(value)) {
      return { tainted: true, cycle: false };
    }

    const nextVisited = new Set(visited);
    nextVisited.add(name);
    const aliases = findEnvAliases(value);

    for (const alias of aliases) {
      const result = classifyEnvName(alias[1], scopes, nextVisited);
      if (result.tainted) return result;
    }

    return { tainted: false, cycle: false };
  };

  const classifyExpression = (value, scopes) => {
    if (typeof value !== "string") return { tainted: false, cycle: false };
    if (untrustedExpression.test(value) || secretExpression.test(value)) {
      return { tainted: true, cycle: false };
    }

    for (const alias of findEnvAliases(value)) {
      const result = classifyEnvName(alias[1], scopes);
      if (result.tainted) return result;
    }

    return { tainted: false, cycle: false };
  };

  if (!isRecord(workflow)) {
    findings.push("Workflow root must be a YAML mapping.");
  }

  const checkPermissions = (value, label) => {
    if (!isRecord(value) || Object.keys(value).length === 0) {
      findings.push(label + " must be an explicit non-empty permission mapping.");
      return;
    }
    for (const [scope, permission] of Object.entries(value)) {
      if (!["read", "none", "write"].includes(permission)) {
        findings.push("Unsupported permission value for " + label + "." + scope + ".");
      } else if (permission === "write") {
        findings.push("Write permission requires separate review: " + label + "." + scope + ".");
      }
    }
  };

  if (isRecord(workflow)) {
    checkPermissions(workflow.permissions, "workflow permissions");

    const triggers = workflow.on;
    const triggerNames = typeof triggers === "string"
      ? [triggers]
      : Array.isArray(triggers)
        ? triggers
        : isRecord(triggers)
          ? Object.keys(triggers)
          : [];
    if (triggerNames.includes("pull_request_target")) {
      findings.push("pull_request_target requires privileged-event isolation and is blocked by the default auditor.");
    }
    if (triggerNames.includes("workflow_run")) {
      findings.push("workflow_run can consume untrusted upstream artifacts and requires manual trust-boundary review.");
    }

    if (!isRecord(workflow.jobs) || Object.keys(workflow.jobs).length === 0) {
      findings.push("Workflow must define a jobs mapping.");
    } else {
      for (const [jobName, job] of Object.entries(workflow.jobs)) {
        if (!isRecord(job)) {
          findings.push("Job " + jobName + " must be a mapping.");
          continue;
        }

        if (Object.prototype.hasOwnProperty.call(job, "permissions")) {
          checkPermissions(job.permissions, "job " + jobName + " permissions");
        }

        if (Object.prototype.hasOwnProperty.call(job, "uses")) {
          const ref = job.uses;
          actionRefs.push(String(ref));
          findings.push("Reusable workflow at job " + jobName + " cannot be recursively verified by this auditor and requires manual review.");
          if (typeof ref !== "string" || !/@[a-f0-9]{40}$/i.test(ref)) {
            findings.push("Reusable workflow reference at job " + jobName + " must use a full immutable commit SHA.");
          }
        }

        if (Object.prototype.hasOwnProperty.call(job, "steps")) {
          if (!Array.isArray(job.steps)) {
            findings.push("Job " + jobName + " steps must be a sequence.");
          } else {
            job.steps.forEach((step, index) => {
              const label = "job " + jobName + " step " + index;
              if (!isRecord(step)) {
                findings.push(label + " must be a mapping.");
                return;
              }

              if (Object.prototype.hasOwnProperty.call(step, "uses")) {
                const ref = step.uses;
                if (typeof ref !== "string" || ref.trim() === "") {
                  findings.push("Action reference at " + label + " must be a non-empty string.");
                } else {
                  actionRefs.push(ref);
                  if (ref.startsWith("./")) {
                    findings.push("Local action at " + label + " is not recursively inspected and requires manual review.");
                  } else if (!/^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+@[a-f0-9]{40}$/i.test(ref)) {
                    findings.push("Action reference is not pinned to a full immutable commit SHA: " + ref);
                  }
                }
              }

              if (Object.prototype.hasOwnProperty.call(step, "run")) {
                const command = typeof step.run === "string" ? step.run : "";
                if (untrustedExpression.test(command)) {
                  findings.push("Untrusted GitHub context or workflow input is interpolated directly into shell at " + label + ".");
                }
                if (/\$\{\{\s*secrets\./i.test(command)) {
                  findings.push("Secret context must not be interpolated directly into shell at " + label + ".");
                }

                const envScopes = [step.env, job.env, workflow.env];

                const envNames = new Set();
                for (const values of envScopes) {
                  if (isRecord(values)) {
                    Object.keys(values).forEach(name => envNames.add(name));
                  }
                }

                for (const name of envNames) {
                  if (!referencesShellVariable(command, name)) continue;
                  const result = classifyEnvName(name, envScopes);
                  if (result.tainted) {
                    findings.push(
                      (result.cycle ? "Environment alias cycle" :
                        "Untrusted or secret environment value") +
                      " reaches shell through variable " + name +
                      " at " + label + "."
                    );
                  }
                }

                if (deploymentCommand.test(command)) {
                  findings.push("Deployment or release command detected at " + label + ".");
                }
              }

              const actionRef = typeof step.uses === "string" ? step.uses : "";
              const actionEnvScopes = [step.env, job.env, workflow.env];

              if (typeof step.uses === "string") {
                const actionEnvNames = new Set();
                for (const values of actionEnvScopes) {
                  if (isRecord(values)) {
                    Object.keys(values).forEach(name => actionEnvNames.add(name));
                  }
                }

                for (const name of actionEnvNames) {
                  const result = classifyEnvName(name, actionEnvScopes);
                  if (result.tainted) {
                    findings.push(
                      (result.cycle ? "Environment alias cycle" :
                        "Untrusted or secret environment value") +
                      " is exposed to action environment variable " +
                      name + " at " + label + "."
                    );
                  }
                }
              }

              if (isRecord(step.with)) {
                for (const [inputName, inputValue] of Object.entries(step.with)) {
                  if (typeof inputValue !== "string") continue;

                  // Narrow documented checkout exception only.
                  const trustedCheckoutRef =
                    /^actions\/checkout@[a-f0-9]{40}$/i.test(actionRef) &&
                    inputName === "ref" &&
                    /^\$\{\{\s*github\.ref\s*\}\}$/.test(inputValue);

                  const result = classifyExpression(inputValue, actionEnvScopes);
                  if (!trustedCheckoutRef && result.tainted) {
                    findings.push(
                      (result.cycle ? "Environment alias cycle" :
                        "Untrusted context or secret") +
                      " passed to action input " + inputName + " at " + label +
                      "; receiving action requires manual trust-boundary review."
                    );
                  }
                }
              }
            });
          }
        }
      }
    }
  }

  return {
    status: "Inspected",
    decision: findings.length > 0 ? "blocked" : "review-required",
    findings,
    actionRefs
  };
}
