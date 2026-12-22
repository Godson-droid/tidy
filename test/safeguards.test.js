import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  precedentDisposition,
  rubricIsWeak,
  titleFeatureVerb,
  titleQuestionForm,
  PRECEDENT_STRONG_MATCH,
} from "../src/core/triage.js";
import { makeProposal, decide, toMemoryRecord } from "../src/core/gate.js";
import {
  mapPriority,
  unmapPriority,
  prioritySchemeFor,
  planDelta,
  planApply,
} from "../src/core/apply.js";

// Safeguards added after a real backlog holdout showed an unconditional
// precedent override erasing correct rubric calls, feature titles the
// rubric could not read, and legacy Jira priorities reading as null.

const precedentWords =
  "alpha bravo charlie delta echo foxtrot golf hotel india juliet";
const docsPrecedent = [{
  issueKey: "APP-0",
  title: precedentWords,
  summary: precedentWords,
  description: "",
  category: "docs",
  priority: "low",
  component: "reporting",
  labels: ["documentation", "help-wanted"],
  decision: "approved",
  decidedBy: "account:lead",
  decidedAt: "2026-12-01T09:00:00Z",
}];

test("a moderate precedent match is cited but does not override a clear rubric call", () => {
  const result = classify(
    {
      key: "APP-1",
      summary: "Crash error broken alpha bravo charlie delta echo",
      description: "Exception and regression on every save for the whole team today.",
    },
    docsPrecedent,
  );
  assert.equal(result.rubricCall.category, "bug");
  assert.equal(result.rubricCall.weak, false);
  assert.ok(result.precedent.matchScore >= 0.45);
  assert.ok(result.precedent.matchScore < PRECEDENT_STRONG_MATCH);
  assert.equal(result.precedentApplied, false);
  assert.equal(result.category, "bug");
  assert.equal(result.priority, "medium");
  assert.equal(result.prioritySignal, "high");
  assert.equal(result.contradiction.flagged, true);
  assert.ok(result.contradiction.fields.includes("category"));
  assert.match(result.contradiction.message, /rubric call is proposed/);
  assert.ok(result.confidence <= 0.62);
  assert.equal(result.risk, "high");
  // Routing still carries from the cited precedent, and its category
  // label does not leak into the rubric call that stood.
  assert.equal(result.component, "reporting");
  assert.ok(result.suggestedLabels.includes("bug"));
  assert.ok(result.suggestedLabels.includes("help-wanted"));
  assert.ok(!result.suggestedLabels.includes("documentation"));
  assert.ok(!result.summary.includes("same call is proposed"));
  assert.ok(result.reasons.some((r) => r.includes("cited for the approver")));
});

test("a strong precedent match overrides even a clear rubric call", () => {
  const result = classify(
    {
      key: "APP-1",
      summary: "Crash error broken alpha bravo charlie delta echo foxtrot golf hotel",
      description: "Exception and regression on every save for the whole team today.",
    },
    docsPrecedent,
  );
  assert.ok(result.precedent.matchScore >= PRECEDENT_STRONG_MATCH);
  assert.equal(result.precedentApplied, true);
  assert.equal(result.precedentDisposition.strongMatch, true);
  assert.equal(result.category, "docs");
  assert.equal(result.priority, "low");
  assert.equal(result.contradiction.flagged, true);
  assert.match(result.contradiction.message, /recorded call is proposed/);
});

test("a moderate precedent match overrides a rubric call with no category", () => {
  const result = classify(
    { key: "APP-1", summary: "Alpha bravo charlie delta echo", description: "" },
    docsPrecedent,
  );
  assert.equal(result.rubricCall.category, "other");
  assert.equal(result.precedentApplied, true);
  assert.equal(result.category, "docs");
  assert.equal(result.priority, "low");
});

test("a moderate precedent match overrides a single keyword rubric call", () => {
  const result = classify(
    { key: "APP-1", summary: "Error alpha bravo charlie delta echo", description: "" },
    docsPrecedent,
  );
  assert.equal(result.rubricCall.category, "bug");
  assert.equal(result.rubricCall.signalHits, 1);
  assert.equal(result.rubricCall.weak, true);
  assert.equal(result.precedentApplied, true);
  assert.equal(result.category, "docs");
});

