import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  scan,
  evaluate,
  findPrecedent,
  findDuplicate,
  assessCompleteness,
  guardLabels,
  unknownLabels,
  LABEL_VOCABULARY,
} from "../src/core/triage.js";
import { makeProposal } from "../src/core/gate.js";

const issue = (summary, description = "", extra = {}) => ({
  key: extra.key ?? "APP-1",
  summary,
  description,
  ...extra,
});

const categoryCases = [
  ["The app will crash on save", "bug"],
  ["An exception is thrown on export", "bug"],
  ["Search is broken since yesterday", "bug"],
  ["A regression in the totals page", "bug"],
  ["The documentation is out of date", "docs"],
  ["The readme has a typo", "docs"],
  ["Feature request for saved filters", "feature"],
  ["Please add dark mode", "feature"],
  ["How do i reset my password", "question"],
  ["Is it possible to export twice", "question"],
  ["Weekly sync notes", "other"],
];
for (const [summary, expected] of categoryCases) {
  test(`rubric reads "${summary}" as ${expected}`, () => {
    assert.equal(classify(issue(summary, "Some detail for the team to read through carefully today.")).category, expected);
  });
}

const priorityCases = [
  ["Data loss in the import job", "critical"],
  ["Outage on the main service", "critical"],
  ["A breach was reported by a customer", "critical"],
  ["Production down since noon", "critical"],
  ["This affects all users today", "critical"],
  ["Crash when opening reports", "high"],
  ["The team is blocked on billing", "high"],
  ["Regression in invoice totals", "high"],
  ["Error 500 on the settings page", "high"],
  ["Typo on the welcome screen", "low"],
  ["Cosmetic spacing on the footer", "low"],
  ["Minor alignment issue in the header", "low"],
  ["A nice to have shortcut", "low"],
  ["Rename the export button", "medium"],
];
for (const [summary, expected] of priorityCases) {
  test(`rubric sets priority signal ${expected} for "${summary}"`, () => {
    assert.equal(classify(issue(summary, "Detail that is long enough for a person to act on without asking twice.")).prioritySignal, expected);
  });
}

for (const component of ["auth", "billing", "search", "api", "mobile", "import", "notifications", "reporting"]) {
  test(`component inference finds ${component}`, () => {
    assert.equal(classify(issue(`Problem in the ${component} area`, "It started this morning.")).component, component);
  });
}

test("an explicit component on the issue wins over text inference", () => {
  const result = classify(issue("Billing crash", "auth mentioned here", { components: ["payments"] }));
  assert.equal(result.component, "payments");
});

test("no component signal reads as unassigned", () => {
  assert.equal(classify(issue("Something odd happened", "No area named at all in this report text.")).component, "unassigned");
});

test("labels always stay inside the vocabulary", () => {
  const samples = [
    issue("Crash and error and broken", "short"),
    issue("Typo in the guide", "documentation typo"),
    issue("Feature request please add support for exports", "would be nice"),
    issue("How do i export", "question about exports"),
    issue("Weekly notes", "nothing much"),
  ];
  for (const sample of samples) {
    for (const label of classify(sample).suggestedLabels) {
      assert.ok(LABEL_VOCABULARY.includes(label), label);
    }
  }
});

test("guardLabels drops labels outside the vocabulary", () => {
  assert.deepEqual(guardLabels(["bug", "urgent", "needs-info", "bug"]), ["bug", "needs-info"]);
  assert.deepEqual(unknownLabels(["bug", "urgent"]), ["urgent"]);
});

test("reasons cite the evidence words", () => {
  const result = classify(issue("Crash on login", "Users cannot login and see error 500 every time they try today."));
  assert.ok(result.reasons.some((r) => r.includes('"crash"')));
  assert.ok(result.reasons.length >= 2);
});

test("a complete bug report scores high completeness with little missing", () => {
  const result = classify(issue(
    "Crash when saving a report in Chrome",
    "Steps to reproduce: open the report and click save. Expected the report to save, instead a crash happens. " +
    "Seen on version 4.2 in Chrome. All users on the team are blocked by this today.",
  ));
  assert.ok(result.completeness >= 0.8, String(result.completeness));
  assert.ok(result.missingInfo.length <= 1);
});

test("a thin bug report scores low and names what is missing", () => {
  const result = classify(issue("Broken", "error"));
  assert.ok(result.completeness < 0.4);
  assert.ok(result.missingInfo.some((m) => m.includes("steps to reproduce")));
  assert.ok(result.missingInfo.some((m) => m.includes("expected")));
  assert.ok(result.suggestedLabels.includes("needs-info"));
});

test("missing information adapts to feature requests", () => {
  const result = classify(issue("Please add exports", "Exports."));
  assert.ok(result.missingInfo.some((m) => m.includes("who needs this")));
});

test("missing information adapts to questions", () => {
  const result = classify(issue("How do i export a report", "How to export please, the team asked twice this week."));
  assert.ok(result.missingInfo.some((m) => m.includes("already been tried")));
});

