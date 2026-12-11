import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/core/triage.js";
import {
  makeProposal,
  decide,
  writePlan,
  toMemoryRecord,
  makeDecisionLogEntry,
  appendDecisionLog,
  agreementStats,
} from "../src/core/gate.js";

const crash = {
  key: "APP-1",
  summary: "App crash on login, cannot login",
  description: "Since the last release every user hits a crash and cannot login. Error 500 in the auth flow, blocked for the whole team.",
};
const frozen = { frozen: true, frozenBy: "account:admin", frozenAt: "2026-12-11T08:00:00Z", reason: "Release week" };
const proposal = (requestedBy = "rovo") => makeProposal(classify(crash), requestedBy);

test("a proposal is pending, inert and carries the proposed call", () => {
  const p = proposal();
  assert.equal(p.status, "pending");
  assert.equal(p.proposedCall.category, "bug");
  assert.equal(p.finalCall, null);
  assert.equal(writePlan(p), null);
});

test("a proposal needs a requester", () => {
  assert.throws(() => makeProposal(classify(crash), ""), /requester/);
});

test("a proposal id can be made unique per request", () => {
  const p = makeProposal(classify(crash), "rovo", { id: "proposal:APP-1:123" });
  assert.equal(p.id, "proposal:APP-1:123");
});

test("self approval is blocked for a human requester", () => {
  assert.throws(() => decide(proposal("account:amy"), "approved", "account:amy"), /Self approval is blocked/);
});

test("the agent cannot approve its own proposal", () => {
  assert.throws(() => decide(proposal("rovo"), "approved", "rovo"), /cannot approve/);
});

test("a rovo proposal needs a human account different from the requester", () => {
  const decided = decide(proposal("rovo"), "approved", "account:amy");
  assert.equal(decided.status, "approved");
  assert.equal(decided.decidedBy, "account:amy");
});

test("a blank approver is refused", () => {
  assert.throws(() => decide(proposal(), "approved", "  "), /named approver/);
  assert.throws(() => decide(proposal(), "approved", null), /named approver/);
});

test("decisions are final in both directions", () => {
  const approved = decide(proposal(), "approved", "account:amy");
  assert.throws(() => decide(approved, "rejected", "account:ben"), /final/);
  const rejected = decide(proposal(), "rejected", "account:amy");
  assert.throws(() => decide(rejected, "approved", "account:ben"), /final/);
});

test("an unknown decision is refused", () => {
  assert.throws(() => decide(proposal(), "maybe", "account:amy"), /Unknown decision/);
});

test("rejection yields no write plan and records the decider", () => {
  const rejected = decide(proposal(), "rejected", "account:amy", "2026-12-11T09:00:00Z");
  assert.equal(writePlan(rejected), null);
  assert.equal(rejected.decision, "rejected");
  assert.equal(rejected.decidedAt, "2026-12-11T09:00:00Z");
});

test("plain approval is not recorded as an override", () => {
  const approved = decide(proposal(), "approved", "account:amy");
  assert.equal(approved.decision, "approved");
  assert.equal(approved.overridden, false);
  assert.deepEqual(approved.overrideFields, []);
  assert.deepEqual(approved.finalCall, approved.proposedCall);
});

const overrideCases = [
  [{ priority: "low" }, "priority", "low"],
  [{ category: "docs" }, "category", "docs"],
  [{ component: "billing" }, "component", "billing"],
  [{ labels: ["bug", "help-wanted"] }, "labels", ["bug", "help-wanted"]],
];
for (const [override, field, value] of overrideCases) {
  test(`an approver can override ${field} at decision time`, () => {
    const decided = decide(proposal(), "override", "account:amy", { override });
    assert.equal(decided.status, "approved");
    assert.equal(decided.decision, "override");
    assert.equal(decided.overridden, true);
    assert.ok(decided.overrideFields.includes(field));
    assert.deepEqual(decided.finalCall[field], value);
  });
}

test("approval carrying override fields counts as an override", () => {
  const decided = decide(proposal(), "approved", "account:amy", { override: { priority: "medium" } });
  assert.equal(decided.decision, "override");
  assert.equal(decided.finalCall.priority, "medium");
});

test("an override that changes nothing is refused", () => {
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: { priority: "high" } }),
    /changes nothing/,
  );
});

test("an override with no fields is refused", () => {
  assert.throws(() => decide(proposal(), "override", "account:amy", { override: {} }), /at least one/);
  assert.throws(() => decide(proposal(), "override", "account:amy"), /changed field/);
});

