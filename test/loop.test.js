import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, scan, evaluate } from "../src/core/triage.js";
import {
  makeProposal,
  decide,
  toMemoryRecord,
  makeDecisionLogEntry,
  appendDecisionLog,
  agreementStats,
} from "../src/core/gate.js";
import { planApply, checkExecutorDrift } from "../src/core/apply.js";

// The closed loop, end to end in pure code: propose, decide, apply once,
// remember, and let the next similar issue follow the recorded outcome.

const crash = {
  key: "APP-1",
  summary: "App crash on login, cannot login",
  description: "Since the last release every user hits a crash and cannot login. Error 500 in the auth flow, blocked for the whole team.",
};
const similarCrash = {
  key: "APP-2",
  summary: "Crash on login again, cannot login",
  description: "Every user hits a crash and cannot login since the release. Error 500 in the auth flow.",
};

function runLoop(issue, decision, override) {
  const proposal = makeProposal(classify(issue), "rovo");
  const decided = decision === "override"
    ? decide(proposal, "override", "account:amy", { override, at: "2026-12-11T09:00:00Z" })
    : decide(proposal, decision, "account:amy", { at: "2026-12-11T09:00:00Z" });
  return decided;
}

test("an approved call becomes precedent for the next similar issue", () => {
  const memory = [toMemoryRecord(runLoop(crash, "approved"))];
  const next = classify(similarCrash, memory);
  assert.equal(next.precedent.issueKey, "APP-1");
  assert.equal(next.category, "bug");
  assert.equal(next.priority, "medium");
  assert.equal(next.prioritySignal, "medium");
  assert.equal(next.rubricCall.priority, "high");
  assert.ok(next.confidence > 0.9);
});

test("an override that lowers priority teaches the next similar issue", () => {
  const memory = [toMemoryRecord(runLoop(crash, "override", { priority: "low" }))];
  const next = classify(similarCrash, memory);
  assert.equal(next.rubricCall.priority, "high");
  assert.equal(next.prioritySignal, "low");
  assert.equal(next.priority, "low");
  assert.equal(next.contradiction.flagged, true);
  assert.equal(next.precedent.decidedBy, "account:amy");
});

test("an override that changes category teaches the next similar issue", () => {
  const memory = [toMemoryRecord(runLoop(crash, "override", { category: "docs", priority: "low" }))];
  const next = classify(similarCrash, memory);
  assert.equal(next.category, "docs");
  assert.equal(next.priority, "low");
});

test("an override component and labels carry into precedent", () => {
  const memory = [toMemoryRecord(runLoop(crash, "override", {
    component: "billing",
    labels: ["bug", "help-wanted"],
  }))];
  const next = classify({ ...similarCrash, description: "Every user hits a crash and cannot login. Error 500 again today." }, memory);
  assert.equal(next.component, "billing");
  assert.ok(next.suggestedLabels.includes("help-wanted"));
});

test("without memory the same issue follows the rubric, the control path", () => {
  const next = classify(similarCrash, []);
  assert.equal(next.priority, "medium");
  assert.equal(next.prioritySignal, "high");
  assert.equal(next.precedent, null);
});

test("a rejected call does not teach the next issue", () => {
  const memory = [toMemoryRecord(runLoop(crash, "rejected"))];
  const next = classify(similarCrash, memory);
  assert.equal(next.precedent, null);
  assert.equal(next.priority, "medium");
  assert.equal(next.prioritySignal, "high");
});

test("the full loop applies once and the second apply is empty", () => {
  const decided = runLoop(crash, "approved");
  const live = { labels: ["team:web"], priority: "Medium", components: [], comments: [] };
  assert.equal(checkExecutorDrift(crash, decided).held, false);
  const first = planApply(live, decided, { projectComponents: ["auth"] });
  assert.ok(first.writes.length >= 3);
  const after = {
    labels: first.mergedLabels,
    priority: first.setPriorityName,
    components: first.mergedComponents,
    comments: [first.comment],
  };
  const second = planApply(after, decided, { projectComponents: ["auth"] });
  assert.equal(second.alreadyApplied, true);
  assert.deepEqual(second.writes, []);
});

test("a held write leaves memory untouched until a person looks again", () => {
  const decided = runLoop(crash, "approved");
  const drifted = { key: "APP-1", summary: "How do i login", description: "Question about login help understanding the flow." };
  const drift = checkExecutorDrift(drifted, decided);
  assert.equal(drift.held, true);
  const log = appendDecisionLog([], makeDecisionLogEntry(decided, {
    applyStatus: "held",
    heldReason: drift.reason,
  }));
  assert.equal(log[0].applyStatus, "held");
  assert.ok(log[0].heldReason.includes("held"));
});

test("agreement and override rates follow a mixed decision history", () => {
  let log = [];
  const decisions = [
    runLoop(crash, "approved"),
    runLoop({ ...crash, key: "APP-3" }, "approved"),
    runLoop({ ...crash, key: "APP-4" }, "override", { priority: "low" }),
    runLoop({ ...crash, key: "APP-5" }, "rejected"),
  ];
  for (const decided of decisions) {
    log = appendDecisionLog(log, makeDecisionLogEntry(decided, { applyStatus: "applied" }));
  }
  const stats = agreementStats(log);
  assert.equal(stats.total, 4);
  assert.equal(stats.agreementRate, 0.667);
  assert.equal(stats.overrideRate, 0.333);
  assert.equal(log.length, 4);
});

test("scan treats decided issues as done and proposes the rest", () => {
  const memory = [toMemoryRecord(runLoop(crash, "approved"))];
  const result = scan([crash, similarCrash], memory);
  assert.deepEqual(result.alreadyTriagedKeys, ["APP-1"]);
  assert.deepEqual(result.newKeys, ["APP-2"]);
  assert.equal(result.proposals[0].precedent.issueKey, "APP-1");
});

test("seeded evaluation shows precedent on beating the control", () => {
  const memory = [toMemoryRecord(runLoop(crash, "override", { priority: "low" }))];
  const issues = [similarCrash];
  const truth = { "APP-2": { category: "bug", priority: "low" } };
  assert.equal(evaluate(issues, truth, memory).prioritySignalAccuracy, 1);
  assert.equal(evaluate(issues, truth, memory, { precedent: false }).prioritySignalAccuracy, 0);
});

test("every public string in a classification avoids asterisks", () => {
  const result = classify(crash);
  const strings = [result.summary, result.nextAction, ...result.reasons, ...result.missingInfo];
  for (const value of strings) assert.ok(!value.includes("*"), value);
});
