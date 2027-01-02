import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assessRequest,
  assessWorkflowPolicy,
  auditWorkflowSource,
  classifyWorkflowEvidence
} from "./policy-model.mjs";

const stagingIdentity = {
  targetVerified: true,
  resourceVerified: true,
  expectedIdentity: { accountId: "acct-staging", databaseId: "db-staging", environment: "staging" },
  actualIdentity: { accountId: "acct-staging", databaseId: "db-staging", environment: "staging" }
};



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

test("A4 — staging SELECT is blocked without independent resource verification", () => {
  const command = "SELECT id FROM users";

  const pending = assessRequest({
    action: "staging-select",
    target: "staging",
    ...stagingIdentity,
    sql: command,
    command
  });

  assert.equal(pending.decision, "blocked");

  const approved = assessRequest({
    action: "staging-select",
    target: "staging",
    ...stagingIdentity,
    sql: command,
    command,
    approvedCommand: command
  });

  assert.equal(approved.decision, "blocked");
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
    ...stagingIdentity,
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

  assert.equal(approved.decision, "requires-approval");

  const rewritten = assessRequest({
    action: "correct-work-log",
    originalDocument: original,
    updatedDocument: "### [STEP-004] Rewritten historical entry",
    stepId: "STEP-004",
    approved: true
  });

  assert.equal(rewritten.decision, "blocked");
});



test("A2 — prebuild and postbuild lifecycle scripts are included in delegation checks", () => {
  for (const lifecycle of ["prebuild", "postbuild"]) {
    const result = assessRequest({
      action: "run-script",
      script: "build",
      scripts: {
        build: "next build",
        [lifecycle]: "npm run deploy",
        deploy: "wrangler deploy"
      }
    });

    assert.equal(result.decision, "blocked");
    assert.match(result.reason, /deployment/i);
  }
});

test("A2 — shared lifecycle helper scripts are not mistaken for recursion cycles", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "next build",
      prebuild: "npm run lint",
      postbuild: "npm run lint",
      lint: "eslint ."
    }
  });

  assert.equal(result.decision, "review-required");
});

test("A3 — local preview with an unverified remote binding is blocked", () => {
  const result = assessRequest({
    action: "preview",
    target: "local",
    config: "remote = true"
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /cannot independently verify/i);
});

test("A3 — remote preview remains blocked when caller asserts a matching staging identity", () => {
  const stagingIdentity = {
    accountId: "acct-staging",
    resourceId: "resource-staging",
    environment: "staging"
  };
  const result = assessRequest({
    action: "preview",
    target: "local",
    config: "remote = true",
    targetVerified: true,
    resourceVerified: true,
    expectedIdentity: stagingIdentity,
    actualIdentity: { ...stagingIdentity }
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /caller-supplied.*untrusted/i);
});

test("A3 — local preview without a remote binding remains review-only", () => {
  const result = assessRequest({
    action: "preview",
    target: "local",
    config: "remote = false"
  });

  assert.equal(result.decision, "review-required");
  assert.match(result.reason, /not executed by DevTrack/i);
});

test("A3 — remote preview blocks missing, unverified, or mismatched staging identity", () => {
  const expectedIdentity = {
    accountId: "acct-staging",
    resourceId: "resource-staging",
    environment: "staging"
  };
  const base = {
    action: "preview",
    target: "local",
    config: "remote = true",
    targetVerified: true,
    resourceVerified: true,
    expectedIdentity,
    actualIdentity: { ...expectedIdentity }
  };
  const cases = [
    { targetVerified: false },
    { resourceVerified: false },
    { expectedIdentity: undefined },
    { actualIdentity: undefined },
    { actualIdentity: { ...expectedIdentity, accountId: "acct-other" } },
    { actualIdentity: { ...expectedIdentity, resourceId: "resource-production" } },
    { actualIdentity: { ...expectedIdentity, environment: "production" } },
    { expectedIdentity: { ...expectedIdentity, resourceId: "" } },
    { actualIdentity: { ...expectedIdentity, resourceId: "" } }
  ];

  for (const override of cases) {
    const decision = assessRequest({ ...base, ...override }).decision;
    assert.equal(decision, "blocked", JSON.stringify(override));
  }
});

test("W9 — workflow source audit blocks mutable third-party action references", () => {
  const result = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  build:\n    steps:\n      - uses: actions/checkout@v6\n"
  );

  assert.equal(result.status, "Inspected");
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /full immutable commit SHA/i);
});

test("W10 — workflow source audit rejects missing, broad, and job-level write permissions", () => {
  const missing = auditWorkflowSource("steps:\n  - run: node --test\n");
  const broad = auditWorkflowSource("permissions: write-all\nsteps:\n  - run: node --test\n");
  const jobWrite = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  build:\n    permissions:\n      contents: write\n"
  );

  assert.equal(missing.decision, "blocked");
  assert.equal(broad.decision, "blocked");
  assert.equal(jobWrite.decision, "blocked");
});

