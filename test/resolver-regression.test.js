import test from "node:test";
import assert from "node:assert/strict";
import { jqlForProject } from "../src/index.js";

test("JQL passed to Forge route is raw, never pre-encoded", () => {
  const jql = jqlForProject("KAN");
  assert.equal(jql, "project = KAN AND statusCategory != Done ORDER BY created DESC");
  assert.ok(!jql.includes("%20"));
  assert.ok(!jql.includes("%3D"));
});

test("requester is the signed in invoker, so self approval is refused", async () => {
  const { requesterForContext } = await import("../src/index.js");
  assert.equal(requesterForContext({ accountId: "account:amy" }), "account:amy");
  assert.equal(requesterForContext(null), "rovo");
  assert.equal(requesterForContext({}), "rovo");
});

test("field writes are separate so one 400 field cannot block the rest", async () => {
  const { fieldWritesForPlan } = await import("../src/index.js");
  const writes = fieldWritesForPlan({
    addLabels: ["bug"], mergedLabels: ["bug"],
    setPriority: "high", setPriorityName: "High",
    setComponent: "auth", mergedComponents: ["auth"],
  });
  assert.deepEqual(writes.map((w) => w.field), ["labels", "priority", "components"]);
  // Atlassian gateway wants priority name as string, not { name } object.
  assert.equal(writes.find((w) => w.field === "priority").value, "High");
});

test("waiting proposals load server side with the stored requester intact", async () => {
  const { waitingProposals, proposalView } = await import("../src/index.js");
  const { makeProposal, refreshPendingProposal, decide } = await import("../src/core/gate.js");
  const classification = {
    issueKey: "KAN-9", issueSummary: "Export button misaligned",
    summary: "Bug, medium, reporting", category: "bug", priority: "medium",
    component: "reporting", suggestedLabels: ["bug"], confidence: 0.92,
    reasons: ["precedent"], risk: "medium",
  };
  const stored = makeProposal(classification, "account:requester", {
    id: "proposal:KAN-9:1", at: "2026-12-20T10:00:00.000Z",
  });
  const decided = { ...stored, id: "proposal:KAN-8:1", issueKey: "KAN-8", status: "approved" };
  const waiting = waitingProposals({ [stored.id]: stored, [decided.id]: decided });
  assert.equal(waiting.length, 1);
  assert.equal(waiting[0].proposalId, "proposal:KAN-9:1");
  assert.equal(waiting[0].requestedBy, "account:requester");
  assert.equal(waiting[0].summary, "Export button misaligned");
  assert.equal(waiting[0].category, "bug");
  // Another approver can decide the loaded proposal; the requester cannot.
  assert.throws(
    () => decide(stored, "approved", "account:requester"),
    /Self approval is blocked/,
  );
  assert.equal(decide(stored, "approved", "account:approver").status, "approved");
  // A refresh by a viewer never re-requests the proposal in their name.
  const refreshed = refreshPendingProposal(stored, { ...classification, confidence: 0.8 });
  assert.equal(refreshed.requestedBy, "account:requester");
  assert.equal(proposalView(refreshed).requestedBy, "account:requester");
});

test("opening Tidy loads waiting proposals without scanning as the viewer", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(new URL("../static/main/src/app.js", import.meta.url), "utf8");
  const index = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(app.includes("callResolver('getBootstrap'"));
  assert.ok(index.includes("getBootstrap"));
  assert.ok(!index.includes('proposal.requestedBy === "rovo" && context?.accountId'));
});
