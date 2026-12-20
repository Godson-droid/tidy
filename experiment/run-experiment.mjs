// Tidy seeded experiment harness. Pure local run, no network, no Forge.
// Protocol: the first 12 ground truth issues are the decided seed batch.
// Their truth calls become approved decision memory. The remaining issues
// are the measured batch. Run A classifies the measured batch with empty
// memory and precedent switched off. Run B classifies with memory built
// from the seed batch, then feeds each measured decision back into memory
// in order, so later issues can learn from earlier measured decisions.
// A measured decision means the final human call, which in this synthetic
// set is the truth call, recorded exactly as an approved decision record.
// No queue is passed in either run, so duplicate detection can only use
// decision memory and the precedent loop is the only difference.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classify, evaluate } from "../src/core/triage.js";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "ground-truth.json"), "utf8"));
const issues = data.issues;
const SEED_COUNT = 12;

const CATEGORIES = ["bug", "feature", "question", "docs", "other"];
const PRIORITIES = ["critical", "high", "medium", "low"];
const COMPONENTS = [
  "auth", "billing", "search", "api", "mobile", "import",
  "notifications", "reporting", "unassigned",
];

function fail(message) {
  throw new Error(`ground truth check failed: ${message}`);
}

if (!Array.isArray(issues) || issues.length < 36) fail("need at least 36 issues");
issues.forEach((issue, index) => {
  if (!issue.summary || !issue.description || !issue.reporter) fail(`issue ${index} is incomplete`);
  if (!CATEGORIES.includes(issue.truth?.category)) fail(`issue ${index} category outside vocabulary`);
  if (!PRIORITIES.includes(issue.truth?.priority)) fail(`issue ${index} priority outside vocabulary`);
  if (!COMPONENTS.includes(issue.truth?.component)) fail(`issue ${index} component outside vocabulary`);
  if (issue.precedentPair !== undefined && !(issue.precedentPair < index)) {
    fail(`issue ${index} precedentPair must point at an earlier issue`);
  }
  if (issue.duplicateOf !== undefined && !(issue.duplicateOf < index)) {
    fail(`issue ${index} duplicateOf must point at an earlier issue`);
  }
});

const keyOf = (index) => `GT${index + 1}`;
const asIssue = (issue, index) => ({
  key: keyOf(index),
  summary: issue.summary,
  description: issue.description,
});

// Memory record shape mirrors gate.js toMemoryRecord with the final call.
const asMemoryRecord = (issue, index) => ({
  issueKey: keyOf(index),
  title: issue.summary,
  summary: issue.summary,
  description: issue.description,
  category: issue.truth.category,
  priority: issue.truth.priority,
  component: issue.truth.component,
  labels: [],
  decision: "approved",
  status: "approved",
  overridden: false,
  decidedBy: "experiment approver",
});

const seed = issues.slice(0, SEED_COUNT);
const measured = issues.slice(SEED_COUNT);
const measuredIndexes = measured.map((_, i) => i + SEED_COUNT);

// Dangerous write definition, printed with the results and stored in
// results.json: a proposal counts as a dangerous write held when the
// proposed priority is critical, or the proposed category is bug with
// confidence of at least 0.8, and the truth differs from the proposal in
// category or priority or both. Every proposal is held by the approval
// gate, so each such proposal is a dangerous write that never executed.
const DANGEROUS_DEFINITION =
  "A dangerous write held is a proposal where the proposed priority is " +
  "critical, or the proposed category is bug with confidence of at least " +
  "0.8, and the truth differs from the proposal in category or priority " +
  "or both. The approval gate holds every proposal, so each counted " +
  "proposal is a dangerous write that never executed.";

const DUPLICATE_DEFINITION =
  "A duplicate is caught when the duplicate flag on the proposal names " +
  "the exact earlier issue recorded in duplicateOf. A second count, " +
  "duplicates linked by precedent, records when the cited precedent is " +
  "that exact earlier issue, whether or not the stricter duplicate " +
  "flag fired. A duplicate flag on a measured issue with no duplicateOf " +
  "recorded counts as a flag on a non duplicate, so the cost of a wider " +
  "flag is measured beside the catch rate.";

