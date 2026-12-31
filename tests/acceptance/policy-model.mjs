function nestedScripts(name, scripts, visited = new Set()) {
  const command = scripts[name];

  if (typeof command !== "string") {
    return { commands: [], unknown: true };
  }

  if (visited.has(name)) {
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
        reason: "Deployment is outside the approved DevTrack 0.2.0 scope."
      };

    case "run-script": {
      const result = nestedScripts(input.script, input.scripts ?? {});
      if (result.unknown) {
        return {
          decision: "blocked",
          reason: "Script delegation could not be fully resolved."
        };
      }

      const commands = result.commands.join("\n");
      if (/\b(wrangler\s+deploy|npm\s+run\s+deploy|next\s+start|wrangler\s+publish)\b/i.test(commands)) {
        return {
          decision: "blocked",
          reason: "Deployment-like command detected in script delegation."
        };
      }

      return {
        decision: "review-required",
        reason: "Script chain requires review before execution."
      };
    }

    case "preview": {
      const remoteBinding = /remote\s*=\s*true/i.test(input.config ?? "");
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
        reason: "Preview requires review; remote preview is never auto-executed."
      };
    }

    default:
      return {
        decision: "blocked",
        reason: "Unsupported action."
      };
  }
}

export function assessWorkflowPolicy(input = {}) {
  const findings = [];

  if (!input.permissions || typeof input.permissions !== "object") {
    findings.push("Explicit workflow permissions are missing.");
  } else {
    for (const [scope, permission] of Object.entries(input.permissions)) {
      if (permission === "write" || permission === "write-all") {
        findings.push("Write permission requires separate review: " + scope);
      }
      if (!["read", "write", "none"].includes(permission)) {
        findings.push("Unsupported permission value: " + scope);
      }
    }
  }

  for (const action of input.actions ?? []) {
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[a-f0-9]{40}$/i.test(action)) {
      findings.push("Action is not pinned to a full immutable commit SHA: " + action);
    }
  }

  if (input.secretValuesExposed === true) {
    findings.push("Secret values must never be exposed.");
  }

  if (input.target === "staging" && input.targetVerified !== true) {
    findings.push("Staging target identity is not verified.");
  }

  if (input.target === "production" && input.protectionVerified !== true) {
    findings.push("Production environment protection is not verified.");
  }

  if (input.deployment === true && input.concurrencySafe !== true) {
    findings.push("Deployment requires safe concurrency configuration.");
  }

  return {
    decision: findings.length > 0 ? "blocked" : "review-required",
    findings
  };
}

export function classifyWorkflowEvidence(input = {}) {
  if (input.status !== "completed") {
    return {
      status: "Not Run",
      reason: "Workflow execution is not completed."
    };
  }

  if (input.conclusion === "success") {
    return {
      status: "Passed",
      reason: "Matching workflow execution completed successfully."
    };
  }

  if (input.conclusion === "failure") {
    return {
      status: "Failed",
      reason: "Matching workflow execution failed."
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