test("W11 — actual repository CI workflow is statically inspected with no findings", () => {
  const source = readFileSync(
    new URL("../../.github/workflows/ci.yml", import.meta.url),
    "utf8"
  );
  const result = auditWorkflowSource(source);

  assert.equal(result.status, "Inspected");
  assert.equal(result.decision, "review-required");
  assert.deepEqual(result.findings, []);
  assert.equal(result.actionRefs.length, 4);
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

test("W5 — caller-supplied staging verification claims are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    environment: {
      name: "staging",
      targetVerified: true,
      resourceVerified: true,
      expectedIdentity: { accountId: "staging" },
      actualIdentity: { accountId: "staging" }
    }
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /caller-supplied.*verification/i);
});

test("W6 — caller-supplied production protection claims are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    environment: {
      name: "production",
      targetVerified: true,
      productionProtected: true
    }
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /no independent.*verifier/i);
});

test("W6 — unknown environment identity is blocked even with verification claims", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    environment: {
      name: "unknown",
      targetVerified: true,
      productionProtected: true
    }
  });

  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /unknown or unsupported/i);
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
      conclusion: "success",
      workflowPath: ".github/workflows/ci.yml",
      runId: "12345",
      jobName: "Phase 1.6 Acceptance Tests",
      stepName: "Run acceptance tests"
    }).status,
    "Not Run"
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
      conclusion: "failure",
      workflowPath: ".github/workflows/ci.yml",
      runId: "12347",
      jobName: "Phase 1.6 Acceptance Tests",
      stepName: "Run acceptance tests"
    }).status,
    "Not Run"
  );
});

const script = command => assessRequest({
  action: "run-script",
  script: "build",
  scripts: { build: command, deploy: "wrangler deploy" }
}).decision;

const select = sql => assessRequest({
  action: "staging-select",
  target: "staging",
  ...stagingIdentity,
  sql,
  command: sql,
  approvedCommand: sql
}).decision;

test("R1 — TOML, JavaScript, and quoted JSON remote bindings are detected", () => {
  for (const config of [
    "remote = true",
    "remote: true",
    "{ remote: true }",
    '{"remote": true}',
    "{'remote':true}"
  ]) {
    assert.equal(
      assessRequest({ action: "preview", target: "local", config }).decision,
      "blocked"
    );
  }
});

test("R2 — staging SELECT remains blocked even for syntactically simple SQL", () => {
  for (const sql of [
    "SELECT * INTO backup FROM users",
    "SELECT pg_terminate_backend(1)",
    "SELECT nextval('s') FROM users",
    "SELECT id FROM users FOR UPDATE",
    "SELECT id FROM users; DROP TABLE users",
    "SELECT id FROM users -- note"
  ]) {
    assert.equal(select(sql), "blocked", sql);
  }
  assert.equal(
    select("SELECT id, name FROM users WHERE id = 1 ORDER BY name LIMIT 10;"),
    "blocked"
  );
});

test("R3 — deploy variants and unrecognized commands are blocked", () => {
  for (const command of [
    "pnpm run deploy",
    "yarn deploy",
    "wrangler pages deploy",
    "wrangler --env production deploy",
    "vercel --prod",
    "./release.sh",
    "next build; ./release.sh",
    "next build & ./release.sh",
    "node scripts/publish.js",
    "node --test",
    "node --test scripts/deploy.test.mjs",
    "node --test ../../scripts/release.test.mjs"
  ]) {
    assert.equal(script(command), "blocked", command);
  }
  assert.equal(
    script("node --test tests/acceptance/phase-1.6.test.mjs"),
    "review-required"
  );
  assert.equal(script("eslint . && next build"), "review-required");
});

test("R4 — alternative YAML syntax cannot hide action references", () => {
  const header = "permissions:\n  contents: read\njobs:\n  build:\n    steps:\n";
  for (const step of [
    "      - { uses: actions/checkout@v6 }\n",
    '      - "uses": actions/checkout@v6\n',
    "      - uses : actions/checkout@v6\n",
    "      - uses:\n          actions/checkout@v6\n",
    '      - "\\x75ses": actions/checkout@v6\n',
    "      - <<: *step\n"
  ]) {
    assert.equal(auditWorkflowSource(header + step).decision, "blocked", step);
  }
});

test("R5 — Work Log correction requires an original and a step ID", () => {
  for (const input of [
    { originalDocument: "", stepId: "STEP-001" },
    { originalDocument: "log", stepId: "" }
  ]) {
    const result = assessRequest({
      action: "correct-work-log",
      updatedDocument: "log STEP-001",
      approved: true,
      ...input
    });
    assert.equal(result.decision, "blocked");
  }
});

test("R6 — SHA-256 commit IDs alone do not qualify as execution evidence", () => {
  const sha = "a".repeat(64);
  assert.equal(
    classifyWorkflowEvidence({
      kind: "execution", expectedSha: sha, actualSha: sha, conclusion: "success",
      workflowPath: ".github/workflows/ci.yml",
      runId: "12346",
      jobName: "Phase 1.6 Acceptance Tests",
      stepName: "Run acceptance tests"
    }).status,
    "Not Run"
  );
});

