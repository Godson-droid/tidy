import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEMO_ISSUES,
  DEMO_SEED_LABEL,
  planDemoSeed,
  demoLoopGuide,
} from "../src/core/demo-seed.js";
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
  assert.equal(call.prioritySignal, "high");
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
  assert.equal(classify(issues[8], [], { queue: issues }).prioritySignal, "critical");
  assert.equal(classify(issues[8], [], { queue: issues }).priority, "medium");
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

test("loop guide keys the four steps to the real seeded issues", () => {
  const keys = DEMO_ISSUES.map((_, i) => `APP-${i + 1}`);
  const loop = demoLoopGuide(keys);
  assert.equal(loop.firstKey, "APP-1");
  assert.equal(loop.followUpKey, "APP-2");
  assert.deepEqual(loop.duplicateKeys, ["APP-4", "APP-5"]);
  assert.deepEqual(
    loop.steps.map((step) => step.id),
    ["seeded", "decide", "rescan", "cite"],
  );
  assert.match(loop.steps[1].title, /second person overrides APP-1/);
  assert.match(loop.steps[3].title, /APP-2 cites that decision/);
});

test("loop guide never points at an issue that failed to create", () => {
  const loop = demoLoopGuide([null, null]);
  assert.equal(loop.firstKey, null);
  assert.equal(loop.followUpKey, null);
  assert.deepEqual(loop.duplicateKeys, []);
  assert.ok(!/null|undefined/.test(JSON.stringify(loop.steps)));
});

test("one press seeds, scans and stores proposals in a single call", () => {
  const index = read("../src/index.js");
  const seed = index.split("export async function seedDemoIssues")[1]
    .split("const resolver")[0];
  // The scan half runs inside the seed call, from known keys, and the
  // result carries everything the inbox needs to render at once.
  assert.match(seed, /scan\(demoIssues, memory\)/);
  assert.match(seed, /storeScanProposals\(result, demoIssues, context, proposals\)/);
  assert.match(seed, /proposals: stored\.enriched/);
  assert.match(seed, /pendingProposals: waitingProposals\(proposals\)/);
  assert.match(seed, /demoLoopGuide\(/);
  assert.match(seed, /proposalWritesToJira: false/);
  assert.match(seed, /citationLive/);
  // No decision, precedent or memory is written by seeding.
  assert.ok(!/toMemoryRecord|recordOutcome|makeDecisionLogEntry/.test(seed));
  // The queue scan and the demo share one proposal storing path.
  assert.equal(index.match(/await storeScanProposals\(result,/g).length, 2);
});

test("interface runs the demo in one press and shows the loop", () => {
  const ui = read("../static/main/src/app.js");
  const bundle = read("../static/main/build/app.js");
  const styles = read("../static/main/src/styles.css");
  for (const text of ["Run judge demo", "Judge demo loop", "loop-rescan"]) {
    assert.ok(ui.includes(text), `source carries ${text}`);
    assert.ok(bundle.includes(text), `bundle carries ${text}`);
  }
  assert.match(styles, /\.loop-strip\{/);
  const seed = ui.split("async function seedDemo()")[1].split("async function decide")[0];
  assert.match(seed, /applyQueue\(result\)/);
  // The old two step flow rescanned after seeding. One press must not.
  assert.ok(!/await scan\(\)/.test(seed), "no second scan round trip");
  assert.match(seed, /state\.demoLoop/);
});
