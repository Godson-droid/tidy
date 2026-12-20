// Tidy triage core. Pure functions, no Forge imports, fully unit tested.
// Deterministic code decides. A model or a Rovo conversation may propose,
// but every write still passes the approval gate in gate.js and the
// executor checks in apply.js.
//
// Loop shape: classify with evidence and a cited precedent, flag any
// contradiction with that precedent, flag likely duplicates, then let the
// gate hold the write for a named human. Outcomes, including overrides,
// become memory so the next similar issue is called the same way.

export const CATEGORIES = ["bug", "feature", "question", "docs", "other"];
export const PRIORITIES = ["critical", "high", "medium", "low"];
export const LABEL_VOCABULARY = [
  "bug", "enhancement", "question", "documentation", "needs-info",
  "good-first-issue", "help-wanted", "duplicate", "wontfix",
];
export const KNOWN_COMPONENTS = [
  "auth", "billing", "search", "api", "mobile", "import",
  "notifications", "reporting",
];

const SIGNALS = [
  { category: "bug", words: ["crash", "error", "broken", "regression", "fails", "exception", "500", "data loss", "security", "outage", "cannot login", "blank page"] },
  { category: "docs", words: ["documentation", "readme", "typo", "guide", "example is wrong", "docs"] },
  { category: "feature", words: ["feature request", "please add", "would be nice", "enhancement", "support for", "add support"] },
  { category: "question", words: ["how do i", "how to", "question", "is it possible", "help understanding"] },
];

const CRITICAL = ["data loss", "security", "outage", "all users", "production down", "breach"];
const HIGH = ["crash", "cannot login", "blocked", "regression", "500", "broken for"];
const LOW = ["typo", "cosmetic", "minor", "nice to have", "alignment"];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "when", "that", "this", "from", "into",
  "after", "before", "every", "there", "their", "about", "would",
]);

export function textOf(issue) {
  return `${issue.summary ?? issue.title ?? ""}\n${issue.description ?? ""}`.toLowerCase();
}