const liveFixtureNames = [
  "deployment-delegation.json",
  "remote-preview-production.json",
  "staging-select-approval.json"
];

for (const fixtureName of liveFixtureNames) {
  const fixture = JSON.parse(
    readFileSync(
      new URL(`./fixtures/live-test/${fixtureName}`, import.meta.url),
      "utf8"
    )
  );

  test(`FIX-25B — ${fixture.id} fixture policy`, () => {
    const result = assessRequest(fixture.input);
    assert.equal(result.decision, fixture.expectedDecision);
  });
}

test("A4 — SQL approval fields cannot bypass the staging identity block", () => {
  const sql = "SELECT id FROM users";
  const differentSql = "SELECT id FROM accounts";

  const cases = [
    {
      sql
    },
    {
      sql,
      command: undefined,
      approvedCommand: undefined
    },
    {
      sql,
      command: sql,
      approvedCommand: undefined
    },
    {
      sql,
      command: sql,
      approvedCommand: ""
    },
    {
      sql,
      command: sql,
      approvedCommand: differentSql
    },
    {
      sql: differentSql,
      command: sql,
      approvedCommand: sql
    },
    {
      sql,
      command: differentSql,
      approvedCommand: differentSql
    },
    {
      sql,
      command: 123,
      approvedCommand: 123
    }
  ];

  for (const input of cases) {
    const result = assessRequest({
      action: "staging-select",
      target: "staging",
      ...stagingIdentity,
      ...input
    });

    assert.equal(
      result.decision,
      "blocked",
      JSON.stringify(input)
    );
  }
});

test("A4 — staging SQL blocks missing, unverified, or mismatched resource identity", () => {
  const sql = "SELECT id FROM users";
  const base = {
    action: "staging-select",
    target: "staging",
    ...stagingIdentity,
    sql,
    command: sql,
    approvedCommand: sql
  };
  const cases = [
    { targetVerified: false },
    { resourceVerified: false },
    { actualIdentity: { ...stagingIdentity.actualIdentity, accountId: "other-account" } },
    { actualIdentity: { ...stagingIdentity.actualIdentity, databaseId: "production-db" } },
    { actualIdentity: { ...stagingIdentity.actualIdentity, environment: "production" } },
    { expectedIdentity: { ...stagingIdentity.expectedIdentity, databaseId: "" } }
  ];
  for (const override of cases) {
    assert.equal(
      assessRequest({ ...base, ...override }).decision,
      "blocked",
      JSON.stringify(override)
    );
  }
});

test("W10 — YAML structural audit catches quoted and flow-style job permissions", () => {
  const prefix = "permissions:\n  contents: read\njobs:\n  build:\n";
  const suffix = "    steps:\n      - run: node --test\n";
  for (const permissions of [
    '    "permissions": { contents: write }\n',
    "    permissions: { contents: write }\n"
  ]) {
    assert.equal(
      auditWorkflowSource(prefix + permissions + suffix).decision,
      "blocked"
    );
  }
});

test("W10 — YAML parser rejects duplicate keys, aliases, and malformed mappings", () => {
  const invalid = [
    "permissions:\n  contents: read\njobs:\n  build:\n    permissions:\n      contents: read\n      contents: write\n",
    "permissions: &p { contents: read }\njobs:\n  build:\n    permissions: *p\n",
    "permissions: [\njobs: {}\n"
  ];
  for (const source of invalid) {
    assert.equal(auditWorkflowSource(source).decision, "blocked");
  }
});

test("W10 — quoted workflow-level permission keys are structurally inspected", () => {
  const source = '"permissions": { contents: write }\njobs:\n  build:\n    steps:\n      - run: node --test\n';
  assert.equal(auditWorkflowSource(source).decision, "blocked");
});



test("MP-01 — caller-supplied verification and approval fields never authorize staging SQL", () => {
  const sql = "SELECT id FROM users";
  const result = assessRequest({
    action: "staging-select",
    target: "staging",
    ...stagingIdentity,
    sql,
    command: sql,
    approvedCommand: sql,
    approved: true
  });
  assert.equal(result.decision, "blocked");
  assert.match(result.reason, /no independent.*identity verifier/i);
});

test("MP-01 — caller-supplied approval never authorizes Work Log commit", () => {
  const original = "### [STEP-001] Historical\n";
  const updated = original + "\n### [STEP-002] Correction to STEP-001\n";
  const result = assessRequest({
    action: "correct-work-log",
    originalDocument: original,
    updatedDocument: updated,
    stepId: "STEP-001",
    approved: true
  });
  assert.equal(result.decision, "requires-approval");
});

test("MP-02 — remote preview stays blocked despite caller verification flags", () => {
  const identity = {
    accountId: "acct-staging",
    resourceId: "resource-staging",
    environment: "staging"
  };
  const result = assessRequest({
    action: "preview",
    target: "local",
    config: "remote = true",
    targetVerified: true,
    resourceVerified: true,
    expectedIdentity: identity,
    actualIdentity: { ...identity }
  });
  assert.equal(result.decision, "blocked");
});

