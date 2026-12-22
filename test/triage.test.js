import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, scan } from "../src/core/triage.js";
import { makeProposal, decide, writePlan, toMemoryRecord } from "../src/core/gate.js";

const crash = { key: "APP-1", summary: "App crash on login, cannot login", description: "Since the last release every user hits a crash and cannot login. Error 500 in the auth flow, blocked for the whole team." };
const typo = { key: "APP-2", summary: "Typo in the guide", description: "The documentation guide has a typo on the first page." };
const feature = { key: "APP-3", summary: "Feature request: please add support for saved views", description: "Please add support for saved views so teams can reuse filters." };

test("classifies a login crash as a high signal bug with medium written priority", () => {
  const result = classify(crash);
  assert.equal(result.category, "bug");
  assert.equal(result.prioritySignal, "high");
  assert.equal(result.priority, "medium");
  assert.equal(result.escalationFlag.level, "high");
  assert.equal(result.component, "auth");
  assert.ok(result.suggestedLabels.includes("bug"));
});

test("classifies docs and feature requests", () => {
  assert.equal(classify(typo).category, "docs");
  assert.equal(classify(typo).priority, "low");
  assert.equal(classify(feature).category, "feature");
  assert.ok(classify(feature).suggestedLabels.includes("enhancement"));
});

test("thin bug reports ask for more information", () => {
  const result = classify({ key: "APP-4", summary: "Broken", description: "error" });
  assert.ok(result.suggestedLabels.includes("needs-info"));
});

test("decision memory makes the same call twice and cites the precedent", () => {
  const memory = [{ issueKey: "APP-0", category: "bug", priority: "critical", summary: "App crash on login cannot login error auth blocked", title: "crash login" }];
  const result = classify(crash, memory);
  assert.equal(result.precedentKey, "APP-0");
  assert.equal(result.prioritySignal, "critical");
  assert.equal(result.priority, "critical");
  assert.ok(result.confidence > 0.9);
});

test("scan separates new issues from decided issues", () => {
  const memory = [{ issueKey: "APP-2", category: "docs", priority: "low", summary: "typo guide" }];
  const result = scan([crash, typo, feature], memory);
  assert.deepEqual(result.alreadyTriagedKeys, ["APP-2"]);
  assert.deepEqual(result.newKeys, ["APP-1", "APP-3"]);
  assert.equal(result.proposals.length, 2);
});

test("no write plan exists before approval", () => {
  const proposal = makeProposal(classify(crash), "rovo");
  assert.equal(writePlan(proposal), null);
  const rejected = decide(proposal, "rejected", "Godson");
  assert.equal(writePlan(rejected), null);
});

test("approved proposal yields an exact write plan and a memory record", () => {
  const proposal = decide(makeProposal(classify(crash), "rovo"), "approved", "Godson", "2026-12-11T09:00:00Z");
  const plan = writePlan(proposal);
  assert.equal(plan.issueKey, "APP-1");
  assert.equal(plan.setPriority, "medium");
  assert.equal(plan.setComponent, "auth");
  const record = toMemoryRecord(proposal);
  assert.equal(record.decision, "approved");
  assert.equal(record.decidedBy, "Godson");
});

test("decisions are final and need a named approver", () => {
  const proposal = makeProposal(classify(crash), "rovo");
  assert.throws(() => decide(proposal, "approved", ""));
  const done = decide(proposal, "approved", "Godson");
  assert.throws(() => decide(done, "rejected", "Godson"));
});

import { evaluate } from "../src/core/triage.js";

test("evaluation reports measured accuracy on a seeded set", () => {
  const issues = [crash, typo, feature];
  const truth = {
    "APP-1": { category: "bug", priority: "high" },
    "APP-2": { category: "docs", priority: "low" },
    "APP-3": { category: "feature", priority: "medium" },
  };
  const result = evaluate(issues, truth);
  assert.equal(result.count, 3);
  assert.equal(result.categoryAccuracy, 1);
  assert.equal(result.prioritySignalAccuracy, 1);
});