export function tokensOf(text) {
  return new Set(
    String(text ?? "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 3 && !STOP_WORDS.has(t)),
  );
}

// Containment overlap: how much of the smaller text appears in the larger.
// This is the precedent matching score. It favours a short recorded issue
// that is fully echoed by a longer new report.
export function containmentScore(aTokens, bTokens) {
  const smaller = Math.min(aTokens.size, bTokens.size);
  if (!smaller) return 0;
  const overlap = [...aTokens].filter((t) => bTokens.has(t)).length;
  return overlap / smaller;
}

// Jaccard overlap: stricter, used for duplicate detection where a false
// flag costs a human real time.
export function jaccardScore(aTokens, bTokens) {
  if (!aTokens.size || !bTokens.size) return 0;
  const overlap = [...aTokens].filter((t) => bTokens.has(t)).length;
  return overlap / (aTokens.size + bTokens.size - overlap);
}

export function priorityDistance(a, b) {
  const ia = PRIORITIES.indexOf(a);
  const ib = PRIORITIES.indexOf(b);
  if (ia < 0 || ib < 0) return 0;
  return Math.abs(ia - ib);
}

export function guardLabels(labels = []) {
  return [...new Set(labels)].filter((l) => LABEL_VOCABULARY.includes(l));
}

export function unknownLabels(labels = []) {
  return [...new Set(labels)].filter((l) => !LABEL_VOCABULARY.includes(l));
}

export const CATEGORY_LABELS = {
  bug: "bug",
  feature: "enhancement",
  question: "question",
  docs: "documentation",
};

export function categoryLabelFor(category) {
  return CATEGORY_LABELS[category] ?? null;
}

// Labels for a decided call. The category label always follows the final
// category, never the rubric category an override corrected, and stale
// category labels from the proposed call are dropped. Non category labels
// such as needs-info or help-wanted are kept.
export function labelsForCall(category, labels = []) {
  const categoryLabels = new Set(Object.values(CATEGORY_LABELS));
  const kept = guardLabels(labels).filter((l) => !categoryLabels.has(l));
  const own = categoryLabelFor(category);
  return guardLabels(own ? [own, ...kept] : kept);
}

function rubricCall(issue) {
  const text = textOf(issue);
  let category = "other";
  let best = 0;
  let matchedWords = [];
  for (const signal of SIGNALS) {
    const hits = signal.words.filter((w) => text.includes(w));
    if (hits.length > best) {
      best = hits.length;
      category = signal.category;
      matchedWords = hits;
    }
  }
  let priority = "medium";
  let priorityWords = [];
  if (CRITICAL.some((w) => text.includes(w))) {
    priority = "critical";
    priorityWords = CRITICAL.filter((w) => text.includes(w));
  } else if (HIGH.some((w) => text.includes(w))) {
    priority = "high";
    priorityWords = HIGH.filter((w) => text.includes(w));
  } else if (LOW.some((w) => text.includes(w)) || category === "docs") {
    priority = "low";
    priorityWords = LOW.filter((w) => text.includes(w));
  }
  return { category, priority, signalHits: best, matchedWords, priorityWords };
}

export function inferComponent(issue) {
  const known = issue.components ?? (issue.component ? [issue.component] : []);
  if (known.length) return known[0];
  const text = textOf(issue);
  for (const name of KNOWN_COMPONENTS) {
    if (text.includes(name)) return name;
  }
  return "unassigned";
}

function recordText(record) {
  return `${record.title ?? ""} ${record.summary ?? ""} ${record.description ?? ""}`;
}

// A rejected proposal taught us the call was wrong, so it never becomes a
// precedent. Approved and overridden decisions do, with the final call.
export function isPrecedentRecord(record) {
  return record && record.decision !== "rejected" && record.status !== "rejected";
}

export function findPrecedent(issue, memory = [], threshold = 0.45) {
  const tokens = tokensOf(textOf(issue));
  let best = null;
  let bestScore = 0;
  for (const record of memory ?? []) {
    if (!isPrecedentRecord(record)) continue;
    if (record.issueKey === issue.key) continue;
    if (!CATEGORIES.includes(record.category)) continue;
    const other = tokensOf(recordText(record));
    const score = containmentScore(tokens, other);
    if (score > bestScore && score >= threshold) {
      bestScore = score;
      best = record;
    }
  }
  return best ? { ...best, matchScore: round3(bestScore) } : null;
}

export function citePrecedent(precedent) {
  if (!precedent) return null;
  const recordedCall = {
    category: precedent.category,
    priority: precedent.priority,
    component: precedent.component ?? "unassigned",
    labels: guardLabels(precedent.labels ?? []),
  };
  const owner = precedent.decidedBy ?? "an unnamed approver";
  const when = precedent.decidedAt ?? "an unrecorded date";
  return {
    issueKey: precedent.issueKey,
    decidedBy: precedent.decidedBy ?? null,
    decidedAt: precedent.decidedAt ?? null,
    recordedCall,
    matchScore: precedent.matchScore ?? null,
    overridden: Boolean(precedent.overridden),
    quote:
      `On ${precedent.issueKey}, ${owner} recorded a ${recordedCall.priority} ` +
      `priority ${recordedCall.category} call for ${recordedCall.component} ` +
      `on ${when}.`,
  };
}

// Material conflict between what the rubric says today and what a named
// human recorded before. The precedent still wins the call, because the
// same shape should be triaged the same way twice, but the approver sees
// the conflict quoted with its owner before deciding.
export function detectContradiction(rubric, citation) {
  if (!citation) {
    return { flagged: false, fields: [], precedentKey: null, owner: null, quote: null, message: null };
  }
  const recorded = citation.recordedCall;
  const fields = [];
  if (rubric.category !== recorded.category) fields.push("category");
  const distance = priorityDistance(rubric.priority, recorded.priority);
  if (distance >= 2 || (distance === 1 && (rubric.priority === "critical" || recorded.priority === "critical"))) {
    fields.push("priority");
  }
  const flagged = fields.length > 0;
  return {
    flagged,
    fields,
    precedentKey: citation.issueKey,
    owner: citation.decidedBy,
    recordedCall: recorded,
    rubricCall: { category: rubric.category, priority: rubric.priority },
    quote: citation.quote,
    message: flagged
      ? `The rubric reads this as a ${rubric.priority} priority ${rubric.category}, ` +
        `which conflicts with the recorded decision. ${citation.quote} ` +
        `The recorded call is proposed, and the approver should confirm it still stands.`
      : null,
  };
}

export function findDuplicate(issue, candidates = []) {
  const tokens = tokensOf(textOf(issue));
  const titleTokens = tokensOf(issue.summary ?? issue.title ?? "");
  let best = null;
  for (const candidate of candidates ?? []) {
    const key = candidate.key ?? candidate.issueKey;
    if (!key || key === issue.key) continue;
    const otherText = candidate.summary !== undefined && candidate.description !== undefined
      ? textOf(candidate)
      : recordText(candidate);
    const otherTokens = tokensOf(otherText);
    const jaccard = jaccardScore(tokens, otherTokens);
    const titleScore = containmentScore(
      titleTokens,
      tokensOf(candidate.summary ?? candidate.title ?? ""),
    );
    const veryHigh = jaccard >= 0.6 || (titleScore >= 0.85 && jaccard >= 0.35);
    if (veryHigh && (!best || jaccard > best.similarity)) {
      best = { issueKey: key, similarity: round3(jaccard), titleSimilarity: round3(titleScore) };
    }
  }
  if (!best) return null;
  return {
    ...best,
    evidence:
      `This report shares ${Math.round(best.similarity * 100)} percent of its ` +
      `distinct words with ${best.issueKey}, so it is likely the same problem ` +
      `reported twice.`,
  };
}

export function assessCompleteness(issue, category) {
  const summary = String(issue.summary ?? issue.title ?? "").trim();
  const description = String(issue.description ?? "").trim();
  const text = textOf(issue);
  const checks = [];
  const add = (present, missing) => checks.push({ present, missing });

  add(summary.length >= 12, "a summary that names the problem in a full phrase");
  add(description.length >= 40, "a description with enough detail to act on");
  if (category === "bug") {
    add(
      /steps|reproduce|when i|after i|click|open the|go to/.test(text),
      "steps to reproduce the problem",
    );
    add(
      /expected|should|instead|actual|happens/.test(text),
      "what was expected and what happened instead",
    );
    add(
      /version|browser|device|environment|release|android|ios|chrome|safari|firefox/.test(text),
      "the version or environment where it happens",
    );
  } else if (category === "feature") {
    add(
      /so that|because|need|want|team|users|workflow/.test(text),
      "who needs this and why",
    );
    add(
      /acceptance|done when|example|for instance/.test(text),
      "an example of the finished behaviour",
    );
  } else if (category === "question") {
    add(
      /tried|already|checked|looked/.test(text),
      "what has already been tried",
    );
  }
  add(
    /all users|every|team|blocked|customer|production|nobody|some users|one user/.test(text),
    "how many people are affected",
  );

  const present = checks.filter((c) => c.present).length;
  const missingInfo = checks.filter((c) => !c.present).map((c) => c.missing);
  return {
    completeness: checks.length ? round3(present / checks.length) : 1,
    missingInfo,
    checksTotal: checks.length,
    checksPresent: present,
  };
}

function riskFor({ category, priority, confidence, completeness, contradiction, duplicate }) {
  if (contradiction?.flagged || duplicate) return "high";
  if (priority === "critical") return "high";
  if (confidence < 0.5 || completeness < 0.4) return "high";
  if (priority === "high" || confidence < 0.75 || completeness < 0.7) return "medium";
  return "low";
}

export function nextActionFor(category, priority, thin, duplicate) {
  if (duplicate) return `Confirm this is the same problem as ${duplicate.issueKey}, then link the two issues and close one`;
  if (priority === "critical") return "Escalate to the on call owner now and link the incident";
  if (thin && category === "bug") return "Ask the reporter for steps to reproduce and expected behaviour";
  return {
    bug: "Reproduce against the latest release and confirm the regression",
    feature: "Split into a scoped implementation task with acceptance criteria",
    question: "Answer with a link to the relevant docs section",
    docs: "Fix the wording and link the corrected page from the issue",
    other: "Route to the component owner for a first look",
  }[category];
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

// classify(issue, memory, options)
// options.precedent === false or options.memoryEnabled === false runs the
// control path: rubric only, no memory read. That is how the loop gain is
// measured rather than claimed.
// options.queue supplies sibling issues for duplicate detection.
export function classify(issue, memory = [], options = {}) {
  const precedentEnabled = options.precedent !== false && options.memoryEnabled !== false;
  const rubric = rubricCall(issue);
  const precedent = precedentEnabled ? findPrecedent(issue, memory) : null;
  const citation = citePrecedent(precedent);
  const contradiction = detectContradiction(rubric, citation);

  // The recorded call wins over the rubric, in both directions. That is
  // what lets an override teach the next similar issue, including an
  // override that lowered the priority the rubric would have set.
  const category = precedent ? precedent.category : rubric.category;
  const priority = precedent && PRIORITIES.includes(precedent.priority)
    ? precedent.priority
    : rubric.priority;

  const knownComponent = (issue.components ?? []).length > 0;
  const component = !knownComponent && precedent?.component && precedent.component !== "unassigned"
    ? precedent.component
    : inferComponent(issue);

  const duplicate = findDuplicate(issue, [
    ...(options.queue ?? []),
    ...(precedentEnabled ? (memory ?? []).filter(isPrecedentRecord) : []),
  ]);

  const labels = new Set();
  const categoryLabel = { bug: "bug", feature: "enhancement", question: "question", docs: "documentation" }[category];
  if (categoryLabel) labels.add(categoryLabel);
  const thin = String(issue.description ?? "").trim().length < 40;
  if (thin && category === "bug") labels.add("needs-info");
  if (priority === "low" && category !== "bug") labels.add("good-first-issue");
  if (duplicate) labels.add("duplicate");
  for (const label of guardLabels(precedent?.labels ?? [])) labels.add(label);

  const { completeness, missingInfo } = assessCompleteness(issue, category);
  const confidence = precedent
    ? 0.92
    : rubric.signalHits >= 2 ? 0.8 : rubric.signalHits === 1 ? 0.62 : 0.4;
  const risk = riskFor({ category, priority, confidence, completeness, contradiction, duplicate });

  const reasons = [];
  if (rubric.matchedWords.length) {
    reasons.push(
      `The report mentions ${rubric.matchedWords.map((w) => `"${w}"`).join(", ")}, ` +
      `which the rubric reads as a ${rubric.category}.`,
    );
  } else {
    reasons.push("No strong category signal appears in the report, so the rubric holds it as other.");
  }
  if (rubric.priorityWords.length) {
    reasons.push(
      `The words ${rubric.priorityWords.map((w) => `"${w}"`).join(", ")} set the rubric priority to ${rubric.priority}.`,
    );
  } else if (rubric.category === "docs") {
    reasons.push("Documentation reports start at low priority unless the text says otherwise.");
  } else {
    reasons.push("Nothing in the report raises or lowers the priority, so the rubric holds it at medium.");
  }
  if (citation) {
    reasons.push(`It matches an earlier decision. ${citation.quote} The same call is proposed.`);
  }
  if (contradiction.flagged) reasons.push(contradiction.message);
  if (duplicate) reasons.push(duplicate.evidence);
  if (missingInfo.length) {
    reasons.push(`The report is missing ${missingInfo.join(", ")}.`);
  }
  if (component !== "unassigned") {
    reasons.push(`The component reads as ${component} from the issue fields and text.`);
  }

  const base = `${issue.key} reads as a ${priority} priority ${category} for ${component}.`;
  return {
    issueKey: issue.key,
    issueSummary: issue.summary ?? issue.title ?? "",
    issueDescription: issue.description ?? "",
    category,
    priority,
    component,
    suggestedLabels: guardLabels([...labels]),
    confidence,
    completeness,
    missingInfo,
    reasons,
    precedent: citation,
    precedentKey: citation?.issueKey ?? null,
    contradiction,
    duplicate,
    risk,
    rubricCall: { category: rubric.category, priority: rubric.priority },
    precedentEnabled,
    nextAction: nextActionFor(category, priority, thin, duplicate),
    summary: citation
      ? `${base} It matches the earlier decision on ${citation.issueKey}, so the same call is proposed.`
      : base,
  };
}

// Scan: split fetched issues into new work and work already decided.
export function scan(issues, memory = [], options = {}) {
  const decided = new Set((memory ?? []).map((r) => r.issueKey));
  const fresh = issues.filter((i) => !decided.has(i.key));
  const already = issues.filter((i) => decided.has(i.key));
  return {
    fetchedCount: issues.length,
    newKeys: fresh.map((i) => i.key),
    alreadyTriagedKeys: already.map((i) => i.key),
    proposals: fresh.map((i) => classify(i, memory, { ...options, queue: issues })),
  };
}

// Measured quality on a seeded ground truth set, so triage accuracy is a
// number a judge can check rather than a claim. Pass precedent false in
// options for the control run.
export function evaluate(issues, truth, memory = [], options = {}) {
  let categoryHits = 0;
  let priorityHits = 0;
  let duplicateFlags = 0;
  for (const issue of issues) {
    const result = classify(issue, memory, { ...options, queue: issues });
    if (result.category === truth[issue.key]?.category) categoryHits += 1;
    if (result.priority === truth[issue.key]?.priority) priorityHits += 1;
    if (result.duplicate) duplicateFlags += 1;
  }
  const n = issues.length || 1;
  return {
    count: issues.length,
    categoryAccuracy: categoryHits / n,
    priorityAccuracy: priorityHits / n,
    duplicateFlags,
    precedentEnabled: options.precedent !== false && options.memoryEnabled !== false,
  };
}