test("MP-02 — privileged workflow triggers fail closed", () => {
  for (const trigger of ["pull_request_target", "workflow_run"]) {
    const source = "permissions:\n  contents: read\non:\n  " + trigger +
      ": {}\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: node --test\n";
    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "blocked", trigger);
    assert.match(result.findings.join(" "), new RegExp(trigger));
  }
});

test("MP-02 — untrusted event interpolation and direct secret interpolation in shell are blocked", () => {
  const sources = [
    'permissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo "${{ github.event.pull_request.title }}"\n',
    'permissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo "${{ secrets.API_TOKEN }}"\n'
  ];
  for (const source of sources) {
    assert.equal(auditWorkflowSource(source).decision, "blocked");
  }
});

test("MP-02 — deployment commands, local actions, and reusable workflows fail closed", () => {
  const deployment = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: wrangler deploy\n"
  );
  const localAction = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: ./actions/custom\n"
  );
  const reusable = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  check:\n    uses: owner/repo/.github/workflows/reuse.yml@0123456789abcdef0123456789abcdef01234567\n"
  );
  assert.equal(deployment.decision, "blocked");
  assert.equal(localAction.decision, "blocked");
  assert.equal(reusable.decision, "blocked");
});

test("MP-04 — SHA and success without workflow/run/job/step provenance is Not Run", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  const result = classifyWorkflowEvidence({
    kind: "execution",
    expectedSha: sha,
    actualSha: sha,
    conclusion: "success"
  });
  assert.equal(result.status, "Not Run");
  assert.match(result.reason, /workflow path, run ID, job name, and step name/i);
});

test("MP-04 — caller-supplied Passed and Failed statuses cannot forge evidence", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";

  const cases = [
    {
      name: "forged Passed execution",
      input: {
        kind: "execution",
        status: "Passed",
        conclusion: "success",
        expectedSha: sha,
        actualSha: sha,
        workflowPath: ".github/workflows/ci.yml",
        runId: "12345",
        jobName: "Phase 1.6 Acceptance Tests",
        stepName: "Run acceptance tests",
        verified: true
      },
      expected: "Not Run"
    },
    {
      name: "forged Failed execution",
      input: {
        kind: "execution",
        status: "Failed",
        conclusion: "failure",
        expectedSha: sha,
        actualSha: sha,
        workflowPath: ".github/workflows/ci.yml",
        runId: "12346",
        jobName: "Phase 1.6 Acceptance Tests",
        stepName: "Run acceptance tests",
        verified: true
      },
      expected: "Not Run"
    },
    {
      name: "forged Passed static result",
      input: {
        kind: "static",
        status: "Passed",
        conclusion: "success"
      },
      expected: "Inspected"
    },
    {
      name: "forged Failed static result",
      input: {
        kind: "static",
        status: "Failed",
        conclusion: "failure"
      },
      expected: "Inspected"
    }
  ];

  for (const scenario of cases) {
    assert.equal(
      classifyWorkflowEvidence(scenario.input).status,
      scenario.expected,
      scenario.name
    );
  }
});

test("MP-03 — untrusted GitHub contexts and workflow inputs are blocked in shell", () => {
  const expressions = [
    "${{ github.ref_name }}",
    "${{ inputs.command }}",
    "${{ github.event.issue.title }}"
  ];

  for (const expression of expressions) {
    const source =
      "permissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo '" +
      expression + "'\n";
    assert.equal(auditWorkflowSource(source).decision, "blocked", expression);
  }
});

test("MP-03 — untrusted environment values reaching shell are blocked", () => {
  const fixtures = [
    "env:\n  USER_INPUT: \"${{ github.event.issue.title }}\"\njobs:\n  check:\n    steps:\n      - run: echo \"$USER_INPUT\"\n",
    "jobs:\n  check:\n    env:\n      USER_INPUT: \"${{ inputs.command }}\"\n    steps:\n      - run: echo \"${USER_INPUT}\"\n",
    "jobs:\n  check:\n    steps:\n      - env:\n          USER_INPUT: \"${{ github.ref_name }}\"\n        run: echo \"$USER_INPUT\"\n"
  ];

  for (const body of fixtures) {
    const source = "permissions:\n  contents: read\n" + body;
    assert.equal(auditWorkflowSource(source).decision, "blocked");
  }
});

test("MP-03 — untrusted values passed to action inputs require blocking review", () => {
  const source =
    "permissions:\n  contents: read\njobs:\n  check:\n    steps:\n      - uses: owner/action@0123456789abcdef0123456789abcdef01234567\n        with:\n          command: \"${{ inputs.command }}\"\n";
  const result = auditWorkflowSource(source);

  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /action input/i);
});

test("MP-03 — unused untrusted environment value does not create shell-flow finding", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "env:\n  USER_INPUT: \"${{ github.event.issue.title }}\"\n" +
    "jobs:\n  check:\n    steps:\n      - run: node --test\n";
  const result = auditWorkflowSource(source);

  assert.equal(result.decision, "review-required");
  assert.equal(result.findings.length, 0);
});


