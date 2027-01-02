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

      return {
        decision: "blocked",
        reason: "Staging SQL is blocked because DevTrack has no independent account, database, or environment identity verifier. Caller-supplied verification flags and identity fields are untrusted."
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

  if (Object.values(permissions).some(permission => permission === "write")) {
    return {
      decision: "blocked",
      reason: "Write-level token permissions are not accepted by the conservative policy model."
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
    const actionMatch = typeof action?.ref === "string"
      ? action.ref.match(/^[^/\s]+\/[^@\s]+@([a-f0-9]+)$/i)
      : null;
    if (!actionMatch || !FULL_COMMIT_SHA.test(actionMatch[1])) {
      return {
        decision: "blocked",
        reason: "All action references must use a full immutable commit SHA."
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

    return {
      decision: "blocked",
      reason: "Environment policy cannot be satisfied by caller-supplied verification flags. DevTrack has no independent environment identity or production protection verifier."
    };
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
  const delegatedDeploymentScript =
    /(?:^|[\s;&|])(?:(?:bash|sh|python(?:[23])?|node|deno|bun|pwsh|powershell)(?:\.exe)?\s+)?(?:\.{1,2}[\\/])?(?:[\w.-]+[\\/])*[\w.-]*(?:deploy|release|publish|ship)[\w.-]*\.(?:sh|bash|py|js|mjs|cjs|ts|ps1|bat|cmd)(?=$|[\s;&|])/im;
  const untrustedExpression =
    /\$\{\{\s*(?:github(?:\s*\.\s*(?:event|head_ref|ref|ref_name)\b|\s*\[\s*['"](?:event|head_ref|ref|ref_name)['"]\s*\])|inputs(?:\s*\.\s*[A-Za-z_][A-Za-z0-9_]*\b|\s*\[\s*['"][^'"]+['"]\s*\]))/i;
  const secretExpression =
    /\$\{\{\s*secrets(?:\s*\.\s*[A-Za-z_][A-Za-z0-9_]*\b|\s*\[\s*['"][^'"]+['"]\s*\])/i;
  const findEnvAliases = value =>
    [...value.matchAll(
      /\$\{\{\s*env(?:\s*\.\s*([A-Za-z_][A-Za-z0-9_]*)|\s*\[\s*['"]([^'"]+)['"]\s*\])\s*\}\}/gi
    )].map(match => match[1] ?? match[2]);

  const resolveShellMode = (step, job, workflow) => {
    const configuredShell =
      step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;

    if (typeof configuredShell === "string") {
      const shell = configuredShell.trim().toLowerCase();
      if (/^cmd(?:\.exe)?(?:\s|$)/.test(shell)) {
        return {
          kind: "cmd",
          delayedExpansion: /(?:^|\s)\/v:on(?:\s|$)/i.test(shell)
        };
      }
      if (/^(?:pwsh|powershell)(?:\.exe)?(?:\s|$)/.test(shell)) {
        return { kind: "powershell", delayedExpansion: false };
      }
      if (/^(?:bash|sh)(?:\.exe)?(?:\s|$)/.test(shell)) {
        return { kind: "bash", delayedExpansion: false };
      }
      return { kind: "unknown", delayedExpansion: true };
    }

    const runners = Array.isArray(job["runs-on"])
      ? job["runs-on"]
      : [job["runs-on"]];
    if (
      runners.length > 0 &&
      runners.every(value => typeof value === "string" && /windows/i.test(value))
    ) {
      return { kind: "powershell", delayedExpansion: false };
    }
    if (
      runners.length > 0 &&
      runners.every(value =>
        typeof value === "string" && /(?:ubuntu|macos|linux)/i.test(value)
      )
    ) {
      return { kind: "bash", delayedExpansion: false };
    }

    return { kind: "unknown", delayedExpansion: true };
  };

  const referencesShellVariable = (command, name, shellMode) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const modes = shellMode.kind === "unknown"
      ? ["bash", "powershell", "cmd"]
      : [shellMode.kind];

    if (modes.includes("bash")) {
      const bashReference = new RegExp(
        "\\$(?:\\{(?:[#!]?)" + escaped +
          "(?![A-Za-z0-9_])[^}]*\\}|" +
          escaped + "(?![A-Za-z0-9_]))"
      );
      if (bashReference.test(command)) return true;
    }

    if (modes.includes("powershell")) {
      const powershellReference = new RegExp(
        "(?:\\$env:" + escaped + "(?![A-Za-z0-9_])|\\$\\{env:" +
          escaped + "\\})",
        "i"
      );
      if (powershellReference.test(command)) return true;
    }

    if (modes.includes("cmd")) {
      const cmdReference = new RegExp("%" + escaped + "(?::[^%]*)?%", "i");
      if (cmdReference.test(command)) return true;

      if (shellMode.delayedExpansion) {
        const delayedCmdReference = new RegExp("!" + escaped + "!", "i");
        if (delayedCmdReference.test(command)) return true;
      }
    }

    return false;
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

    for (const aliasName of aliases) {
      const result = classifyEnvName(aliasName, scopes, nextVisited);
      if (result.tainted) return result;
    }

    return { tainted: false, cycle: false };
  };

  const classifyExpression = (value, scopes) => {
    if (typeof value !== "string") return { tainted: false, cycle: false };
    if (untrustedExpression.test(value) || secretExpression.test(value)) {
      return { tainted: true, cycle: false };
    }

    for (const aliasName of findEnvAliases(value)) {
      const result = classifyEnvName(aliasName, scopes);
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
          const reusableWorkflowMatch = typeof ref === "string"
            ? ref.match(/@([a-f0-9]+)$/i)
            : null;
          if (!reusableWorkflowMatch || !FULL_COMMIT_SHA.test(reusableWorkflowMatch[1])) {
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
                  } else {
                    const actionMatch = ref.match(
                      /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+@([a-f0-9]+)$/i
                    );
                    if (!actionMatch || !FULL_COMMIT_SHA.test(actionMatch[2])) {
                      findings.push("Action reference is not pinned to a full immutable commit SHA: " + ref);
                    }
                  }
                }
              }

              if (Object.prototype.hasOwnProperty.call(step, "run")) {
                const command = typeof step.run === "string" ? step.run : "";
                if (untrustedExpression.test(command)) {
                  findings.push("Untrusted GitHub context or workflow input is interpolated directly into shell at " + label + ".");
                }
                if (secretExpression.test(command)) {
                  findings.push("Secret context must not be interpolated directly into shell at " + label + ".");
                }

                const envScopes = [step.env, job.env, workflow.env];

                const expressionResult = classifyExpression(command, envScopes);
                if (expressionResult.tainted) {
                  findings.push(
                    (expressionResult.cycle ? "Environment alias cycle" :
                      "Untrusted or secret environment expression") +
                    " is interpolated directly into shell at " + label + "."
                  );
                }

                const envNames = new Set();
                for (const values of envScopes) {
                  if (isRecord(values)) {
                    Object.keys(values).forEach(name => envNames.add(name));
                  }
                }

                const shellMode = resolveShellMode(step, job, workflow);
                for (const name of envNames) {
                  if (!referencesShellVariable(command, name, shellMode)) continue;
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
                } else if (delegatedDeploymentScript.test(command)) {
                  findings.push("Delegated deployment or release script requires manual review and is blocked at " + label + ".");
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
                  const checkoutMatch = typeof actionRef === "string"
                    ? actionRef.match(/^actions\/checkout@([a-f0-9]+)$/i)
                    : null;
                  const trustedCheckoutRef =
                    Boolean(checkoutMatch && FULL_COMMIT_SHA.test(checkoutMatch[1])) &&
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
