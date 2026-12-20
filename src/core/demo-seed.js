// One press demo seeding. A judge on a fresh site should not have to
// hand write sample issues before the loop can be seen. Pressing the
// seed button creates the nine sample issues below in the project the
// judge names, each carrying the tidy-demo-seed label so they are easy
// to find and delete. Seeding creates issues only. It writes no
// decision, no precedent and no memory: the first decision is still a
// human one, made in the approval inbox, and the second checkout
// report is there so that decision can be seen citing itself on the
// next scan. Seeding twice creates nothing the second time, because
// the planner skips any sample whose summary already exists in the
// project.

export const DEMO_SEED_LABEL = "tidy-demo-seed";

export const DEMO_ISSUES = [
  {
    role: "weak first call, override this one",
    summary: "Checkout shows a blank screen after payment",
    description:
      "A customer paid by card at checkout and the page went blank instead of " +
      "showing the order confirmation. Steps: add an item, pay by card, wait " +
      "for confirmation. Expected the confirmation page, instead a blank " +
      "screen stayed for several minutes. Seen on Chrome, latest release, " +
      "affecting some users who pay by card.",
  },
  {
    role: "similar follow up, should cite the first decision",
    summary: "Blank screen at checkout after paying by card",
    description:
      "Another customer paid by card at checkout and got a blank screen " +
      "instead of the order confirmation page. Expected confirmation after " +
      "payment, instead the blank screen stayed. Chrome on the latest " +
      "release, some users paying by card are affected.",
  },
  {
    role: "clear bug",
    summary: "Mobile app crash on login after the latest update",
    description:
      "The mobile app crash happens on login for Android users after the " +
      "latest update. Steps: open the app, enter credentials, tap sign in. " +
      "Expected the home screen, instead the app closes with an error. " +
      "Version 4.2 on Android, affecting all users on that release, and " +
      "people are blocked from their accounts.",
  },
  {
    role: "duplicate pair, first report",
    summary: "Password reset email arrives twice",
    description:
      "When a user asks for a password reset, the reset email arrives " +
      "twice in their inbox, sometimes three times. Steps: request a " +
      "password reset from the login page. Expected one reset email, " +
      "instead duplicate copies arrive minutes apart. Seen in the auth " +
      "flow on the latest release, affecting some users.",
  },
  {
    role: "duplicate pair, second report",
    summary: "Password reset email arrives twice, sometimes three times",
    description:
      "Requesting a password reset sends the reset email twice, sometimes " +
      "three times, to the same inbox. Steps: request a password reset " +
      "from the login page. Expected a single reset email, instead " +
      "duplicate copies arrive. Auth flow, latest release, some users " +
      "affected.",
  },
  {
    role: "feature request",
    summary: "Add saved filter combinations to the search page",
    description:
      "Please add support for saving filter combinations on the search " +
      "page so that the support team can reopen the same view every " +
      "morning. Users need this because rebuilding filters takes several " +
      "minutes each day. For instance, a saved combination named morning " +
      "queue would open with status, assignee and priority already set. " +
      "Acceptance: a saved combination can be named, reopened and deleted.",
  },
  {
    role: "documentation",
    summary: "Typo in the setup guide example",
    description:
      "The documentation setup guide has a typo in the first example, and " +
      "the example is wrong about the default port. A cosmetic wording " +
      "fix in the readme would stop new admins copying a broken command. " +
      "Minor, one user reported it.",
  },
  {
    role: "question",
    summary: "How do I export the decision log for an audit",
    description:
      "Question: how do i export the decision log so our auditors can " +
      "read it outside Jira? I already checked the reporting page and " +
      "tried the export button there. Help understanding which format " +
      "keeps the approver names and dates.",
  },
  {
    role: "critical",
    summary: "Nightly export deletes rows, data loss in reporting",
    description:
      "The nightly reporting export deletes rows from the source table, " +
      "which is data loss for all users of the reporting component. " +
      "Steps: run the nightly export, then compare row counts. Expected " +
      "a copy, instead rows are gone from production. This is a security " +
      "and outage risk until the export job is stopped.",
  },
];

function normaliseSummary(summary) {
  return String(summary ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

// Pure planner: given the summaries already in the project, say which
// samples to create and which to skip. The Forge adapter executes the
// plan; this function decides it, so idempotence is unit tested.
export function planDemoSeed(existingSummaries = []) {
  const existing = new Set((existingSummaries ?? []).map(normaliseSummary));
  const toCreate = [];
  const skipped = [];
  for (const issue of DEMO_ISSUES) {
    if (existing.has(normaliseSummary(issue.summary))) skipped.push(issue);
    else toCreate.push(issue);
  }
  return { toCreate, skipped, label: DEMO_SEED_LABEL, total: DEMO_ISSUES.length };
}