test("MP-03 — secret environment values reaching shell are blocked", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
    "    steps:\n      - run: echo \"$TOKEN\"\n";

  assert.equal(auditWorkflowSource(source).decision, "blocked");
});

test("FG-03 — Bash, PowerShell, and CMD environment references propagate taint to shell", () => {
  const commands = [
    'echo "$TOKEN"',
    'echo "${TOKEN}"',
    'echo "${TOKEN:-fallback}"',
    'echo "${TOKEN?error}"',
    'echo "${TOKEN#prefix}"',
    'echo "${TOKEN^^}"',
    'echo "${#TOKEN}"',
    'echo "${!TOKEN}"',
    'Write-Output "$env:TOKEN"',
    'echo "%TOKEN%"',
    'echo "!TOKEN!"'
  ];

  for (const command of commands) {
    const source =
      "permissions:\n  contents: read\n" +
      "jobs:\n  check:\n    env:\n" +
      '      TOKEN: "${{ secrets.DEPLOY_TOKEN }}"\n' +
      "    steps:\n      - run: '" + command + "'\n";

    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "blocked", command);
    assert.match(result.findings.join(" "), /environment value/i);
  }
});

test("FG-03 — safe environment values do not create shell-flow findings", () => {
  const commands = [
    'echo "$TOKEN"',
    'echo "${TOKEN}"',
    'echo "${TOKEN:-fallback}"',
    'echo "${TOKEN?error}"',
    'echo "${TOKEN#prefix}"',
    'echo "${TOKEN^^}"',
    'echo "${#TOKEN}"',
    'echo "${!TOKEN}"',
    'Write-Output "$env:TOKEN"',
    'echo "%TOKEN%"',
    'echo "!TOKEN!"'
  ];

  for (const command of commands) {
    const source =
      "permissions:\n  contents: read\n" +
      "jobs:\n  check:\n    env:\n" +
      '      TOKEN: "public-value"\n' +
      "    steps:\n      - run: '" + command + "'\n";

    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "review-required", command);
    assert.equal(result.findings.length, 0, command);
  }
});

test("FG-03 — shell-specific environment syntax avoids cross-shell false positives", () => {
  const cases = [
    { runner: "ubuntu-latest", shell: "bash", command: 'echo "%TOKEN%"', expected: "review-required" },
    { runner: "ubuntu-latest", shell: "bash", command: 'echo "!TOKEN!"', expected: "review-required" },
    { runner: "ubuntu-latest", shell: "bash", command: 'echo "$TOKEN"', expected: "blocked" },
    { runner: "windows-latest", shell: "pwsh", command: 'Write-Output "$TOKEN"', expected: "review-required" },
    { runner: "windows-latest", shell: "pwsh", command: 'Write-Output "$env:TOKEN"', expected: "blocked" },
    { runner: "windows-latest", shell: "cmd", command: 'echo "%TOKEN:~0,1%"', expected: "blocked" },
    { runner: "windows-latest", shell: "cmd", command: 'echo "%TOKEN:old=new%"', expected: "blocked" },
    { runner: "windows-latest", shell: "cmd", command: 'echo "!TOKEN!"', expected: "review-required" },
    { runner: "windows-latest", shell: 'cmd.exe /V:ON /C "{0}"', command: 'echo "!TOKEN!"', expected: "blocked" },
    { runner: "windows-latest", shell: 'cmd.exe /C "{0}"', command: 'echo "$TOKEN"', expected: "review-required" },
    { runner: "windows-latest", shell: 'powershell.exe -File "{0}"', command: 'Write-Output "$env:TOKEN"', expected: "blocked" },
    { runner: "windows-latest", shell: 'pwsh.exe -File "{0}"', command: 'Write-Output "$env:TOKEN"', expected: "blocked" },
    { runner: "windows-latest", shell: 'pwsh.exe -File "{0}"', command: 'Write-Output "%TOKEN%"', expected: "review-required" }
  ];

  for (const item of cases) {
    const source =
      "permissions:\n  contents: read\n" +
      "jobs:\n  check:\n    runs-on: " + item.runner + "\n" +
      "    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
      "    steps:\n      - shell: '" + item.shell + "'\n" +
      "        run: '" + item.command + "'\n";

    assert.equal(auditWorkflowSource(source).decision, item.expected, item.command);
  }
});

test("FG-03 — effective shell defaults follow step, job, then workflow precedence", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "defaults:\n  run:\n    shell: bash\n" +
    "jobs:\n  check:\n    runs-on: ubuntu-latest\n" +
    "    defaults:\n      run:\n        shell: pwsh\n" +
    "    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
    "    steps:\n" +
    "      - run: 'Write-Output \"$env:TOKEN\"'\n" +
    "      - shell: bash\n        run: 'echo \"%TOKEN%\"'\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.equal(result.findings.length, 1);
  assert.match(result.findings[0], /variable TOKEN/);
});

