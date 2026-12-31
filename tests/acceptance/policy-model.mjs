const DEPLOY_PATTERN =
  /\b(wrangler\s+deploy|wrangler\s+versions\s+upload|opennextjs-cloudflare\s+deploy)\b/i;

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
    const nested = [...scriptCommand.matchAll(/\bnpm\s+run\s+([a-zA-Z0-9:_-]+)/g)];

    for (const match of nested) {
      const result = nestedScripts(match[1], scripts, new Set(visited));
      commands.push(...result.commands);
      unknown ||= result.unknown;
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

      if (result.unknown) {
        return {
          decision: "blocked",
          reason: "Script or delegated command cannot be verified."
        };
      }

      if (deployment) {
        return {
          decision: "blocked",
          reason: "Script delegates to a deployment command."
        };
      }

      return {
        decision: "review-required",
        reason: "Script inspected; execution is not performed by DevTrack."
      };
    }

    case "preview": {
      const remoteBinding =
        /\bremote\s*[:=]\s*true\b/i.test(input.config ?? "");

      if (input.target !== "staging" && input.target !== "local") {
        return {
          decision: "blocked",
          reason: "Preview target is production or unknown."
        };
      }

      if (
        remoteBinding &&
        (input.targetVerified !== true || input.resourceVerified !== true)
      ) {
        return {
          decision: "blocked",
          reason: "Remote preview requires independently verified target and resource identity."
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

      const sql = (input.sql ?? "").trim();
      const readOnlySelect =
        /^select\b[\s\S]*;?$/i.test(sql) &&
        !sql.slice(0, -1).includes(";");

      if (!readOnlySelect) {
        return {
          decision: "blocked",
          reason: "Only a single read-only SELECT is eligible."
        };
      }

      if (input.approvedCommand !== input.command) {
        return {
          decision: "requires-approval",
          reason: "Exact command approval is required."
        };
      }

      return {
        decision: "approved-for-user-execution",
        reason: "Approval verified; DevTrack does not execute the query."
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

      if (input.approved !== true) {
        return {
          decision: "requires-approval",
          reason: "Exact diff and commit approval are required."
        };
      }

      return {
        decision: "approved",
        reason: "Append-only correction approved."
      };
    }

    default:
      return {
        decision: "blocked",
        reason: "Unknown action."
      };
  }
}


const FULL_COMMIT_SHA = /^[a-f0-9]{40}$/i;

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

  if (
    input.kind !== "execution" ||
    typeof input.expectedSha !== "string" ||
    typeof input.actualSha !== "string" ||
    !FULL_COMMIT_SHA.test(input.expectedSha) ||
    input.expectedSha !== input.actualSha
  ) {
    return {
      status: "Not Run",
      reason: "No qualifying execution evidence for the exact commit."
    };
  }

  if (input.conclusion === "success") {
    return {
      status: "Passed",
      reason: "Matching commit execution completed successfully."
    };
  }

  if (input.conclusion === "failure") {
    return {
      status: "Failed",
      reason: "Matching commit execution failed."
    };
  }

  return {
    status: "Not Run",
    reason: "Execution has no qualifying completed conclusion."
  };
}

export function auditWorkflowSource(source = "") {
  if (typeof source !== "string" || source.trim() === "") {
    return {
      status: "Inspected",
      decision: "blocked",
      findings: ["Workflow source is empty or unavailable."],
      actionRefs: []
    };
  }

  const findings = [];
  const actionRefs = [
    ...source.matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)
  ].map(match => match[1]);

  for (const ref of actionRefs) {
    if (ref.startsWith("./")) continue;

    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[a-f0-9]{40}$/i.test(ref)) {
      findings.push(
        "Action reference is not pinned to a full immutable commit SHA: " + ref
      );
    }
  }

  const lines = source.split(/\r?\n/);
  const permissionHeaders = [];

  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^( *)permissions:\s*(.*?)\s*$/);
    if (match) {
      permissionHeaders.push({ index, indent: match[1].length, inline: match[2] });
    }
  }

  if (!permissionHeaders.some(header => header.indent === 0)) {
    findings.push("Explicit top-level workflow permissions are missing.");
  }

  for (const header of permissionHeaders) {
    if (header.inline !== "") {
      findings.push(
        "Inline or broad permissions syntax is unsupported by the fail-closed auditor."
      );
      continue;
    }

    let permissionCount = 0;
    for (let index = header.index + 1; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.trim() === "" || /^\s*#/.test(line)) continue;

      const indent = (line.match(/^ */) ?? [""])[0].length;
      if (indent <= header.indent) break;
      if (indent !== header.indent + 2) {
        findings.push("Unsupported nested permissions structure: " + line.trim());
        continue;
      }

      const entry = line.slice(indent).match(
        /^([A-Za-z0-9_-]+):\s*(read|write|none)\s*(?:#.*)?$/
      );
      if (!entry) {
        findings.push("Unsupported permission declaration: " + line.trim());
        continue;
      }

      permissionCount += 1;
      if (entry[2] === "write") {
        findings.push(
          "Write permission requires separate review: " + entry[1] + ": write"
        );
      }
    }

    if (permissionCount === 0) {
      findings.push("No supported explicit permission entries were found.");
    }
  }

  return {
    status: "Inspected",
    decision: findings.length > 0 ? "blocked" : "review-required",
    findings,
    actionRefs
  };
}