test("a moderate precedent that agrees on category does not carry its priority over explicit priority words", () => {
  const memory = [{ ...docsPrecedent[0], category: "bug", labels: ["bug"] }];
  const result = classify(
    {
      key: "APP-1",
      summary: "Crash error broken alpha bravo charlie delta echo",
      description: "Exception and regression on every save for the whole team today.",
    },
    memory,
  );
  assert.equal(result.rubricCall.priority, "high");
  assert.ok(result.precedent.matchScore < PRECEDENT_STRONG_MATCH);
  assert.equal(result.precedentApplied, true);
  assert.equal(result.precedentPriorityApplied, false);
  assert.equal(result.category, "bug");
  assert.equal(result.priority, "medium");
  assert.equal(result.prioritySignal, "high");
  assert.match(result.contradiction.message, /rubric priority is kept/);
  assert.ok(result.reasons.some((r) => r.includes("rubric priority is kept")));
});

test("a moderate precedent fills a default rubric priority", () => {
  const result = classify(
    { key: "APP-1", summary: "Alpha bravo charlie delta echo", description: "" },
    docsPrecedent,
  );
  assert.equal(result.rubricCall.priority, "medium");
  assert.equal(result.precedentPriorityApplied, true);
  assert.equal(result.priority, "low");
});

test("a moderate precedent overrides a weak category but not explicit priority words", () => {
  const result = classify(
    {
      key: "APP-1",
      summary: "Crash alpha bravo charlie delta echo",
      description: "kilo lima mike november oscar papa quebec romeo sierra tango uniform",
    },
    docsPrecedent,
  );
  assert.equal(result.rubricCall.weak, true);
  assert.equal(result.rubricCall.priority, "high");
  assert.ok(result.precedent.matchScore >= 0.45);
  assert.ok(result.precedent.matchScore < PRECEDENT_STRONG_MATCH);
  assert.equal(result.precedentApplied, true);
  assert.equal(result.precedentPriorityApplied, false);
  assert.equal(result.category, "docs");
  assert.equal(result.priority, "medium");
  assert.equal(result.prioritySignal, "high");
});

test("precedent priority disposition is exact at the strong match bar", () => {
  const explicit = {
    category: "bug", priority: "high", signalHits: 3, signalMargin: 2,
    priorityWords: ["crash"],
  };
  const below = precedentDisposition(explicit, { category: "bug", matchScore: 0.699 });
  assert.equal(below.categoryApplied, true);
  assert.equal(below.priorityApplied, false);
  const at = precedentDisposition(explicit, { category: "bug", matchScore: 0.7 });
  assert.equal(at.priorityApplied, true);
  const defaulted = { ...explicit, priority: "medium", priorityWords: [] };
  assert.equal(
    precedentDisposition(defaulted, { category: "bug", matchScore: 0.5 }).priorityApplied,
    true,
  );
});

test("rubric weakness is other, one signal, or a tie", () => {
  assert.equal(rubricIsWeak({ category: "other", signalHits: 0, signalMargin: 0 }), true);
  assert.equal(rubricIsWeak({ category: "bug", signalHits: 1, signalMargin: 1 }), true);
  assert.equal(rubricIsWeak({ category: "bug", signalHits: 2, signalMargin: 0 }), true);
  assert.equal(rubricIsWeak({ category: "bug", signalHits: 2, signalMargin: 1 }), false);
  assert.equal(rubricIsWeak({ category: "feature", signalHits: 3, signalMargin: 2 }), false);
});

test("the strong match bar is exact at seven tenths", () => {
  const rubric = { category: "bug", priority: "high", signalHits: 3, signalMargin: 2 };
  const at = precedentDisposition(rubric, { category: "docs", matchScore: 0.7 });
  const below = precedentDisposition(rubric, { category: "docs", matchScore: 0.699 });
  assert.equal(at.applied, true);
  assert.equal(at.strongMatch, true);
  assert.equal(below.applied, false);
  assert.equal(precedentDisposition(rubric, null).cited, false);
});

test("override learning still works when the first call was weak", () => {
  const first = {
    key: "KAN-4",
    summary: "Customers keep getting signed out every few minutes",
    description:
      "Our whole office is signed out again and again while working on invoices. " +
      "It started after the weekend update. People lose their place and have to " +
      "sign in through the auth page over and over. This is stopping the morning run.",
  };
  const second = {
    key: "KAN-5",
    summary: "Signed out every few minutes again on the web app",
    description:
      "Our customers keep getting signed out every few minutes again this morning. " +
      "The auth page asks for sign in over and over and work in progress is lost.",
  };
  const firstCall = classify(first, []);
  assert.equal(firstCall.category, "other");
  assert.equal(firstCall.rubricCall.weak, true);
  const decided = decide(makeProposal(firstCall, "rovo"), "override", "account:lead", {
    override: { category: "bug", priority: "high" },
  });
  const learned = classify(second, [toMemoryRecord(decided)]);
  assert.equal(learned.precedent.issueKey, "KAN-4");
  assert.equal(learned.precedentApplied, true);
  assert.equal(learned.category, "bug");
  assert.equal(learned.prioritySignal, "high");
  assert.equal(learned.priority, "high");
});