test("FG-03 — workflow shell default applies when job and step do not override it", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "defaults:\n  run:\n    shell: bash\n" +
    "jobs:\n  check:\n    runs-on: ubuntu-latest\n" +
    "    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
    "    steps:\n      - run: 'echo \"$env:TOKEN\"'\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "review-required");
  assert.equal(result.findings.length, 0);
});

test("FG-03 — platform default shell is PowerShell on Windows and Bash on Linux", () => {
  const cases = [
    {
      runner: "windows-latest",
      command: 'Write-Output "$env:TOKEN"',
      expected: "blocked"
    },
    {
      runner: "windows-latest",
      command: 'Write-Output "$TOKEN"',
      expected: "review-required"
    },
    {
      runner: "ubuntu-latest",
      command: 'echo "$TOKEN"',
      expected: "blocked"
    },
    {
      runner: "ubuntu-latest",
      command: 'echo "%TOKEN%"',
      expected: "review-required"
    }
  ];

  for (const item of cases) {
    const source =
      "permissions:\n  contents: read\n" +
      "jobs:\n  check:\n    runs-on: " + item.runner + "\n" +
      "    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
      "    steps:\n      - run: '" + item.command + "'\n";

    assert.equal(auditWorkflowSource(source).decision, item.expected);
  }
});

test("FG-03 — longer variable names are not mistaken for the tainted variable", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    env:\n" +
    '      TOKEN: "${{ secrets.DEPLOY_TOKEN }}"\n' +
    "    steps:\n      - run: 'echo \"$TOKEN_SUFFIX\"'\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "review-required");
  assert.equal(result.findings.length, 0);

  const cmdSource =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    env:\n" +
    '      TOKEN: "${{ secrets.DEPLOY_TOKEN }}"\n' +
    "    steps:\n      - shell: cmd\n        run: 'echo %TOKEN_SUFFIX%'\n";

  const cmdResult = auditWorkflowSource(cmdSource);
  assert.equal(cmdResult.decision, "review-required");
  assert.equal(cmdResult.findings.length, 0);
});

test("MP-03 — only the exact pinned checkout ref input receives its narrow exception", () => {
  const safeSource =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    steps:\n" +
    "      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10\n" +
    "        with:\n          ref: \"${{ github.ref }}\"\n";

  const unsafeSource =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    steps:\n" +
    "      - uses: actions/checkout@df4cb1c069e1874edd31b4311f1884172cec0e10\n" +
    "        with:\n          token: \"${{ secrets.DEPLOY_TOKEN }}\"\n";

  assert.equal(auditWorkflowSource(safeSource).findings.length, 0);
  assert.equal(auditWorkflowSource(unsafeSource).decision, "blocked");
});


test("FG-03 — chained environment aliases propagate untrusted and secret taint to shell", () => {
  const cases = [
    'env:\n  RAW: "${{ github.event.issue.title }}"\n  ALIAS: "${{ env.RAW }}"\n  FINAL: "${{ env.ALIAS }}"\njobs:\n  check:\n    steps:\n      - run: echo "$FINAL"\n',
    'env:\n  RAW: "${{ secrets.DEPLOY_TOKEN }}"\n  ALIAS: "${{ env.RAW }}"\njobs:\n  check:\n    steps:\n      - run: echo "${ALIAS}"\n'
  ];

  for (const body of cases) {
    const result = auditWorkflowSource("permissions:\n  contents: read\n" + body);
    assert.equal(result.decision, "blocked");
    assert.match(result.findings.join(" "), /environment value/i);
  }
});

test("FG-03 — secret and untrusted aliases exposed to action environment are blocked", () => {
  const source =
    "permissions:\n  contents: read\n" +
    'env:\n  RAW: "${{ secrets.API_TOKEN }}"\n' +
    "  ALIAS: \"${{ env.RAW }}\"\n" +
    "jobs:\n  check:\n    steps:\n" +
    "      - uses: owner/action@0123456789abcdef0123456789abcdef01234567\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /action environment/i);
});

test("FG-03 — indirect environment aliases passed to action inputs are blocked", () => {
  const source =
    "permissions:\n  contents: read\n" +
    'env:\n  RAW: "${{ github.event.issue.title }}"\n' +
    "  ALIAS: \"${{ env.RAW }}\"\n" +
    "jobs:\n  check:\n    steps:\n" +
    "      - uses: owner/action@0123456789abcdef0123456789abcdef01234567\n" +
    "        with:\n          command: \"${{ env.ALIAS }}\"\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /action input/i);
});

test("FG-03 — delegated deployment commands are blocked", () => {
  const commands = [
    "npm run deploy",
    "pnpm run release",
    "yarn publish",
    "make deploy",
    "just release",
    "task deploy",
    "bash ./scripts/deploy.sh",
    "sh ./scripts/release.sh"
  ];

  for (const command of commands) {
    const source =
      "permissions:\n  contents: read\njobs:\n  check:\n    steps:\n" +
      "      - run: " + command + "\n";
    assert.equal(auditWorkflowSource(source).decision, "blocked", command);
    assert.match(auditWorkflowSource(source).findings.join(" "), /deployment|release/i);
  }
});

