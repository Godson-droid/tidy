import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/core/triage.js";
import { makeProposal, decide } from "../src/core/gate.js";
import {
  mapPriority,
  unmapPriority,
  receiptMarker,
  hasReceipt,
  planDelta,
  planApply,
  appliedDeltaSummary,
  receiptForOutcome,
  previewWrites,
  checkExecutorDrift,
  defaultSettings,
  setFreeze,
  assertNotFrozen,
  isFrozen,
} from "../src/core/apply.js";

const crash = {
  key: "APP-1",
  summary: "App crash on login, cannot login",
  description: "Since the last release every user hits a crash and cannot login. Error 500 in the auth flow, blocked for the whole team.",
};
const approvedProposal = (override) =>
  override
    ? decide(makeProposal(classify(crash), "rovo"), "override", "account:amy", { override })
    : decide(makeProposal(classify(crash), "rovo"), "approved", "account:amy");

const liveState = {
  labels: ["team:web"],
  priority: "Medium",
  components: [],
  comments: [],
};

for (const [internal, jira] of [["critical", "Highest"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]) {
  test(`priority ${internal} maps to Jira ${jira} and back`, () => {
    assert.equal(mapPriority(internal), jira);
    assert.equal(unmapPriority(jira), internal);
  });
}

test("unknown priorities map to null instead of guessing", () => {
  assert.equal(mapPriority("urgent"), null);
  assert.equal(unmapPriority("urgent"), null);
  assert.equal(unmapPriority(null), null);
});

test("the receipt marker is stable and carries the proposal id", () => {
  assert.equal(receiptMarker("proposal:APP-1:9"), "tidy:receipt:proposal:APP-1:9");
  assert.equal(receiptMarker("proposal:APP-1:9"), receiptMarker("proposal:APP-1:9"));
});

test("labels merge with existing labels and never replace them", () => {
  const plan = planApply(liveState, approvedProposal(), { projectComponents: ["auth"] });
  assert.ok(plan.mergedLabels.includes("team:web"));
  assert.ok(plan.mergedLabels.includes("bug"));
  assert.deepEqual(plan.addLabels, ["bug"]);
});

test("labels already present are not written again", () => {
  const plan = planApply({ ...liveState, labels: ["bug", "team:web"] }, approvedProposal(), { projectComponents: ["auth"] });
  assert.deepEqual(plan.addLabels, []);
  assert.ok(!plan.writes.some((w) => w.type === "labels"));
});

test("priority is only written when it differs, by Jira name", () => {
  const plan = planApply(liveState, approvedProposal({ priority: "high" }), { projectComponents: ["auth"] });
  assert.equal(plan.setPriority, "high");
  assert.equal(plan.setPriorityName, "High");
  const same = planApply({ ...liveState, priority: "High" }, approvedProposal({ priority: "high" }), { projectComponents: ["auth"] });
  assert.equal(same.setPriority, null);
});

test("a rejected priority write is not claimed in the receipt delta", () => {
  const proposal = approvedProposal({ priority: "high" });
  const plan = planApply(
    { ...liveState, priority: "Minor" },
    proposal,
    { projectComponents: ["auth"] },
  );
  assert.equal(plan.setPriorityName, "Critical");
  assert.ok(plan.comment.includes("priority set to Critical"));
  const outcome = receiptForOutcome(proposal, plan, {
    skippedFields: ["priority"],
    notes: ["Skipped priority: Jira rejected it with 400."],
  });
  assert.equal(outcome.deltaSummary, "labels added bug; component set to auth");
  assert.ok(!outcome.comment.includes("priority set to Critical"));
  assert.ok(outcome.comment.includes("Skipped priority"));
  assert.equal(appliedDeltaSummary(plan, ["priority"]), outcome.deltaSummary);
});

test("when every field write is rejected the receipt says no field changed", () => {
  const proposal = approvedProposal({ priority: "high" });
  const plan = planApply(liveState, proposal, { projectComponents: ["auth"] });
  const outcome = receiptForOutcome(proposal, plan, {
    skippedFields: ["labels", "priority", "components"],
    notes: ["Skipped priority: Jira rejected it with 400."],
  });
  assert.equal(
    outcome.deltaSummary,
    "no field changed; Jira rejected labels, priority, components",
  );
  assert.ok(!outcome.comment.includes("already matched"));
  assert.ok(!outcome.comment.includes("priority set to High"));
});

test("a component that exists on the project is written and merged", () => {
  const plan = planApply({ ...liveState, components: ["web"] }, approvedProposal(), { projectComponents: ["auth", "web"] });
  assert.equal(plan.setComponent, "auth");
  assert.deepEqual(plan.mergedComponents, ["web", "auth"]);
});

test("a component missing from the project is skipped with a note", () => {
  const plan = planApply(liveState, approvedProposal(), { projectComponents: ["web"] });
  assert.equal(plan.setComponent, null);
  assert.equal(plan.skippedComponent, "auth");
  assert.ok(plan.notes.some((n) => n.includes("does not exist")));
  assert.ok(plan.addLabels.length > 0);
});

test("an unverifiable component list skips the component when required", () => {
  const plan = planApply(liveState, approvedProposal(), { projectComponents: null, requireKnownComponent: true });
  assert.equal(plan.setComponent, null);
  assert.equal(plan.skippedComponent, "auth");
});

test("a component already on the issue is not written again", () => {
  const plan = planApply({ ...liveState, components: ["auth"] }, approvedProposal(), { projectComponents: ["auth"] });
  assert.equal(plan.setComponent, null);
  assert.equal(plan.skippedComponent, null);
});

test("an unassigned component writes nothing", () => {
  const delta = planDelta(liveState, { labels: [], priority: "medium", component: "unassigned" });
  assert.equal(delta.setComponent, null);
  assert.equal(delta.isEmpty, true);
});

test("the first apply always leaves a receipt comment with the marker", () => {
  const plan = planApply(liveState, approvedProposal(), { projectComponents: ["auth"] });
  assert.ok(plan.comment.includes(receiptMarker(plan.proposalId)));
  assert.ok(plan.writes.some((w) => w.type === "comment"));
});

test("a first apply with an empty delta still leaves the receipt", () => {
  const settled = { labels: ["bug"], priority: "Medium", components: ["auth"], comments: [] };
  const plan = planApply(settled, approvedProposal(), { projectComponents: ["auth"] });
  assert.equal(plan.isEmpty, true);
  assert.ok(plan.comment.includes("already matched"));
  assert.deepEqual(plan.writes.map((w) => w.type), ["comment"]);
});

test("applying twice changes nothing the second time", () => {
  const proposal = approvedProposal();
  const first = planApply(liveState, proposal, { projectComponents: ["auth"] });
  const afterFirst = {
    labels: first.mergedLabels,
    priority: first.setPriorityName,
    components: first.mergedComponents,
    comments: [first.comment],
  };
  const second = planApply(afterFirst, proposal, { projectComponents: ["auth"] });
  assert.equal(second.alreadyApplied, true);
  assert.deepEqual(second.writes, []);
  assert.equal(second.comment, null);
  assert.deepEqual(second.addLabels, []);
  assert.equal(second.setPriority, null);
  assert.equal(second.setComponent, null);
});

test("a receipt marker in stored markers also makes apply idempotent", () => {
  const proposal = approvedProposal();
  const plan = planApply(
    { ...liveState, receiptMarkers: [receiptMarker(proposal.id)] },
    proposal,
    { projectComponents: ["auth"] },
  );
  assert.equal(plan.alreadyApplied, true);
  assert.deepEqual(plan.writes, []);
});

test("hasReceipt reads comment bodies in string and object form", () => {
  assert.equal(hasReceipt({ comments: ["done tidy:receipt:proposal:APP-1"] }, "proposal:APP-1"), true);
  assert.equal(hasReceipt({ comments: [{ body: "tidy:receipt:proposal:APP-1" }] }, "proposal:APP-1"), true);
  assert.equal(hasReceipt({ comments: ["nothing here"] }, "proposal:APP-1"), false);
});

test("a pending or rejected proposal cannot be applied", () => {
  const pending = makeProposal(classify(crash), "rovo");
  assert.throws(() => planApply(liveState, pending), /Only an approved proposal/);
  const rejected = decide(pending, "rejected", "account:amy");
  assert.throws(() => planApply(liveState, rejected), /Only an approved proposal/);
});

test("the freeze switch blocks the apply planner with a named error", () => {
  const settings = { frozen: true, frozenBy: "account:admin", frozenAt: "2026-12-11T08:00:00Z", reason: "Release week" };
  assert.throws(
    () => planApply(liveState, approvedProposal(), { settings }),
    (error) => error.name === "TidyFrozenError" && /Release week/.test(error.message),
  );
});

test("preview writes show the delta without receipt logic", () => {
  const preview = previewWrites(liveState, classify(crash), { projectComponents: ["auth"] });
  assert.deepEqual(preview.addLabels, ["bug"]);
  assert.equal(preview.setPriorityName, null);
  assert.equal(preview.setComponent, "auth");
});

test("the executor holds the write when the category drifted", () => {
  const proposal = approvedProposal();
  const drifted = { key: "APP-1", summary: "Typo in the login guide", description: "The documentation guide has a typo." };
  const result = checkExecutorDrift(drifted, proposal);
  assert.equal(result.held, true);
  assert.ok(result.fields.includes("category"));
  assert.ok(result.reason.includes("held"));
});

test("the executor holds the write when the priority drifted", () => {
  const proposal = approvedProposal();
  const drifted = { ...crash, description: `${crash.description} This is now an outage with data loss for all users.` };
  const result = checkExecutorDrift(drifted, proposal);
  assert.equal(result.held, true);
  assert.ok(result.fields.includes("priority"));
  assert.equal(result.liveCall.priority, "critical");
});

test("the executor passes when the live issue still reads the same", () => {
  const result = checkExecutorDrift(crash, approvedProposal());
  assert.equal(result.held, false);
  assert.equal(result.ok, true);
  assert.equal(result.reason, null);
});

test("an approver override does not trip the executor hold by itself", () => {
  const proposal = approvedProposal({ priority: "low", category: "docs" });
  const result = checkExecutorDrift(crash, proposal);
  assert.equal(result.held, false);
  assert.equal(result.finalCall.priority, "low");
});

test("freeze settings record who, when and why", () => {
  const settings = setFreeze(defaultSettings(), {
    frozen: true, by: "account:admin", at: "2026-12-11T08:00:00Z", reason: "Release week",
  });
  assert.deepEqual(settings, {
    frozen: true, frozenBy: "account:admin", frozenAt: "2026-12-11T08:00:00Z", reason: "Release week",
  });
  assert.equal(isFrozen(settings), true);
  assert.throws(() => assertNotFrozen(settings), /frozen/);
});

test("unfreezing clears the freeze and records who lifted it", () => {
  const frozenSettings = setFreeze(defaultSettings(), { frozen: true, by: "account:admin" });
  const lifted = setFreeze(frozenSettings, { frozen: false, by: "account:amy", at: "2026-12-12T08:00:00Z" });
  assert.equal(lifted.frozen, false);
  assert.equal(lifted.unfrozenBy, "account:amy");
  assert.equal(assertNotFrozen(lifted), true);
});

test("changing the freeze switch needs a named person", () => {
  assert.throws(() => setFreeze(defaultSettings(), { frozen: true, by: "" }), /named person/);
});

test("default settings are unfrozen", () => {
  assert.equal(defaultSettings().frozen, false);
  assert.equal(isFrozen(null), false);
  assert.equal(assertNotFrozen(null), true);
});

import { resolvePriorityValue } from "../src/core/apply.js";

test("priority resolves against editmeta allowed values, not a guessed scheme", () => {
  const modern = ["Highest", "High", "Medium", "Low", "Lowest"]
    .map((name, i) => ({ id: String(i + 1), name }));
  assert.deepEqual(resolvePriorityValue("low", modern), { id: "4", name: "Low" });
  assert.deepEqual(resolvePriorityValue("critical", modern), { id: "1", name: "Highest" });
  const legacy = ["Blocker", "Critical", "Major", "Minor", "Trivial"]
    .map((name, i) => ({ id: String(i + 1), name }));
  assert.deepEqual(resolvePriorityValue("low", legacy), { id: "4", name: "Minor" });
  assert.deepEqual(resolvePriorityValue("high", legacy), { id: "2", name: "Critical" });
  // Custom scheme that caused the 400: Critical on top, no Minor.
  const custom = ["Critical", "High", "Medium", "Low"]
    .map((name, i) => ({ id: String(10000 + i), name }));
  assert.deepEqual(resolvePriorityValue("low", custom), { id: "10003", name: "Low" });
  assert.deepEqual(resolvePriorityValue("critical", custom), { id: "10000", name: "Critical" });
  assert.deepEqual(resolvePriorityValue("high", custom), { id: "10001", name: "High" });
  assert.equal(resolvePriorityValue("low", []), null);
  assert.equal(resolvePriorityValue("low", null), null);
});
