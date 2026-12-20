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
});