const featureTitles = [
  "Add saved filters to the reports page",
  "Allow teams to export a whole workspace",
  "Enable two factor codes for admins",
  "Implement bulk import from spreadsheet files",
  "Introduce a dark theme for the mobile app",
  "Provide an audit log download",
  "Expose invoice totals through the api",
  "Support recurring invoices for retainer clients",
  "Extend search to archived records",
  "Improve the onboarding checklist",
  "Optimize the nightly aggregation job",
  "Upgrade the bundled database driver",
  "Deprecate the old export format",
  "Migrate settings storage to the new schema",
  "Refactor the billing calculation module",
  "Clean up stale session records",
  "[mobile] Add offline reading",
  "[KIP-123] Allow custom retention windows",
];
for (const summary of featureTitles) {
  test(`title imperative reads as feature: ${summary}`, () => {
    const result = classify({ key: "APP-1", summary, description: "" });
    assert.equal(result.category, "feature", summary);
    assert.equal(result.rubricCall.weak, false, summary);
    assert.ok(result.suggestedLabels.includes("enhancement"));
  });
}

test("a fix title stays a bug and adding documentation stays docs", () => {
  const fix = classify({
    key: "APP-1",
    summary: "Fix the crash on login",
    description: "Users cannot login and see error 500 every time.",
  });
  assert.equal(fix.category, "bug");
  assert.equal(titleFeatureVerb({ summary: "Fix the crash on login" }), null);
  const docs = classify({
    key: "APP-2",
    summary: "Add documentation for the export api",
    description: "The guide never mentions the new endpoint.",
  });
  assert.equal(docs.category, "docs");
});

test("capability verbs buried in a description do not make a feature", () => {
  const result = classify({
    key: "APP-1",
    summary: "Weekly sync notes",
    description: "We talked about whether to add, allow or enable anything new this quarter.",
  });
  assert.equal(result.category, "other");
});

test("a title imperative does not outvote a clear failure report", () => {
  const result = classify({
    key: "APP-1",
    summary: "Add handling for the save crash",
    description: "Error exception broken regression, the save fails for every user today.",
  });
  assert.equal(result.category, "bug");
});

const questionTitles = [
  "What is the default retention window",
  "Can we merge two client records into one",
  "[billing] Why are invoices duplicated?",
  "Should the export include archived records?",
];
for (const summary of questionTitles) {
  test(`title in question form reads as question: ${summary}`, () => {
    const result = classify({ key: "APP-1", summary, description: "" });
    assert.equal(titleQuestionForm({ summary }), true);
    assert.equal(result.category, "question", summary);
    assert.equal(result.rubricCall.signalHits, 1, summary);
    assert.equal(result.rubricCall.weak, true, summary);
    assert.ok(result.suggestedLabels.includes("question"));
  });
}

test("a question about a clear failure stays a bug", () => {
  const result = classify({
    key: "APP-1",
    summary: "Why does the app crash on save?",
    description: "Error exception broken regression on every save for the whole team.",
  });
  assert.equal(result.category, "bug");
});

test("question form does not stack against a one signal docs or feature call", () => {
  const docs = classify({
    key: "APP-1",
    summary: "How to use the export guide?",
    description: "",
  });
  assert.equal(docs.category, "docs");
  const feature = classify({
    key: "APP-2",
    summary: "Support for recurring invoices?",
    description: "",
  });
  assert.equal(feature.category, "feature");
});

test("question seeking phrases and documentation artefacts read plainly", () => {
  assert.equal(
    classify({ key: "APP-1", summary: "Seeking advice on retention settings", description: "" }).category,
    "question",
  );
  assert.equal(
    classify({ key: "APP-2", summary: "Any suggestions for splitting a workspace", description: "" }).category,
    "question",
  );
  assert.equal(
    classify({ key: "APP-3", summary: "Document the new export endpoint", description: "" }).category,
    "docs",
  );
  assert.equal(
    classify({ key: "APP-4", summary: "Javadoc for the client is missing", description: "" }).category,
    "docs",
  );
  assert.equal(
    classify({ key: "APP-5", summary: "Tutorial for the first import is stale", description: "" }).category,
    "docs",
  );
});

