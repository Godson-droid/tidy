import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  scan,
  evaluate,
  tokensOf,
  stemToken,
  containmentScore,
  jaccardScore,
  priorityDistance,
  guardLabels,
  unknownLabels,
  findPrecedent,
  citePrecedent,
  detectContradiction,
  assessCompleteness,
} from "../src/core/triage.js";
import {
  makeProposal,
  decide,
  writePlan,
  toMemoryRecord,
  appendDecisionLog,
  agreementStats,
  isAgentIdentity,
} from "../src/core/gate.js";
import {
  mapPriority,
  unmapPriority,
  normaliseSettings,
  assertNotFrozen,
  setFreeze,
  hasReceipt,
  planDelta,
  previewWrites,
  planApply,
  checkExecutorDrift,
  receiptComment,
} from "../src/core/apply.js";

// Edge cases in the thinner corners of triage, gate and apply. Each test
// pins behaviour a caller or an approver can actually meet.

const crash = {
  key: "APP-1",
  summary: "App crash on login, cannot login",
  description: "Since the last release every user hits a crash and cannot login. Error 500 in the auth flow, blocked for the whole team.",
};
const proposal = () => makeProposal(classify(crash), "rovo");

test("classify survives an issue with no summary or description", () => {
  const result = classify({ key: "APP-9" });
  assert.equal(result.category, "other");
  assert.equal(result.priority, "medium");
  assert.equal(result.component, "unassigned");
  assert.equal(result.confidence, 0.4);
  assert.ok(result.missingInfo.length > 0);
});

test("classify accepts a title in place of a summary", () => {
  const result = classify({ key: "APP-9", title: "Typo in the guide", description: "documentation typo" });
  assert.equal(result.category, "docs");
  assert.equal(result.issueSummary, "Typo in the guide");
});

test("tokens drop short words and stop words", () => {
  const tokens = tokensOf("The crash and the error for all of us");
  assert.ok(tokens.has("crash"));
  assert.ok(tokens.has("error"));
  assert.ok(!tokens.has("the"));
  assert.ok(!tokens.has("and"));
  assert.equal(tokensOf("").size, 0);
  assert.equal(tokensOf(null).size, 0);
});

test("stemming folds word forms of one word into one token", () => {
  assert.equal(stemToken("arriving"), stemToken("arrived"));
  assert.equal(stemToken("arriving"), stemToken("arrive"));
  assert.equal(stemToken("notifications"), stemToken("notification"));
  assert.equal(stemToken("settings"), stemToken("setting"));
  assert.equal(stemToken("mondays"), stemToken("monday"));
  assert.equal(stemToken("stopped"), stemToken("stop"));
  assert.equal(stemToken("entries"), stemToken("entry"));
  // Prefixes survive, so a negated form never merges with its opposite.
  assert.notEqual(stemToken("unchanged"), stemToken("changed"));
  // Stemming is not synonym handling. Different verbs stay different.
  assert.notEqual(stemToken("finds"), stemToken("returns"));
});

test("tokens drop recurrence words and long instance numbers", () => {
  const tokens = tokensOf("Charged again for invoice 00142, same as order 90210, error 500");
  assert.ok(!tokens.has("again"));
  assert.ok(!tokens.has("same"));
  assert.ok(!tokens.has("00142"));
  assert.ok(!tokens.has("90210"));
  assert.ok(tokens.has("500"));
  assert.ok(tokens.has("invoic"));
});

test("overlap scores are zero when either side is empty", () => {
  assert.equal(containmentScore(new Set(), new Set(["crash"])), 0);
  assert.equal(jaccardScore(new Set(["crash"]), new Set()), 0);
  assert.equal(containmentScore(new Set(["crash"]), new Set(["crash", "login"])), 1);
  assert.equal(jaccardScore(new Set(["crash"]), new Set(["crash"])), 1);
});

test("priority distance measures steps and ignores unknown names", () => {
  assert.equal(priorityDistance("critical", "low"), 3);
  assert.equal(priorityDistance("high", "medium"), 1);
  assert.equal(priorityDistance("urgent", "low"), 0);
  assert.equal(priorityDistance(null, null), 0);
});

test("label guards deduplicate and split known from unknown", () => {
  assert.deepEqual(guardLabels(), []);
  assert.deepEqual(unknownLabels(["bug", "urgent", "urgent", "nope"]), ["urgent", "nope"]);
});

test("findPrecedent ignores records with an unknown category", () => {
  const memory = [{
    issueKey: "APP-0", summary: crash.summary, description: crash.description,
    category: "incident", priority: "high", decision: "approved",
  }];
  assert.equal(findPrecedent(crash, memory), null);
});

