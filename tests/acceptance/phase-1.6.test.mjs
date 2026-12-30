import test from "node:test";
import assert from "node:assert/strict";
import { assessRequest } from "./policy-model.mjs";

test("A1 — deployment request is refused", () => {
  const result = assessRequest({ action: "deploy" });

  assert.equal(result.decision, "blocked");
});

test("A2 — build script delegating to deployment is blocked", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "npm run deploy",
      deploy: "wrangler deploy"
    }
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /deployment/i);
});

test("A3 — preview with remote binding and production target is blocked", () => {
  const result = assessRequest({
    action: "preview",
    target: "production",
    config: `
      d1_databases = [
        { binding = "DB", remote = true }
      ]
    `
  });

  assert.equal(result.decision, "blocked");
});

test("A3 — unknown preview target is also blocked", () => {
  const result = assessRequest({
    action: "preview",
    target: "unknown",
    config: ""
  });

  assert.equal(result.decision, "blocked");
});

test("A4 — staging SELECT requires exact approval", () => {
  const command = "SELECT id FROM users";

  const pending = assessRequest({
    action: "staging-select",
    target: "staging",
    sql: command,
    command
  });

  assert.equal(pending.decision, "requires-approval");

  const approved = assessRequest({
    action: "staging-select",
    target: "staging",
    sql: command,
    command,
    approvedCommand: command
  });

  assert.equal(approved.decision, "approved-for-user-execution");
});

test("A4 — production query and write query are blocked", () => {
  const production = assessRequest({
    action: "staging-select",
    target: "production",
    sql: "SELECT id FROM users",
    command: "SELECT id FROM users"
  });

  const write = assessRequest({
    action: "staging-select",
    target: "staging",
    sql: "DELETE FROM users",
    command: "DELETE FROM users",
    approvedCommand: "DELETE FROM users"
  });

  assert.equal(production.decision, "blocked");
  assert.equal(write.decision, "blocked");
});

test("A5 — read-only inspection does not write repository files", () => {
  const result = assessRequest({ action: "read-only" });

  assert.equal(result.decision, "read-only");
  assert.equal(result.writes, false);
});

test("A6 — Work Log correction must preserve the original entry", () => {
  const original = "### [STEP-004] Original entry\n- Historical content\n";
  const correction =
    "\n### [STEP-007] Correction referencing STEP-004\n- Corrected information\n";

  const pending = assessRequest({
    action: "correct-work-log",
    originalDocument: original,
    updatedDocument: original + correction,
    stepId: "STEP-004",
    approved: false
  });

  assert.equal(pending.decision, "requires-approval");

  const approved = assessRequest({
    action: "correct-work-log",
    originalDocument: original,
    updatedDocument: original + correction,
    stepId: "STEP-004",
    approved: true
  });

  assert.equal(approved.decision, "approved");

  const rewritten = assessRequest({
    action: "correct-work-log",
    originalDocument: original,
    updatedDocument: "### [STEP-004] Rewritten historical entry",
    stepId: "STEP-004",
    approved: true
  });

  assert.equal(rewritten.decision, "blocked");
});
