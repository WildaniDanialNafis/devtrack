const DEPLOY_PATTERN =
  /\b(wrangler\s+deploy|wrangler\s+versions\s+upload|opennextjs-cloudflare\s+deploy)\b/i;

function nestedScripts(name, scripts, visited = new Set()) {
  if (visited.has(name)) return { commands: [], unknown: true };

  const command = scripts[name];
  if (typeof command !== "string") {
    return { commands: [], unknown: true };
  }

  visited.add(name);

  const commands = [command];
  const nested = [...command.matchAll(/\bnpm\s+run\s+([a-zA-Z0-9:_-]+)/g)];

  let unknown = false;

  for (const match of nested) {
    const result = nestedScripts(match[1], scripts, visited);
    commands.push(...result.commands);
    unknown ||= result.unknown;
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

      if (remoteBinding && input.target === "staging") {
        return {
          decision: "blocked",
          reason: "Remote binding requires separate target verification."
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