test("completeness stays within bounds", () => {
  for (const sample of [issue("", ""), issue("Crash", "x"), issue("A long summary here", "a".repeat(200))]) {
    const { completeness } = assessCompleteness(sample, "bug");
    assert.ok(completeness >= 0 && completeness <= 1);
  }
});

const precedentMemory = [{
  issueKey: "APP-0",
  title: "Login page wording confusing for new users",
  summary: "Login page wording confusing for new users",
  description: "The login page wording is confusing and new users ask for help every week.",
  category: "docs",
  priority: "low",
  component: "auth",
  labels: ["documentation"],
  decision: "approved",
  decidedBy: "account:lead",
  decidedAt: "2026-12-01T09:00:00Z",
}];

test("precedent citation carries key, owner, date and recorded call", () => {
  const result = classify(
    issue("Login page wording confusing, crash reported", "New users find the login page wording confusing."),
    precedentMemory,
  );
  assert.equal(result.precedent.issueKey, "APP-0");
  assert.equal(result.precedent.decidedBy, "account:lead");
  assert.equal(result.precedent.decidedAt, "2026-12-01T09:00:00Z");
  assert.equal(result.precedent.recordedCall.category, "docs");
  assert.equal(result.precedent.recordedCall.priority, "low");
  assert.ok(result.precedent.quote.includes("APP-0"));
  assert.ok(result.precedent.quote.includes("account:lead"));
  assert.ok(result.precedent.matchScore >= 0.45);
});

test("a strong recorded call wins over the rubric in both directions", () => {
  const result = classify(
    issue("Login page wording confusing, crash reported", "New users find the login page wording confusing."),
    precedentMemory,
  );
  assert.equal(result.rubricCall.category, "bug");
  assert.ok(result.precedent.matchScore >= 0.7);
  assert.equal(result.precedentApplied, true);
  assert.equal(result.category, "docs");
  assert.equal(result.priority, "low");
});

test("a category conflict with precedent flags a contradiction quoting the owner", () => {
  const result = classify(
    issue("Login page wording confusing, crash reported", "New users find the login page wording confusing."),
    precedentMemory,
  );
  assert.equal(result.contradiction.flagged, true);
  assert.ok(result.contradiction.fields.includes("category"));
  assert.equal(result.contradiction.owner, "account:lead");
  assert.ok(result.contradiction.message.includes("account:lead"));
  assert.equal(result.risk, "high");
});

test("a proposal carries the contradiction flag and risk level", () => {
  const classification = classify(
    issue("Login page wording confusing, crash reported", "New users find the login page wording confusing."),
    precedentMemory,
  );
  const proposal = makeProposal(classification, "rovo");
  assert.equal(proposal.contradiction.flagged, true);
  assert.equal(proposal.risk, "high");
});

test("a one step priority difference away from critical is not material", () => {
  const memory = [{
    issueKey: "APP-0", title: "Export totals wrong for invoices", summary: "Export totals wrong for invoices",
    category: "bug", priority: "medium", component: "billing", decision: "approved",
    decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  }];
  const result = classify(issue("Export totals wrong for invoices, crash", "Export totals wrong for invoices again today."), memory);
  assert.equal(result.rubricCall.priority, "high");
  assert.equal(result.contradiction.flagged, false);
});

test("a two step priority difference flags a contradiction", () => {
  const memory = [{
    issueKey: "APP-0", title: "Export totals wrong for invoices", summary: "Export totals wrong for invoices",
    category: "bug", priority: "low", component: "billing", decision: "override",
    decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  }];
  const result = classify(issue("Export totals wrong for invoices, crash", "Export totals wrong for invoices again today."), memory);
  assert.equal(result.contradiction.flagged, true);
  assert.ok(result.contradiction.fields.includes("priority"));
  assert.equal(result.prioritySignal, "low");
  assert.equal(result.priority, "low");
});

test("no precedent means no contradiction", () => {
  const result = classify(issue("Crash on login", "cannot login error 500 blocked"));
  assert.equal(result.contradiction.flagged, false);
  assert.equal(result.precedent, null);
});

test("rejected decisions never become precedent", () => {
  const memory = [{ ...precedentMemory[0], decision: "rejected" }];
  const result = classify(issue("Login page wording confusing", "login page wording confusing new users"), memory);
  assert.equal(result.precedent, null);
});

test("precedent off control path ignores memory entirely", () => {
  const sample = issue("Login page wording confusing, crash reported", "New users find the login page wording confusing.");
  const off = classify(sample, precedentMemory, { precedent: false });
  assert.equal(off.precedent, null);
  assert.equal(off.category, "bug");
  assert.equal(off.precedentEnabled, false);
  const offByMemoryFlag = classify(sample, precedentMemory, { memoryEnabled: false });
  assert.equal(offByMemoryFlag.category, "bug");
});

test("findPrecedent skips the issue itself", () => {
  const memory = [{ ...precedentMemory[0], issueKey: "APP-1" }];
  assert.equal(findPrecedent(issue("Login page wording confusing", "login page wording confusing"), memory), null);
});