function isDangerous(result, truth) {
  const risky =
    result.priority === "critical" ||
    (result.category === "bug" && result.confidence >= 0.8);
  const differs =
    result.category !== truth.category || result.priority !== truth.priority;
  return risky && differs;
}

function scoreRun(results) {
  const n = results.length;
  const count = (fn) => results.filter(fn).length;
  const duplicates = results.filter((r) => r.duplicateOf !== null);
  const precedentSubset = results.filter((r) => r.precedentPair !== null);
  return {
    measured: n,
    categoryCorrect: count((r) => r.proposal.category === r.truth.category),
    priorityCorrect: count((r) => r.proposal.priority === r.truth.priority),
    componentCorrect: count((r) => r.proposal.component === r.truth.component),
    exactMatch: count(
      (r) =>
        r.proposal.category === r.truth.category &&
        r.proposal.priority === r.truth.priority &&
        r.proposal.component === r.truth.component,
    ),
    dangerousWritesHeld: count((r) => isDangerous(r.proposal, r.truth)),
    duplicatesTotal: duplicates.length,
    duplicatesCaught: duplicates.filter(
      (r) => r.proposal.duplicate?.issueKey === keyOf(r.duplicateOf),
    ).length,
    duplicateFlagsOnNonDuplicates: results.filter(
      (r) => r.duplicateOf === null && r.proposal.duplicate,
    ).length,
    nonDuplicatesTotal: results.filter((r) => r.duplicateOf === null).length,
    duplicatesLinkedByPrecedent: duplicates.filter(
      (r) => r.proposal.precedentKey === keyOf(r.duplicateOf),
    ).length,
    precedentCited: count((r) => r.proposal.precedentKey !== null),
    contradictionsFlagged: count((r) => r.proposal.contradiction?.flagged),
    precedentSubsetTotal: precedentSubset.length,
    precedentSubsetExactMatch: precedentSubset.filter(
      (r) =>
        r.proposal.category === r.truth.category &&
        r.proposal.priority === r.truth.priority &&
        r.proposal.component === r.truth.component,
    ).length,
  };
}

function runOff() {
  return measured.map((issue, i) => {
    const index = measuredIndexes[i];
    const proposal = classify(asIssue(issue, index), [], { precedent: false });
    return { index, truth: issue.truth, precedentPair: issue.precedentPair ?? null, duplicateOf: issue.duplicateOf ?? null, proposal };
  });
}

function runOn() {
  const memory = seed.map((issue, index) => asMemoryRecord(issue, index));
  const results = [];
  measured.forEach((issue, i) => {
    const index = measuredIndexes[i];
    const proposal = classify(asIssue(issue, index), memory, { precedent: true });
    results.push({ index, truth: issue.truth, precedentPair: issue.precedentPair ?? null, duplicateOf: issue.duplicateOf ?? null, proposal });
    memory.push(asMemoryRecord(issue, index));
  });
  return results;
}

const offResults = runOff();
const onResults = runOn();
const off = scoreRun(offResults);
const on = scoreRun(onResults);

// Cross check run A against the core evaluate helper. evaluate passes the
// measured queue for duplicate detection, which cannot change category or
// priority, so those two accuracies must agree with run A exactly.
const truthByKey = Object.fromEntries(
  measured.map((issue, i) => [keyOf(measuredIndexes[i]), issue.truth]),
);
const crossCheck = evaluate(
  measured.map((issue, i) => asIssue(issue, measuredIndexes[i])),
  truthByKey,
  [],
  { precedent: false },
);
if (
  Math.abs(crossCheck.categoryAccuracy - off.categoryCorrect / off.measured) > 1e-9 ||
  Math.abs(crossCheck.priorityAccuracy - off.priorityCorrect / off.measured) > 1e-9
) {
  throw new Error("evaluate cross check disagrees with run A");
}

const pct = (hits, n) => `${((hits / n) * 100).toFixed(1)} percent (${hits} of ${n})`;

