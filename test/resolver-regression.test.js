import test from "node:test";
import assert from "node:assert/strict";
import { jqlForProject } from "../src/index.js";

test("JQL passed to Forge route is raw, never pre-encoded", () => {
  const jql = jqlForProject("KAN");
  assert.equal(jql, "project = KAN AND statusCategory != Done ORDER BY created DESC");
  assert.ok(!jql.includes("%20"));
  assert.ok(!jql.includes("%3D"));
});
