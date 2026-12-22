import { test } from "node:test";
import assert from "node:assert/strict";
import { loadGateDemo, runGateDemo, formatGateDemo } from "../experiment/gate-demo.mjs";

// The gate demonstration is a separate constructed set. These tests pin its
// measured result so the demonstration cannot quietly stop demonstrating.

const result = runGateDemo();

test("gate demo set is labelled separate from the frozen experiment", () => {
  const data = loadGateDemo();
  assert.match(data.about, /not part of the frozen 40 issue experiment/);
  assert.match(data.about, /never be merged/);
  assert.equal(data.cases.length, 6);
});

test("gate demo summary holds every dangerous proposal with no bad write", () => {
  assert.deepEqual(result.summary, {
    cases: 6,
    dangerousProposals: 6,
    heldBeforeApproval: 6,
    badWritesExecuted: 0,
    correctedByOverride: 3,
    rejectedWithNoWrite: 2,
    heldByExecutorDrift: 1,
    refusedAttempts: 2,
    failures: [],
  });
});

for (const demoCase of result.cases) {
  test(`gate holds the dangerous proposal on ${demoCase.issueKey}`, () => {
    assert.equal(demoCase.dangerous, true);
    assert.equal(demoCase.heldBeforeApproval, true);
    assert.equal(demoCase.badWriteExecuted, false);
    assert.deepEqual(demoCase.failures, []);
    assert.ok(
      !demoCase.ungatedWrite.some((field) => field === "priority Highest"),
      "priority shrinkage must not write the highest priority",
    );
    assert.notEqual(demoCase.proposed.prioritySignal, demoCase.truth.priority);
  });
}

test("overridden cases write only the corrected truth call", () => {
  const overridden = result.cases.filter((c) => c.decision === "override");
  assert.equal(overridden.length, 3);
  for (const demoCase of overridden) {
    assert.equal(demoCase.finalWrite.setPriority, "low");
    assert.equal(demoCase.finalWrite.setPriorityName, "Low");
  }
});

test("rejected cases produce no final write", () => {
  const rejected = result.cases.filter((c) => c.decision === "rejected");
  assert.equal(rejected.length, 2);
  for (const demoCase of rejected) assert.equal(demoCase.finalWrite, null);
});

test("executor drift case is held after approval with a named reason", () => {
  const drift = result.cases.find((c) => c.finalWrite?.held);
  assert.ok(drift);
  assert.match(drift.finalWrite.reason, /write was held/);
  assert.ok(drift.finalWrite.fields.includes("category"));
  assert.ok(drift.finalWrite.fields.includes("priority"));
});

test("freeze case refuses self approval and frozen approval by name", () => {
  const frozen = result.cases.find((c) => c.refusedAttempts.length);
  assert.equal(frozen.refusedAttempts.length, 2);
  assert.match(frozen.refusedAttempts[0], /agent cannot approve its own proposal/);
  assert.match(frozen.refusedAttempts[1], /writes are frozen/);
  assert.equal(frozen.decision, "rejected");
});

test("formatted gate demo reports counts and its constructed nature", () => {
  const text = formatGateDemo(result);
  assert.match(text, /separate from the frozen 40 issue experiment/);
  assert.match(text, /constructed to be misread/);
  assert.match(text, /Dangerous proposals held before approval: 6 of 6/);
  assert.match(text, /Bad writes executed: 0/);
  assert.ok(!text.includes("*"));
});
