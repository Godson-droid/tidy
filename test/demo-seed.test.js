import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEMO_ISSUES, DEMO_SEED_LABEL, planDemoSeed } from "../src/core/demo-seed.js";
import { classify } from "../src/core/triage.js";
import { seedDemoIssues } from "../src/index.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../manifest.yml");
const issues = DEMO_ISSUES.map((d, i) => ({
  key: `DEMO-${i + 1}`,
  summary: d.summary,
  description: d.description,
}));

test("seed plan creates all nine samples on a fresh project", () => {
  const plan = planDemoSeed([]);
  assert.equal(plan.total, 9);
  assert.equal(plan.toCreate.length, 9);
  assert.equal(plan.skipped.length, 0);
  assert.equal(plan.label, DEMO_SEED_LABEL);
});

test("seed plan is idempotent and case insensitive", () => {
  const plan = planDemoSeed(DEMO_ISSUES.map((d) => `  ${d.summary.toUpperCase()} `));
  assert.equal(plan.toCreate.length, 0);
  assert.equal(plan.skipped.length, 9);
  const partial = planDemoSeed([DEMO_ISSUES[0].summary, "Unrelated issue"]);
  assert.equal(partial.toCreate.length, 8);
  assert.equal(partial.skipped.length, 1);
});

test("seed summaries are unique and every sample has a role", () => {
  assert.equal(new Set(DEMO_ISSUES.map((d) => d.summary)).size, DEMO_ISSUES.length);
  for (const d of DEMO_ISSUES) assert.ok(d.role && d.description.length > 80, d.summary);
});

test("the first checkout sample is a weak call a human must decide", () => {
  const call = classify(issues[0], [], { queue: issues });
  assert.equal(call.category, "other");
  assert.equal(call.rubricCall.weak, true);
  assert.equal(call.precedent, null);
});

test("after an override the similar sample cites it and follows it", () => {
  const memory = [{
    issueKey: "DEMO-1",
    summary: issues[0].summary,
    description: issues[0].description,
    category: "bug",
    priority: "high",
    component: "billing",
    decidedBy: "the judge",
    decidedAt: "2026-12-20",
    decision: "overridden",
    overridden: true,
    labels: ["bug"],
  }];
  const call = classify(issues[1], memory, { queue: issues });
  assert.equal(call.precedentKey, "DEMO-1");
  assert.equal(call.precedentApplied, true);
  assert.equal(call.category, "bug");
  assert.equal(call.priority, "high");
  assert.equal(call.contradiction.flagged, true);
});

test("the duplicate pair flags each other", () => {
  assert.equal(classify(issues[3], [], { queue: issues }).duplicate?.issueKey, "DEMO-5");
  assert.equal(classify(issues[4], [], { queue: issues }).duplicate?.issueKey, "DEMO-4");
});

test("clear samples read as their intended categories", () => {
  assert.equal(classify(issues[2], [], { queue: issues }).category, "bug");
  assert.equal(classify(issues[5], [], { queue: issues }).category, "feature");
  assert.equal(classify(issues[6], [], { queue: issues }).category, "docs");
  assert.equal(classify(issues[6], [], { queue: issues }).priority, "low");
  assert.equal(classify(issues[7], [], { queue: issues }).category, "question");
  assert.equal(classify(issues[8], [], { queue: issues }).priority, "critical");
});

test("seeding refuses a malformed project key and an unnamed presser", async () => {
  assert.match((await seedDemoIssues({}, { accountId: "x" })).error, /valid Jira project key/);
  assert.match((await seedDemoIssues({ projectKey: "APP" }, {})).error, /named signed in person/);
  assert.match((await seedDemoIssues({ projectKey: "APP" }, null)).error, /named signed in person/);
});

test("MCP tools can scan and propose but never approve or apply", () => {
  const mcp = manifest.split("rovo:mcp:")[1];
  for (const tool of ["explain-issue", "check-precedent", "dry-run-triage", "read-triage-log", "scan-queue", "propose-triage"]) {
    assert.ok(mcp.includes(`- ${tool}`), tool);
  }
  assert.ok(!/approve|apply|decide/.test(mcp.replace(/#.*$/gm, "").replace(/name:.*/, "")), "no deciding tool over MCP");
});
