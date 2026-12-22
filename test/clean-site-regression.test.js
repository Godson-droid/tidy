import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/core/triage.js";
import {
  makeProposal,
  decide,
  refreshPendingProposal,
  toMemoryRecord,
  makeDecisionLogEntry,
  agreementStats,
} from "../src/core/gate.js";
import { planApply, previewWrites } from "../src/core/apply.js";

// Clean site retest, 13 December 2026, judge recipe issues KAN-4 and
// KAN-5. Both issues were scanned before either was decided, so KAN-5
// held a stale pending proposal with the rubric call. The override on
// KAN-4 wrote priority only with no labels and a receipt naming the
// rubric call. Approving KAN-5 then applied the stale medium other call
// while the interface showed the precedent bug high call.

const issueOne = {
  key: "KAN-4",
  summary: "Customers keep getting signed out every few minutes",
  description:
    "Our whole office is signed out again and again while working on invoices. " +
    "It started after the weekend update. People lose their place and have to " +
    "sign in through the auth page over and over. This is stopping the morning run.",
  labels: [],
  priority: "Medium",
  components: [],
};
const issueTwo = {
  key: "KAN-5",
  summary: "Signed out every few minutes again on the web app",
  description:
    "Our customers keep getting signed out every few minutes again this morning. " +
    "The auth page asks for sign in over and over and work in progress is lost.",
  labels: [],
  priority: "Medium",
  components: [],
};
const live = { labels: ["team:web"], priority: "Medium", components: [], comments: [] };
const noComponents = { projectComponents: [], requireKnownComponent: true };

test("override to bug high writes labels and priority, receipt states final call", () => {
  const proposal = makeProposal(classify(issueOne, []), "rovo");
  assert.equal(proposal.proposedCall.category, "other");
  assert.deepEqual(proposal.proposedCall.labels, []);
  const decided = decide(proposal, "overridden", "george-account", {
    override: { category: "bug", priority: "high", note: "customers cannot stay signed in" },
  });
  assert.deepEqual(decided.finalCall.labels, ["bug"]);
  assert.equal(decided.overrideReason, "customers cannot stay signed in");
  const plan = planApply(live, decided, noComponents);
  assert.deepEqual(plan.addLabels, ["bug", "component-auth"]);
  assert.deepEqual(plan.mergedLabels, ["team:web", "bug", "component-auth"]);
  assert.equal(plan.setPriority, "high");
  assert.equal(plan.setPriorityName, "High");
  assert.equal(plan.skippedComponent, "auth");
  assert.match(plan.comment, /Final call: high priority bug for auth/);
  assert.match(plan.comment, /Override reason: customers cannot stay signed in/);
  assert.match(plan.comment, /labels added bug, component-auth; priority set to High/);
  assert.match(plan.comment, /Component auth does not exist on this project/);
  assert.ok(!plan.comment.includes("medium priority other"));
});

test("stale pending proposal refreshes to precedent call before approval", () => {
  const stale = makeProposal(classify(issueTwo, []), "rovo");
  assert.equal(stale.proposedCall.category, "other");
  assert.equal(stale.proposedCall.priority, "medium");

  const first = decide(makeProposal(classify(issueOne, []), "rovo"), "overridden", "george-account", {
    override: { category: "bug", priority: "high", note: "customers cannot stay signed in" },
  });
  const memory = [toMemoryRecord(first)];
  const fresh = classify(issueTwo, memory);
  assert.equal(fresh.category, "bug");
  assert.equal(fresh.prioritySignal, "high");
  assert.equal(fresh.priority, "high");
  assert.equal(fresh.precedent.issueKey, "KAN-4");
  // KAN-5 reports the same signed out problem again, so the duplicate
  // flag now names KAN-4 as well. The flag is a proposal for the
  // approver to confirm, and its label rides with the refreshed call.
  assert.equal(fresh.duplicate.issueKey, "KAN-4");

  const refreshed = refreshPendingProposal(stale, fresh);
  assert.equal(refreshed.id, stale.id);
  assert.equal(refreshed.requestedBy, "rovo");
  assert.deepEqual(refreshed.proposedCall, {
    category: "bug", priority: "high", component: "auth", labels: ["bug", "duplicate"],
  });

  const decided = decide(refreshed, "approved", "george-account");
  const plan = planApply(live, decided, noComponents);
  assert.deepEqual(plan.addLabels, ["bug", "duplicate", "component-auth"]);
  assert.equal(plan.setPriority, "high");
  assert.equal(plan.isEmpty, false);
  assert.match(plan.comment, /Final call: high priority bug for auth/);
  assert.match(plan.comment, /Precedent: On KAN-4/);
  assert.ok(!plan.comment.includes("already matched"));
  assert.ok(!plan.comment.includes("medium priority other"));

  const preview = previewWrites(live, decided, noComponents);
  assert.deepEqual(preview.addLabels, ["bug", "duplicate", "component-auth"]);
  assert.equal(preview.setPriority, "high");
});

test("decided proposals are never refreshed and agent requester approval stands", () => {
  const decided = decide(makeProposal(classify(issueOne, []), "rovo"), "approved", "george-account");
  assert.equal(refreshPendingProposal(decided, classify(issueOne, [])), decided);
});

test("a human requester cannot approve their own proposal", () => {
  const proposal = makeProposal(classify(issueOne, []), "george-account");
  assert.throws(
    () => decide(proposal, "approved", "george-account"),
    /Self approval is blocked/,
  );
  assert.throws(
    () => decide(proposal, "overridden", "george-account", { override: { priority: "high" } }),
    /Self approval is blocked/,
  );
  const byOther = decide(proposal, "approved", "another-account");
  assert.equal(byOther.status, "approved");
});

test("rates count one override and one approval, held entries deduped", () => {
  const first = decide(makeProposal(classify(issueOne, []), "rovo"), "overridden", "george-account", {
    override: { category: "bug", priority: "high" },
  });
  const memory = [toMemoryRecord(first)];
  const second = decide(
    refreshPendingProposal(makeProposal(classify(issueTwo, []), "rovo"), classify(issueTwo, memory)),
    "approved",
    "george-account",
  );
  const log = [
    makeDecisionLogEntry(first, { applyStatus: "held" }),
    makeDecisionLogEntry(first, { applyStatus: "applied" }),
    makeDecisionLogEntry(second, { applyStatus: "applied" }),
  ];
  const stats = agreementStats(log);
  assert.equal(stats.total, 2);
  assert.equal(stats.approved, 1);
  assert.equal(stats.overridden, 1);
  assert.equal(stats.agreementRate, 0.5);
  assert.equal(stats.overrideRate, 0.5);
  assert.equal(agreementStats([{ decision: "overridden" }]).overrideRate, 1);
});