test("findPrecedent tolerates missing memory and a custom threshold", () => {
  assert.equal(findPrecedent(crash, null), null);
  assert.equal(findPrecedent(crash, undefined), null);
  const memory = [{
    issueKey: "APP-0", summary: "crash login zebra", category: "bug", priority: "high",
    decision: "approved", decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  }];
  assert.ok(findPrecedent(crash, memory, 0.1));
  assert.equal(findPrecedent(crash, memory, 0.99), null);
});

test("citePrecedent names an unnamed approver and unrecorded date honestly", () => {
  const citation = citePrecedent({ issueKey: "APP-0", category: "bug", priority: "high" });
  assert.equal(citation.decidedBy, null);
  assert.match(citation.quote, /an unnamed approver/);
  assert.match(citation.quote, /an unrecorded date/);
  assert.equal(citation.recordedCall.component, "unassigned");
  assert.equal(citePrecedent(null), null);
});

test("a one step priority move into critical flags a contradiction", () => {
  const citation = citePrecedent({
    issueKey: "APP-0", category: "bug", priority: "high", component: "auth",
    decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  });
  const contradiction = detectContradiction({ category: "bug", priority: "critical" }, citation);
  assert.equal(contradiction.flagged, true);
  assert.deepEqual(contradiction.fields, ["priority"]);
});

test("completeness for other and docs categories asks only the shared checks", () => {
  const other = assessCompleteness({ summary: "Weekly sync notes for the team", description: "Notes for the whole team from the weekly sync meeting today." }, "other");
  assert.equal(other.checksTotal, 3);
  assert.ok(other.completeness > 0);
});

test("scan of an empty queue proposes nothing", () => {
  const result = scan([], []);
  assert.equal(result.fetchedCount, 0);
  assert.deepEqual(result.newKeys, []);
  assert.deepEqual(result.proposals, []);
});

test("evaluate of an empty set reports zero counts, not a crash", () => {
  const result = evaluate([], {});
  assert.equal(result.count, 0);
  assert.equal(result.categoryAccuracy, 0);
  assert.equal(result.duplicateFlags, 0);
});

test("precedent labels outside the vocabulary never carry into a proposal", () => {
  const memory = [{
    issueKey: "APP-0", summary: crash.summary, description: crash.description,
    category: "bug", priority: "high", component: "auth",
    labels: ["bug", "urgent"], decision: "approved",
    decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  }];
  const result = classify({ ...crash, key: "APP-2" }, memory);
  assert.ok(result.suggestedLabels.includes("bug"));
  assert.ok(!result.suggestedLabels.includes("urgent"));
});

test("agent identities are recognised in their common shapes", () => {
  for (const identity of ["rovo", "Rovo", " tidy ", "agent", "system", "rovo:tidy", "agent:bot"]) {
    assert.equal(isAgentIdentity(identity), true, identity);
  }
  for (const identity of ["account:amy", "Godson", "", null, undefined]) {
    assert.equal(isAgentIdentity(identity), false, String(identity));
  }
});

test("makeProposal refuses a classification without an issue key", () => {
  assert.throws(() => makeProposal({}, "rovo"), /issue key/);
  assert.throws(() => makeProposal(null, "rovo"), /issue key/);
  assert.throws(() => makeProposal(classify(crash), "  "), /requester/);
});

test("decision words accept synonyms, casing and stray spaces", () => {
  assert.equal(decide(proposal(), " Approve ", "account:amy").decision, "approved");
  assert.equal(decide(proposal(), "REJECT", "account:amy").decision, "rejected");
  assert.equal(
    decide(proposal(), "overridden", "account:amy", { override: { priority: "low" } }).decision,
    "override",
  );
});

test("an override can change labels alone and is recorded as an override", () => {
  const decided = decide(proposal(), "override", "account:amy", {
    override: { labels: ["bug", "help-wanted"] },
  });
  assert.equal(decided.decision, "override");
  assert.deepEqual(decided.overrideFields, ["labels"]);
  assert.deepEqual(decided.finalCall.labels, ["bug", "help-wanted"]);
});

test("override validation refuses blank components and non object input", () => {
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: { component: "  " } }),
    /cannot be blank/,
  );
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: "low" }),
    /changed fields/,
  );
});

test("agreement stats with only rejections keep agreement rates null", () => {
  const stats = agreementStats([{ decision: "rejected" }, { decision: "rejected" }]);
  assert.equal(stats.total, 2);
  assert.equal(stats.agreementRate, null);
  assert.equal(stats.overrideRate, null);
  assert.equal(stats.rejectionRate, 1);
});

