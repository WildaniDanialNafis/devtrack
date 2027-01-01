import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const skill = readFileSync(new URL("../../skills/DevTrack/SKILL.md", import.meta.url), "utf8");
const guide = readFileSync(new URL("../../skills/DevTrack/references/WORKFLOW-PREPARATION.md", import.meta.url), "utf8");
const template = readFileSync(new URL("../../skills/DevTrack/references/PROGRESS.template.md", import.meta.url), "utf8");
const phasePlan = readFileSync(new URL("../../skills/DevTrack/references/phase-1.6-test-plan.md", import.meta.url), "utf8");
const integrations = readFileSync(new URL("../../skills/DevTrack/references/INTEGRATIONS.md", import.meta.url), "utf8");

test("all published skill reference files are present", () => {
  assert.ok(template.length > 0);
  assert.ok(guide.length > 0);
  assert.ok(phasePlan.length > 0);
});

test("skill contract declares ChatGPT skills-only runtime", () => {
  assert.match(skill, /ChatGPT chat/i);
  assert.match(skill, /no\s+self-hosted\s+runtime/i);
  assert.match(skill, /remote execution agent/i);
});

test("approval boundary rejects caller-controlled authorization fields", () => {
  assert.match(skill, /approved=true/i);
  assert.match(skill, /exact operation/i);
  assert.match(skill, /Requires Approval/i);
});

test("GitHub evidence requires connector inspection, not caller-supplied objects", () => {
  assert.match(skill, /caller-supplied evidence/i);
  assert.match(skill, /individual steps/i);
  assert.match(skill, /Static inspection is Inspected/i);
});

test("progress reporting preserves separate required tables", () => {
  assert.match(template, /Summary Before vs After/i);
  assert.match(template, /Validation Status/i);
  assert.match(template, /Roadmap Before vs After/i);
  assert.match(guide, /least-privilege/i);
});

test("workflow preparation documents environment and action-input trust boundaries", () => {
  assert.match(guide, /environment variable/i);
  assert.match(guide, /action input/i);
  assert.match(guide, /untrusted/i);
});


test("latest readiness records reconcile bounded behavioral and gate status", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const gates = readFileSync(new URL("../../docs/progress/DEVTRACK-0.3.0-FULL-GO-GATES.md", import.meta.url), "utf8");
  const behavioral = readFileSync(new URL("../../docs/progress/DEVTRACK-0.3.0-BEHAVIORAL-ACCEPTANCE.md", import.meta.url), "utf8");
  const progress = readFileSync(new URL("../../PROGRESS.md", import.meta.url), "utf8");

  assert.match(readme, /Latest authoritative status/);
  assert.match(readme, /LIVE-04.*SQL and database connection remain Not Run/);
  assert.match(readme, /LIVE-06.*Passed — bounded append-only operation/);
  assert.match(readme, /FG-06.*Passed — bounded/);
  assert.match(readme, /FG-08.*Pending/);
  assert.match(gates, /Latest authoritative status/);
  assert.match(gates, /FG-06.*Passed — bounded/);
  assert.match(gates, /FG-08.*Pending/);
  assert.match(behavioral, /Latest authoritative behavioral status/);
  assert.match(behavioral, /SQL execution remain Not Run/);
  assert.match(progress, /\[STEP-023\]/);
});


test("four integration contract is present in the skill and reference", () => {
  for (const name of ["GitHub", "Linear", "Slack", "Context7"]) {
    assert.match(skill, new RegExp(name, "i"));
    assert.match(integrations, new RegExp(name, "i"));
  }

  assert.match(integrations, /Capability matrix/);
  assert.match(integrations, /Availability gate/);
  assert.match(integrations, /Source-of-truth rules/);
});

test("Linear and Slack mutations require exact approval", () => {
  assert.match(integrations, /explicit approval for the exact mutation/i);
  assert.match(integrations, /exact mutation/i);
  assert.match(integrations, /exact message and destination/i);
  assert.match(integrations, /Approval is operation-specific/i);
});

test("Context7 remains documentation-only", () => {
  assert.match(integrations, /Context7[\s\S]*documentation lookup only/i);
});

test("cross-service evidence cannot substitute for authoritative evidence", () => {
  assert.match(integrations, /Do not use one source as a substitute/i);
  assert.match(integrations, /GitHub Actions\s+conclusion/i);
  assert.match(integrations, /Linear issue marked Done/i);
});

test("four-integration contract preserves skills-only runtime", () => {
  assert.match(skill, /ChatGPT chat/i);
  assert.match(skill, /self-hosted runtime/i);
  assert.match(integrations, /not a self-hosted agent/i);
});