test("legacy Jira priorities read into internal levels", () => {
  assert.equal(unmapPriority("Blocker"), "critical");
  assert.equal(unmapPriority("Critical"), "high");
  assert.equal(unmapPriority("Major"), "medium");
  assert.equal(unmapPriority("Minor"), "low");
  assert.equal(unmapPriority("Trivial"), "low");
  assert.equal(unmapPriority("blocker"), "critical");
  assert.equal(unmapPriority("MAJOR"), "medium");
  // The internal name keeps its own meaning. Only the exact Jira
  // display name Critical is the legacy high level.
  assert.equal(unmapPriority("critical"), "critical");
  assert.equal(unmapPriority("Highest"), "critical");
  assert.equal(unmapPriority("urgent"), null);
});

test("internal levels write back in the scheme asked for", () => {
  assert.equal(mapPriority("critical"), "Highest");
  assert.equal(mapPriority("high"), "High");
  assert.equal(mapPriority("critical", "legacy"), "Blocker");
  assert.equal(mapPriority("high", "legacy"), "Critical");
  assert.equal(mapPriority("medium", "legacy"), "Major");
  assert.equal(mapPriority("low", "legacy"), "Minor");
  assert.equal(mapPriority("low", { priorityScheme: "legacy" }), "Minor");
  assert.equal(mapPriority("urgent", "legacy"), null);
  // Round trip is stable in both schemes, Trivial reading as low and
  // writing back as Minor being the one lossy step, stated in apply.js.
  for (const level of ["critical", "high", "medium", "low"]) {
    assert.equal(unmapPriority(mapPriority(level, "legacy")), level);
    assert.equal(unmapPriority(mapPriority(level)), level);
  }
});

test("priority scheme is read from the live Jira name", () => {
  assert.equal(prioritySchemeFor("Blocker"), "legacy");
  assert.equal(prioritySchemeFor("Critical"), "legacy");
  assert.equal(prioritySchemeFor("Trivial"), "legacy");
  assert.equal(prioritySchemeFor("Highest"), "modern");
  assert.equal(prioritySchemeFor("Medium"), "modern");
  assert.equal(prioritySchemeFor("critical"), null);
  assert.equal(prioritySchemeFor(null), null);
});

test("a delta on a legacy project writes legacy priority names", () => {
  const raise = planDelta(
    { labels: [], priority: "Major", components: [] },
    { labels: [], priority: "high", component: "unassigned" },
  );
  assert.equal(raise.setPriority, "high");
  assert.equal(raise.setPriorityName, "Critical");
  assert.equal(raise.priorityScheme, "legacy");
  assert.match(raise.summary, /priority set to Critical/);

  const top = planDelta(
    { labels: [], priority: "Minor", components: [] },
    { labels: [], priority: "critical", component: "unassigned" },
  );
  assert.equal(top.setPriorityName, "Blocker");
});

test("a delta that already matches a legacy priority writes nothing", () => {
  for (const [jira, level] of [
    ["Blocker", "critical"],
    ["Critical", "high"],
    ["Major", "medium"],
    ["Minor", "low"],
    ["Trivial", "low"],
  ]) {
    const delta = planDelta(
      { labels: [], priority: jira, components: [] },
      { labels: [], priority: level, component: "unassigned" },
    );
    assert.equal(delta.setPriority, null, jira);
    assert.equal(delta.isEmpty, true, jira);
  }
});

test("a modern project still writes modern names, and the scheme can be named", () => {
  const modern = planDelta(
    { labels: [], priority: "Medium", components: [] },
    { labels: [], priority: "critical", component: "unassigned" },
  );
  assert.equal(modern.setPriorityName, "Highest");
  assert.equal(modern.priorityScheme, "modern");
  const named = planDelta(
    { labels: [], priority: "Medium", components: [] },
    { labels: [], priority: "low", component: "unassigned" },
    { priorityScheme: "legacy" },
  );
  assert.equal(named.setPriorityName, "Minor");
});

test("an approved plan on a legacy project carries the legacy name into the write", () => {
  const crash = {
    key: "APP-1",
    summary: "App crash on login, cannot login",
    description: "Every user hits a crash and cannot login. Error 500 in the auth flow.",
  };
  const decided = decide(makeProposal(classify(crash), "rovo"), "override", "account:amy", { override: { priority: "high" } });
  const plan = planApply(
    { labels: [], priority: "Major", components: [], comments: [] },
    decided,
    { projectComponents: ["auth"] },
  );
  assert.equal(plan.setPriority, "high");
  assert.equal(plan.setPriorityName, "Critical");
  const write = plan.writes.find((w) => w.type === "priority");
  assert.equal(write.jiraName, "Critical");
  assert.match(plan.comment, /priority set to Critical/);
});