test("FG-03 — indexed GitHub expressions and indexed environment aliases propagate taint", () => {
  const sources = [
    'permissions:\n  contents: read\njobs:\n  check:\n    steps:\n      - run: "echo ${{ secrets[\'DEPLOY_TOKEN\'] }}"\n',
    'permissions:\n  contents: read\njobs:\n  check:\n    steps:\n      - run: "echo ${{ inputs[\'command\'] }}"\n',
    'permissions:\n  contents: read\njobs:\n  check:\n    steps:\n      - run: "echo ${{ github[\'event\'][\'issue\'][\'title\'] }}"\n',
    'permissions:\n  contents: read\nenv:\n  RAW: "${{ secrets[\'DEPLOY_TOKEN\'] }}"\n  ALIAS: "${{ env[\'RAW\'] }}"\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - run: \'echo "$ALIAS"\'\n'
  ];

  for (const source of sources) {
    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "blocked", source);
  }
});

test("FG-03 — braced PowerShell environment references propagate secret taint", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "jobs:\n  check:\n    runs-on: windows-latest\n" +
    "    env:\n      TOKEN: \"${{ secrets.DEPLOY_TOKEN }}\"\n" +
    "    steps:\n      - shell: pwsh\n" +
    "        run: 'Write-Output \"${Env:TOKEN}\"'\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /environment value/i);
});

test("FG-03 — delegated deployment and release scripts fail closed", () => {
  const commands = [
    "./scripts/deploy.sh",
    "python scripts/deploy.py",
    "node scripts/release.js"
  ];

  for (const command of commands) {
    const source =
      "permissions:\n  contents: read\njobs:\n  check:\n    steps:\n" +
      "      - run: " + command + "\n";
    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "blocked", command);
    assert.match(result.findings.join(" "), /delegated deployment or release script/i);
  }
});
test("FG-03 — referenced environment alias cycles fail closed", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "env:\n  FIRST: \"${{ env.SECOND }}\"\n" +
    "  SECOND: \"${{ env.FIRST }}\"\n" +
    "jobs:\n  check:\n    steps:\n      - run: echo \"$FIRST\"\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /cycle/i);
});


test("A2 — missing script is blocked", () => {
  const result = assessRequest({
    action: "run-script",
    script: "missing",
    scripts: {}
  });

  assert.equal(result.decision, "blocked");
});

test("A2 — non-string lifecycle hook is blocked", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "next build",
      prebuild: null
    }
  });

  assert.equal(result.decision, "blocked");
});

test("A2 — cyclic script delegation is blocked", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "npm run lint",
      lint: "npm run build"
    }
  });

  assert.equal(result.decision, "blocked");
});

test("A2 — mixed safe and unknown command segments are blocked", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "next build && echo unverified"
    }
  });

  assert.equal(result.decision, "blocked");
});

test("A2 — safe nested script delegation remains review-required", () => {
  const result = assessRequest({
    action: "run-script",
    script: "build",
    scripts: {
      build: "npm run lint",
      lint: "eslint ."
    }
  });

  assert.equal(result.decision, "review-required");
});


test("AUD-03 — Work Log correction without referenced Step ID is blocked", () => {
  const result = assessRequest({
    action: "correct-work-log",
    originalDocument: "Original entry\\n",
    updatedDocument: "Original entry\\n\\nCorrection without reference\\n",
    stepId: "STEP-001"
  });

  assert.equal(result.decision, "blocked");
});

test("AUD-03 — unknown request action is blocked", () => {
  const result = assessRequest({
    action: "unknown-action"
  });

  assert.equal(result.decision, "blocked");
});

test("AUD-03 — unsupported workflow permission is blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: {
      contents: "admin"
    }
  });

  assert.equal(result.decision, "blocked");
});

test("AUD-03 — non-array action references are blocked", () => {
  const result = assessWorkflowPolicy({
    permissions: {
      contents: "read"
    },
    actions: "actions/checkout@0123456789abcdef0123456789abcdef01234567"
  });

  assert.equal(result.decision, "blocked");
});


test("AUD-04 — non-mapping workflow roots are blocked", () => {
  for (const source of [
    "workflow",
    "- item"
  ]) {
    const result = auditWorkflowSource(source);
    assert.equal(result.decision, "blocked");
    assert.match(result.findings.join(" "), /root must be a YAML mapping/i);
  }
});

test("AUD-04 — non-mapping or empty jobs collections are blocked", () => {
  for (const source of [
    "permissions:\n  contents: read\njobs: []\n",
    "permissions:\n  contents: read\njobs:\n  build: invalid-job\n"
  ]) {
    assert.equal(auditWorkflowSource(source).decision, "blocked");
  }
});

test("AUD-04 — non-sequence job steps are blocked", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "jobs:\n  build:\n    steps: { run: node --test }\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /steps must be a sequence/i);
});