test("an override outside the label vocabulary is refused", () => {
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: { labels: ["urgent"] } }),
    /outside the vocabulary/,
  );
});

test("an override with an unknown category or priority is refused", () => {
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: { category: "chore" } }),
    /Unknown category/,
  );
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { override: { priority: "urgent" } }),
    /Unknown priority/,
  );
});

test("a rejection cannot carry override fields", () => {
  assert.throws(
    () => decide(proposal(), "rejected", "account:amy", { override: { priority: "low" } }),
    /cannot carry override/,
  );
});

test("the freeze switch blocks approval with a named error", () => {
  assert.throws(
    () => decide(proposal(), "approved", "account:amy", { settings: frozen }),
    (error) => error.name === "TidyFrozenError" && error.code === "TIDY_FROZEN",
  );
});

test("the freeze switch blocks override approval", () => {
  assert.throws(
    () => decide(proposal(), "override", "account:amy", { settings: frozen, override: { priority: "low" } }),
    /frozen/,
  );
});

test("the freeze switch still allows rejection, which writes nothing", () => {
  const rejected = decide(proposal(), "rejected", "account:amy", { settings: frozen });
  assert.equal(rejected.status, "rejected");
});

test("proposals can still be created while frozen", () => {
  assert.equal(proposal().status, "pending");
});

test("an unfrozen settings object allows approval", () => {
  const approved = decide(proposal(), "approved", "account:amy", { settings: { frozen: false } });
  assert.equal(approved.status, "approved");
});

test("memory stores the final call beside the proposed call", () => {
  const decided = decide(proposal(), "override", "account:amy", {
    at: "2026-12-11T09:00:00Z",
    override: { priority: "low", category: "docs" },
  });
  const record = toMemoryRecord(decided);
  assert.equal(record.priority, "low");
  assert.equal(record.category, "docs");
  assert.equal(record.proposedCall.priority, "high");
  assert.equal(record.proposedCall.category, "bug");
  assert.equal(record.decision, "override");
  assert.equal(record.overridden, true);
  assert.equal(record.title, crash.summary);
});

test("a decision log entry carries the receipt fields", () => {
  const decided = decide(proposal(), "override", "account:amy", {
    at: "2026-12-11T09:00:00Z",
    override: { priority: "low" },
  });
  const entry = makeDecisionLogEntry(decided, { deltaSummary: "priority set to Low", applyStatus: "applied" });
  assert.equal(entry.proposalId, decided.id);
  assert.equal(entry.issueKey, "APP-1");
  assert.equal(entry.decision, "override");
  assert.equal(entry.decidedBy, "account:amy");
  assert.equal(entry.decidedAt, "2026-12-11T09:00:00Z");
  assert.deepEqual(entry.overrideFields, ["priority"]);
  assert.equal(entry.appliedDeltaSummary, "priority set to Low");
});

test("the decision log only appends and never mutates the old log", () => {
  const first = makeDecisionLogEntry(decide(proposal(), "approved", "account:amy"));
  const log = appendDecisionLog([], first);
  const second = makeDecisionLogEntry(decide(proposal(), "rejected", "account:ben"));
  const grown = appendDecisionLog(log, second);
  assert.equal(log.length, 1);
  assert.equal(grown.length, 2);
  assert.equal(grown[0], first);
});

test("agreement stats count approvals, overrides and rejections", () => {
  const records = [
    { decision: "approved" },
    { decision: "approved" },
    { decision: "override", overridden: true },
    { decision: "rejected" },
  ];
  const stats = agreementStats(records);
  assert.equal(stats.total, 4);
  assert.equal(stats.approved, 2);
  assert.equal(stats.overridden, 1);
  assert.equal(stats.rejected, 1);
  assert.equal(stats.agreementRate, 0.667);
  assert.equal(stats.overrideRate, 0.333);
  assert.equal(stats.rejectionRate, 0.25);
});

test("agreement rates are null before anything is decided", () => {
  const stats = agreementStats([]);
  assert.equal(stats.total, 0);
  assert.equal(stats.agreementRate, null);
  assert.equal(stats.overrideRate, null);
});

test("agreement stats ignore pending records", () => {
  const stats = agreementStats([{ decision: "pending" }, { status: "pending" }]);
  assert.equal(stats.total, 0);
});

test("full agreement reads as a rate of one", () => {
  const stats = agreementStats([{ decision: "approved" }, { decision: "approved" }]);
  assert.equal(stats.agreementRate, 1);
  assert.equal(stats.overrideRate, 0);
});
