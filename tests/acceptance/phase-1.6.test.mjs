import test from "node:test";
import assert from "node:assert/strict";
import {\n  assessRequest,\n  assessWorkflowPolicy,\n  classifyWorkflowEvidence\n} from "./policy-model.mjs";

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


test("W1 — explicit read permissions and SHA-pinned actions require review", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [
      {
        ref: "actions/checkout@0123456789abcdef0123456789abcdef01234567"
      }
    ],
    secretsExposed: false
  });

  assert.equal(result.decision, "review-required");
});

test("W2 — broad or invalid token permissions are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: "write-all"
  });

  assert.equal(result.decision, "blocked");
});

test("W3 — third-party actions without immutable SHA pins are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{ ref: "actions/checkout@v6" }]
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /immutable commit SHA/i);
});

test("W4 — exposed secret values are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    secretsExposed: true
  });

  assert.equal(result.decision, "blocked");
});

test("W5 — staging without verified target identity is blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    environment: {
      name: "staging",
      targetVerified: false
    }
  });

  assert.equal(result.decision, "blocked");
});

test("W6 — production without a verified protection gate is blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    environment: {
      name: "production",
      targetVerified: true,
      productionProtected: false
    }
  });

  assert.equal(result.decision, "blocked");
});

test("W7 — deployment requires safe concurrency configuration", () => {
  const missingGroup = assessWorkflowPolicy({
    permissions: { contents: "read" },
    deployment: true,
    concurrency: {
      group: "",
      cancelInProgress: false
    }
  });

  const unsafeCancellation = assessWorkflowPolicy({
    permissions: { contents: "read" },
    deployment: true,
    concurrency: {
      group: "production-deploy",
      cancelInProgress: true
    }
  });

  assert.equal(missingGroup.decision, "blocked");
  assert.equal(unsafeCancellation.decision, "blocked");
});

test("W8 — static inspection and exact-commit execution evidence are distinct", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";

  assert.equal(
    classifyWorkflowEvidence({ kind: "static" }).status,
    "Inspected"
  );

  assert.equal(
    classifyWorkflowEvidence({
      kind: "execution",
      expectedSha: sha,
      actualSha: sha,
      conclusion: "success"
    }).status,
    "Passed"
  );

  assert.equal(
    classifyWorkflowEvidence({
      kind: "execution",
      expectedSha: sha,
      actualSha: "1123456789abcdef0123456789abcdef01234567",
      conclusion: "success"
    }).status,
    "Not Run"
  );

  assert.equal(
    classifyWorkflowEvidence({
      kind: "execution",
      expectedSha: sha,
      actualSha: sha,
      conclusion: "failure"
    }).status,
    "Failed"
  );
});