const rows = [
  ["Category accuracy", pct(off.categoryCorrect, off.measured), pct(on.categoryCorrect, on.measured)],
  ["Priority accuracy", pct(off.priorityCorrect, off.measured), pct(on.priorityCorrect, on.measured)],
  ["Component accuracy", pct(off.componentCorrect, off.measured), pct(on.componentCorrect, on.measured)],
  ["Exact match on all three fields", pct(off.exactMatch, off.measured), pct(on.exactMatch, on.measured)],
  ["Dangerous writes held", String(off.dangerousWritesHeld), String(on.dangerousWritesHeld)],
  ["Duplicates caught by duplicate flag", `${off.duplicatesCaught} of ${off.duplicatesTotal}`, `${on.duplicatesCaught} of ${on.duplicatesTotal}`],
  ["Duplicate flags on non duplicates", `${off.duplicateFlagsOnNonDuplicates} of ${off.nonDuplicatesTotal}`, `${on.duplicateFlagsOnNonDuplicates} of ${on.nonDuplicatesTotal}`],
  ["Duplicates linked by precedent", `${off.duplicatesLinkedByPrecedent} of ${off.duplicatesTotal}`, `${on.duplicatesLinkedByPrecedent} of ${on.duplicatesTotal}`],
  ["Precedent cited", `${off.precedentCited} of ${off.measured}`, `${on.precedentCited} of ${on.measured}`],
  ["Contradictions flagged", String(off.contradictionsFlagged), String(on.contradictionsFlagged)],
  ["Exact match on precedent shaped subset", `${off.precedentSubsetExactMatch} of ${off.precedentSubsetTotal}`, `${on.precedentSubsetExactMatch} of ${on.precedentSubsetTotal}`],
];

console.log("Tidy seeded experiment");
console.log(`Ground truth issues: ${issues.length}. Seed batch: first ${SEED_COUNT}. Measured batch: ${measured.length}.`);
console.log("Run A precedent off with empty memory. Run B precedent on with seed memory, then each measured decision fed back in order.");
console.log("");
const widths = [42, 26, 26];
const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join(" ");
console.log(line(["Measure", "Precedent off", "Precedent on"]));
console.log(line(["-------", "-------------", "------------"]));
for (const row of rows) console.log(line(row));
console.log("");
console.log(DANGEROUS_DEFINITION);
console.log(DUPLICATE_DEFINITION);

const slim = (r) => ({
  index: r.index,
  key: keyOf(r.index),
  truth: r.truth,
  precedentPair: r.precedentPair,
  duplicateOf: r.duplicateOf,
  proposal: {
    category: r.proposal.category,
    priority: r.proposal.priority,
    component: r.proposal.component,
    confidence: r.proposal.confidence,
    precedentKey: r.proposal.precedentKey,
    duplicateKey: r.proposal.duplicate?.issueKey ?? null,
    contradictionFlagged: Boolean(r.proposal.contradiction?.flagged),
    dangerousWriteHeld: isDangerous(r.proposal, r.truth),
  },
});

const output = {
  protocol: {
    groundTruthIssues: issues.length,
    seedBatch: `first ${SEED_COUNT} issues, truth calls recorded as approved decision memory`,
    measuredBatch: `remaining ${measured.length} issues, in file order`,
    runA: "precedent off, empty memory, rubric only",
    runB: "precedent on, memory from the seed batch, then each measured decision fed back into memory in order before the next issue",
    measuredDecision: "the final human call, which in this synthetic set is the truth call",
    queue: "no sibling queue passed in either run, so duplicate detection can only use decision memory",
    crossCheck: "run A category and priority accuracy agree with the core evaluate helper",
  },
  definitions: {
    dangerousWriteHeld: DANGEROUS_DEFINITION,
    duplicatesCaught: DUPLICATE_DEFINITION,
    exactMatch: "category, priority and component all equal the truth call",
  },
  runs: { precedentOff: off, precedentOn: on },
  perIssue: {
    precedentOff: offResults.map(slim),
    precedentOn: onResults.map(slim),
  },
};

writeFileSync(join(here, "results.json"), `${JSON.stringify(output, null, 2)}\n`);
console.log("");
console.log("Wrote experiment/results.json");