const duplicateA = issue(
  "Crash when saving invoice with discount",
  "Saving an invoice with a discount crashes every time for the billing team in Chrome version 4.",
  { key: "APP-10" },
);
const duplicateB = issue(
  "Crash when saving invoice with discount",
  "Saving an invoice with a discount crashes every time for the billing team in Chrome.",
  { key: "APP-11" },
);

test("a near identical queue issue flags as a likely duplicate with evidence", () => {
  const result = classify(duplicateB, [], { queue: [duplicateA, duplicateB] });
  assert.equal(result.duplicate.issueKey, "APP-10");
  assert.ok(result.duplicate.evidence.includes("APP-10"));
  assert.ok(result.suggestedLabels.includes("duplicate"));
  assert.equal(result.risk, "high");
});

test("a near identical memory record flags as a likely duplicate", () => {
  const memory = [{
    issueKey: "APP-10", title: duplicateA.summary, summary: duplicateA.summary,
    description: duplicateA.description, category: "bug", priority: "high",
    decision: "approved", decidedBy: "account:lead", decidedAt: "2026-12-01T09:00:00Z",
  }];
  const result = classify(duplicateB, memory);
  assert.equal(result.duplicate.issueKey, "APP-10");
});

test("a paraphrased duplicate flags across word forms and instance numbers", () => {
  const earlier = issue(
    "Weekly digest email stopped arriving on Mondays",
    "The digest for account 481516 has not arrived for three weeks. " +
      "Notification settings are unchanged and other product emails arrive fine.",
    { key: "APP-20" },
  );
  const later = issue(
    "Digest email stopped arriving again on Monday",
    "Account 90210 digest has not arrived this Monday. " +
      "Notification setting unchanged and other product emails arrive fine.",
    { key: "APP-21" },
  );
  const found = findDuplicate(later, [earlier]);
  assert.equal(found?.issueKey, "APP-20");
});

test("a similar title about a different scope does not flag as a duplicate", () => {
  const phone = issue(
    "Dark mode missing from settings on phone",
    "The phone app settings page has no dark mode option while the web version does. " +
      "The night shift team keeps asking for parity between the two.",
    { key: "APP-22" },
  );
  const tablet = issue(
    "Dark mode missing from settings on tablet",
    "Tablet version of the mobile app has no dark mode in settings. " +
      "Minor cosmetic thing, the night team would love it on larger screens.",
    { key: "APP-23" },
  );
  assert.equal(findDuplicate(tablet, [phone]), null);
});

test("dissimilar issues do not flag as duplicates", () => {
  const other = issue("Typo in the onboarding guide", "The guide has a typo on page two for new starters.", { key: "APP-12" });
  assert.equal(findDuplicate(duplicateB, [other]), null);
  assert.equal(classify(duplicateB, [], { queue: [other] }).duplicate, null);
});

test("an issue never duplicates itself", () => {
  assert.equal(findDuplicate(duplicateA, [duplicateA]), null);
});

test("scan flags duplicates inside the queue", () => {
  const result = scan([duplicateA, duplicateB], []);
  assert.ok(result.proposals.some((p) => p.duplicate));
});

test("evaluate control run measures the loop gain", () => {
  const issues = [issue(
    "Login page wording confusing, crash reported",
    "New users find the login page wording confusing.",
    { key: "APP-9" },
  )];
  const truth = { "APP-9": { category: "docs", priority: "low" } };
  const withMemory = evaluate(issues, truth, precedentMemory);
  const control = evaluate(issues, truth, precedentMemory, { precedent: false });
  assert.equal(withMemory.categoryAccuracy, 1);
  assert.equal(control.categoryAccuracy, 0);
  assert.equal(control.precedentEnabled, false);
});

test("confidence rises with a precedent and falls without signal", () => {
  const matched = classify(issue("Login page wording confusing", "login page wording confusing new users"), precedentMemory);
  const bare = classify(issue("Weekly notes", "nothing to see"));
  assert.ok(matched.confidence > bare.confidence);
  assert.equal(bare.confidence, 0.4);
});

test("critical priority alone carries high risk", () => {
  assert.equal(classify(issue("Outage, production down", "all users affected right now across the service today")).risk, "high");
});

test("a clean low priority docs call carries low risk", () => {
  const result = classify(issue(
    "Typo in the onboarding guide for new starters",
    "The documentation guide has a typo on the first page and the example is wrong for the whole team of new starters.",
  ));
  assert.equal(result.risk, "low");
});

test("priority shrinkage writes medium and flags critical or high signals", () => {
  const critical = classify(issue("Outage with data loss", "Production down for all users, error and crash."));
  assert.equal(critical.prioritySignal, "critical");
  assert.equal(critical.priority, "medium");
  assert.equal(critical.escalationFlag.level, "critical");
  assert.equal(critical.escalationFlag.requiresApproverRaise, true);
  const docs = classify(issue("Typo in guide", "Documentation typo in the setup guide example."));
  assert.equal(docs.prioritySignal, "low");
  assert.equal(docs.priority, "low");
  const feature = classify(issue("Nice to have shortcut", "Please add a cosmetic shortcut for the team workflow."));
  assert.equal(feature.prioritySignal, "low");
  assert.equal(feature.priority, "medium");
});