test("appendDecisionLog starts from nothing and leaves the old log alone", () => {
  const first = appendDecisionLog(null, { proposalId: "p1" });
  const second = appendDecisionLog(first, { proposalId: "p2" });
  assert.equal(first.length, 1);
  assert.equal(second.length, 2);
});

test("writePlan with live state returns the delta plan, without it the target call", () => {
  const decided = decide(proposal(), "approved", "account:amy");
  const target = writePlan(decided);
  assert.equal(target.setPriority, "medium");
  const delta = writePlan(decided, { labels: ["bug"], priority: "Medium", components: ["auth"], comments: [] });
  assert.deepEqual(delta.addLabels, []);
  assert.equal(delta.setPriority, null);
  assert.equal(delta.alreadyApplied, false);
});

test("a rejected memory record keeps the proposed call but never teaches", () => {
  const rejected = decide(proposal(), "rejected", "account:amy");
  const record = toMemoryRecord(rejected);
  assert.equal(record.decision, "rejected");
  assert.equal(record.category, "bug");
  const next = classify({ ...crash, key: "APP-2" }, [record]);
  assert.equal(next.precedent, null);
});

test("unmapPriority accepts Jira names and internal names in any case", () => {
  assert.equal(unmapPriority("Highest"), "critical");
  assert.equal(unmapPriority("highest"), "critical");
  assert.equal(unmapPriority("CRITICAL"), "critical");
  assert.equal(unmapPriority("Low"), "low");
  assert.equal(unmapPriority(""), null);
  assert.equal(mapPriority(undefined), null);
});

test("settings normalise from nothing and freeze assertion passes when open", () => {
  assert.deepEqual(normaliseSettings(null), {
    frozen: false, frozenBy: null, frozenAt: null, reason: null,
  });
  assert.equal(normaliseSettings({ frozen: "yes" }).frozen, true);
  assert.equal(assertNotFrozen(null), true);
  assert.equal(assertNotFrozen({ frozen: false }), true);
});

test("setFreeze refuses a blank actor in both directions", () => {
  assert.throws(() => setFreeze(null, { frozen: true, by: "" }), /named person/);
  assert.throws(() => setFreeze(null, { frozen: false, by: null }), /named person/);
});

test("hasReceipt tolerates missing state and plain proposal markers", () => {
  assert.equal(hasReceipt(null, "proposal:APP-1"), false);
  assert.equal(hasReceipt({}, "proposal:APP-1"), false);
  assert.equal(hasReceipt({ receiptMarkers: ["proposal:APP-1"] }, "proposal:APP-1"), true);
  assert.equal(hasReceipt({ comments: [{ text: "tidy:receipt:proposal:APP-1" }] }, "proposal:APP-1"), true);
});

test("planDelta writes no priority when the Jira name already matches", () => {
  const delta = planDelta(
    { labels: [], priority: "Highest", components: [] },
    { labels: [], priority: "critical", component: "unassigned" },
  );
  assert.equal(delta.setPriority, null);
  assert.equal(delta.isEmpty, true);
});

test("previewWrites accepts a proposal and a bare classification alike", () => {
  const decided = decide(proposal(), "approved", "account:amy");
  const live = { labels: [], priority: "Medium", components: [] };
  const fromProposal = previewWrites(live, decided, { projectComponents: ["auth"] });
  const fromClassification = previewWrites(live, classify(crash), { projectComponents: ["auth"] });
  assert.equal(fromProposal.setPriority, null);
  assert.equal(fromClassification.setPriority, null);
  assert.equal(fromProposal.setComponent, "auth");
});

test("planApply accepts the legacy overridden status", () => {
  const decided = decide(proposal(), "override", "account:amy", { override: { priority: "low" } });
  const legacy = { ...decided, status: "overridden" };
  const plan = planApply({ labels: [], priority: "Medium", components: [], comments: [] }, legacy, {
    projectComponents: ["auth"],
  });
  assert.equal(plan.setPriority, "low");
});

test("executor drift passes when no baseline call was recorded", () => {
  const drift = checkExecutorDrift(crash, { classification: {} });
  assert.equal(drift.held, false);
  assert.equal(drift.reason, null);
});

test("receipt comment names the override and carries the marker", () => {
  const decided = decide(proposal(), "override", "account:amy", { override: { priority: "low" } });
  const comment = receiptComment(decided, "priority set to Low");
  assert.match(comment, /approved with an override by account:amy|approved with an override by a named approver/);
  assert.ok(comment.includes(`tidy:receipt:${decided.id}`));
  assert.ok(!comment.includes("*"));
});