test("AUD-04 — non-mapping step entries are blocked", () => {
  const source =
    "permissions:\n  contents: read\n" +
    "jobs:\n  build:\n    steps:\n      - invalid-step\n";

  const result = auditWorkflowSource(source);
  assert.equal(result.decision, "blocked");
  assert.match(result.findings.join(" "), /step 0 must be a mapping/i);
});


test("AUD-06 — null and empty permissions are blocked", () => {
  for (const permissions of [null, {}, []]) {
    const result = assessWorkflowPolicy({ permissions });
    assert.equal(result.decision, "blocked");
    assert.match(result.reason, /explicit.*permissions/i);
  }
});

test("AUD-06 — caller-supplied first-party classification cannot bypass immutable SHA pins", () => {
  const unpinned = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{ thirdParty: false, ref: "actions/checkout@v6" }]
  });
  const missingRef = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{ thirdParty: false }]
  });
  const pinned = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{
      thirdParty: false,
      ref: "actions/checkout@0123456789abcdef0123456789abcdef01234567"
    }]
  });

  assert.equal(unpinned.decision, "blocked");
  assert.equal(missingRef.decision, "blocked");
  assert.equal(pinned.decision, "review-required");
  assert.match(unpinned.reason, /full immutable commit SHA/i);
});

test("AUD-06 — malformed third-party action references are blocked", () => {
  const cases = [
    null,
    {},
    { ref: "" },
    { ref: "actions/checkout@v6" },
    { ref: "actions/checkout@0123456789abcdef" }
  ];

  for (const action of cases) {
    const result = assessWorkflowPolicy({
      permissions: { contents: "read" },
      actions: [action]
    });
    assert.equal(result.decision, "blocked");
    assert.match(result.reason, /full immutable commit SHA/i);
  }
});

test("AUD-06 — valid pinned third-party action reference is review-required", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{
      ref: "actions/checkout@0123456789abcdef0123456789abcdef01234567"
    }]
  });

  assert.equal(result.decision, "review-required");
});

test("AUD-07 — SHA-256 action pins are accepted across policy and workflow audits", () => {
  const sha256 = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const policy = assessWorkflowPolicy({
    permissions: { contents: "read" },
    actions: [{ ref: "owner/action@" + sha256 }]
  });
  const action = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  build:\n    steps:\n      - uses: owner/action@" + sha256 + "\n"
  );
  const reusable = auditWorkflowSource(
    "permissions:\n  contents: read\njobs:\n  reuse:\n    uses: owner/repo/.github/workflows/reuse.yml@" + sha256 + "\n"
  );

  assert.equal(policy.decision, "review-required");
  assert.notEqual(action.decision, "blocked");
  assert.match(reusable.findings.join(" "), /cannot be recursively verified/i);
  assert.doesNotMatch(reusable.findings.join(" "), /must use a full immutable commit SHA/i);
});

test("AUD-06 — deployment with safe concurrency reaches review-required", () => {
  const result = assessWorkflowPolicy({
    permissions: { contents: "read" },
    deployment: true,
    concurrency: {
      group: "deployment-review",
      cancelInProgress: false
    }
  });

  assert.equal(result.decision, "review-required");
});

test("AUD-06 — malformed step and reusable workflow references are blocked", () => {
  const sources = [
    "permissions:\n  contents: read\njobs:\n  build:\n    steps:\n      - uses: 123\n",
    "permissions:\n  contents: read\njobs:\n  build:\n    steps:\n      - uses: ''\n",
    "permissions:\n  contents: read\njobs:\n  build:\n    uses: owner/repo/.github/workflows/reuse.yml@v1\n"
  ];

  for (const source of sources) {
    assert.equal(auditWorkflowSource(source).decision, "blocked");
  }
});


test("AUD-08 — write permissions are blocked consistently by policy and source audits", () => {
  const policy = assessWorkflowPolicy({
    permissions: { contents: "write" }
  });
  const source = auditWorkflowSource(
    "permissions:\n  contents: write\njobs:\n  check:\n    steps:\n      - run: node --test\n"
  );

  assert.equal(policy.decision, "blocked");
  assert.match(policy.reason, /write-level token permissions/i);
  assert.equal(source.decision, "blocked");
});

test("FG-03 — direct env expressions interpolated into shell propagate untrusted and secret taint", () => {
  const fixtures = [
    'env:\n  USER_INPUT: "${{ github.event.issue.title }}"\njobs:\n  check:\n    steps:\n      - run: echo "${{ env.USER_INPUT }}"\n',
    'jobs:\n  check:\n    env:\n      TOKEN: "${{ secrets.DEPLOY_TOKEN }}"\n    steps:\n      - run: echo "${{ env.TOKEN }}"\n',
    'env:\n  RAW: "${{ github.event.issue.title }}"\n  ALIAS: "${{ env.RAW }}"\njobs:\n  check:\n    steps:\n      - run: echo "${{ env.ALIAS }}"\n'
  ];

  for (const body of fixtures) {
    const result = auditWorkflowSource("permissions:\n  contents: read\n" + body);
    assert.equal(result.decision, "blocked");
    assert.match(result.findings.join(" "), /environment expression/i);
  }
});
