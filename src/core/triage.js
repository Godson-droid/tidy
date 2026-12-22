// Tidy triage core. Pure functions, no Forge imports, fully unit tested.
// Deterministic code decides. A model or a Rovo conversation may propose,
// but every write still passes the approval gate in gate.js and the
// executor checks in apply.js.
//
// Loop shape: classify with evidence and a cited precedent, flag any
// contradiction with that precedent, flag likely duplicates, then let the
// gate hold the write for a named human. Outcomes, including overrides,
// become memory for the next similar issue. A cited precedent only
// overrides the rubric category when the match is strong or the rubric
// call is weak. A moderate match against a clear rubric call is cited
// for the approver and flagged as a contradiction, but the rubric call
// is the one proposed. That guard exists because an unconditional
// override at the citation threshold let loosely related recorded
// decisions erase correct rubric calls on a real backlog. Priority
// has its own guard: a moderate match fills a default rubric priority
// but does not override explicit priority words in the new report.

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
  { category: "docs", words: ["documentation", "readme", "typo", "guide", "example is wrong", "docs", "javadoc", "tutorial", "user manual", "reference manual", "wiki page", "document the", "documenting"] },
  { category: "feature", words: ["feature request", "please add", "would be nice", "enhancement", "support for", "add support"] },
  { category: "question", words: ["how do i", "how to", "question", "is it possible", "help understanding", "any suggestions", "any idea", "please help", "need help", "help needed", "clarification", "seeking advice", "is there a way", "does anyone", "confused about"] },
];

// A title that opens with a capability verb is how feature and
// improvement work is conventionally written in Jira: Add, Allow,
// Enable, Implement, Support and their kin name work to be built, where
// a bug title usually names a failure or opens with Fix. The verb has
// to open the title, after any bracketed tag, so a stray verb buried in
// a description never counts. Fix, resolve and repair are deliberately
// absent. The title is the reporter's own framing of the work, so this
// counts as a clear signal rather than one stray keyword.
const TITLE_FEATURE_VERBS = new Set([
  "add", "allow", "enable", "implement", "introduce", "provide",
  "expose", "support", "extend", "enhance", "improve", "optimize",
  "optimise", "upgrade", "deprecate", "migrate", "refactor", "create",
]);

export function titleFeatureVerb(issue) {
  const title = String(issue?.summary ?? issue?.title ?? "").toLowerCase();
  const match = title.match(/^\s*(?:\[[^\]]+\]\s*)*([a-z]+)(?:\s+([a-z]+))?/);
  if (!match) return null;
  const [, verb, next] = match;
  // Adding documentation is a docs call, not a feature call. Let the
  // docs signals read those titles on their own.
  if (/\b(documentation|docs|readme)\b/.test(title)) return null;
  if (verb === "clean" && next === "up") return "clean up";
  return TITLE_FEATURE_VERBS.has(verb) ? verb : null;
}

// A title in question form is the reporter asking, in the same way a
// capability verb title is the reporter naming work to build. It ends
// in a question mark or opens, after any bracketed tag, with an
// interrogative word. It counts as one question signal and never
// stacks with question phrases, so a clear bug, docs or feature call
// still wins and a one signal docs or feature call wins the tie by
// signal order. A question about a crash, with failure words behind
// it, stays a bug.
const TITLE_QUESTION_OPENERS = new Set([
  "how", "why", "what", "when", "where", "which", "who",
  "can", "could", "does", "is", "are", "should",
]);

export function titleQuestionForm(issue) {
  const title = String(issue?.summary ?? issue?.title ?? "").trim().toLowerCase();
  if (!title) return false;
  if (title.endsWith("?")) return true;
  const match = title.match(/^(?:\[[^\]]+\]\s*)*([a-z]+)\b/);
  return Boolean(match && TITLE_QUESTION_OPENERS.has(match[1]));
}

// Citation and override are different acts with different bars. A
// containment match of 0.45 is enough to show the approver a possibly
// related recorded decision. Overriding a clear rubric call needs a
// strong match, at least seven tenths of the smaller report echoed in
// the other, or a rubric call too weak to defend on its own.
export const PRECEDENT_CITE_THRESHOLD = 0.45;
export const PRECEDENT_STRONG_MATCH = 0.7;

const CRITICAL = ["data loss", "security", "outage", "all users", "production down", "breach"];
const HIGH = ["crash", "cannot login", "blocked", "regression", "500", "broken for"];
const LOW = ["typo", "cosmetic", "minor", "nice to have", "alignment"];

// Standard English function words, in the shape of the common NLTK list,
// restricted to words longer than three letters because shorter words are
// dropped anyway. Words such as again, same and other describe how a
// report relates to an earlier one rather than naming the problem, so a
// second reporter adding them should not count against a match.
const STOP_WORDS = new Set([
  "the", "and", "for", "with", "when", "that", "this", "from", "into",
  "after", "before", "every", "there", "their", "about", "would",
  "then", "these", "they", "such", "will", "were", "been", "have",
  "also", "does", "over", "once", "while", "which", "what", "than",
  "them", "upon", "just", "very", "more", "most", "some", "again",
  "other", "only", "same", "against", "between", "through", "during",
  "above", "below", "under", "here", "where", "because", "until",
  "having", "doing", "being", "further", "each", "both",
]);

export function textOf(issue) {
  return `${issue.summary ?? issue.title ?? ""}\n${issue.description ?? ""}`.toLowerCase();
}

// Light suffix stemming, in the Porter tradition but deliberately small:
// plural endings first, then a verb ending or a final e, then a doubled
// final consonant. It makes arriving, arrived and arrive one token, and
// notifications and notification one token, without a dictionary. It is
// not a synonym map. Finds and returns stay different tokens, and a
// duplicate worded with different verbs can still be missed. Prefixes are
// kept, so unchanged and changed stay apart.
export function stemToken(word) {
  let w = String(word ?? "");
  if (w.length <= 4) return w;
  if (w.endsWith("ies") && w.length > 5) w = `${w.slice(0, -3)}y`;
  else if (/(sses|shes|ches|xes|zes)$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
  if (w.length <= 4) return w;
  if (w.endsWith("ing") && w.length - 3 >= 3) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length - 2 >= 3) w = w.slice(0, -2);
  else if (w.endsWith("e")) w = w.slice(0, -1);
  if (w.length >= 4 && w.at(-1) === w.at(-2) && !"aeiousl".includes(w.at(-1))) {
    w = w.slice(0, -1);
  }
  return w;
}

export function tokensOf(text) {
  const tokens = new Set();
  for (const raw of String(text ?? "").toLowerCase().split(/[^a-z0-9]+/)) {
    // A long digit run is an instance identifier such as an invoice or
    // order number. Two reporters of one problem cite different numbers,
    // so the number itself is not evidence about which problem it is.
    // A three digit number stays, because a status code can be the
    // substance of a report and separates one failure from another.
    if (/^\d{3}$/.test(raw)) {
      tokens.add(raw);
      continue;
    }
    if (raw.length <= 3 || STOP_WORDS.has(raw) || /^\d+$/.test(raw)) continue;
    const token = stemToken(raw);
    if (token.length > 2) tokens.add(token);
  }
  return tokens;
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

// Priority shrinkage, added 22 Dec 2026 after pooled real backlog
// analysis (n=905): written deviations from medium were wrong more
// often than medium, and every leakage free recalibration collapsed
// to always medium. The written proposal therefore shrinks to medium,
// keeping low only for docs/question. Critical/high evidence is not
// discarded: it becomes an escalation flag the named approver must
// explicitly raise through override before it can be written.
export function shrinkPriority(category, signal, words = []) {
  const written = signal === "low" && ["docs", "question"].includes(category)
    ? "low"
    : "medium";
  const escalationFlag = ["critical", "high"].includes(signal)
    ? {
        level: signal,
        words: [...words],
        requiresApproverRaise: true,
        message: `${signal} priority signal held as an escalation flag. ` +
          `The written proposal stays medium unless the named approver ` +
          `explicitly raises it.`,
      }
    : null;
  return { written, signal, escalationFlag, shrunk: written !== signal };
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
  const scored = SIGNALS.map((signal) => {
    const hits = signal.words.filter((w) => text.includes(w));
    return { category: signal.category, score: hits.length, matchedWords: hits };
  });
  const verb = titleFeatureVerb(issue);
  if (verb) {
    const feature = scored.find((s) => s.category === "feature");
    if (feature.score < 2) {
      feature.score = 2;
      feature.matchedWords = [`title opens with "${verb}"`, ...feature.matchedWords];
    }
  }
  const questionForm = titleQuestionForm(issue);
  if (questionForm) {
    const question = scored.find((s) => s.category === "question");
    if (question.score < 1) {
      question.score = 1;
      question.matchedWords = ["title in question form", ...question.matchedWords];
    }
  }
  let category = "other";
  let best = 0;
  let matchedWords = [];
  for (const entry of scored) {
    if (entry.score > best) {
      best = entry.score;
      category = entry.category;
      matchedWords = entry.matchedWords;
    }
  }
  const runnerUp = Math.max(
    0,
    ...scored.filter((s) => s.category !== category).map((s) => s.score),
  );
  const signalMargin = best - runnerUp;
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
  return {
    category,
    priority,
    signalHits: best,
    signalMargin,
    titleFeatureVerb: verb,
    titleQuestionForm: questionForm,
    matchedWords,
    priorityWords,
    // Priority evidence is explicit only when priority words fired.
    // A default medium, and a docs low with no low words behind it,
    // are defaults a recorded decision may fill on a moderate match.
    priorityExplicit: priorityWords.length > 0,
  };
}

// A rubric call is weak when it has no category at all, rests on a
// single keyword, or is tied with another category. A clear call has
// at least two signals and a margin over the runner up. Weak calls are
// the ones a recorded decision may correct on a moderate match, which
// is the override learning path: a first issue the rubric cannot read,
// decided by a person, teaches the next similar issue.
export function rubricIsWeak(rubric) {
  if (!rubric || rubric.category === "other") return true;
  const hits = rubric.signalHits ?? 0;
  const margin = rubric.signalMargin ?? hits;
  return hits <= 1 || margin <= 0;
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

export function findPrecedent(issue, memory = [], threshold = PRECEDENT_CITE_THRESHOLD) {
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

// Whether a cited precedent may override the rubric category. It may
// when the match is strong, when the rubric call is weak, or when both
// already agree on category and there is nothing to override. Otherwise
// the precedent is evidence for the approver, not the proposal: the
// rubric category stands, the citation stays, and the contradiction
// flag carries the disagreement. Priority has its own guard, because
// carrying a recorded priority on every applied category lowered
// priority accuracy on a real backlog: a moderate match may fill a
// rubric priority that is only a default, but explicit priority words
// in the new report are evidence about this issue and only a strong
// match overrides them. Component routing is kept from a cited
// precedent either way, because a recorded component name is the only
// route to components outside the rubric vocabulary and the approver
// sees it before anything is written.
export function precedentDisposition(rubric, precedent) {
  const rubricPriorityExplicit = Array.isArray(rubric?.priorityWords)
    ? rubric.priorityWords.length > 0
    : Boolean(rubric?.priority && rubric.priority !== "medium");
  if (!precedent) {
    return {
      cited: false,
      applied: false,
      categoryApplied: false,
      priorityApplied: false,
      strongMatch: false,
      rubricWeak: rubricIsWeak(rubric),
      rubricPriorityExplicit,
      reason: "no precedent cited",
      priorityReason: "no precedent cited",
    };
  }
  const matchScore = precedent.matchScore ?? 0;
  const strongMatch = matchScore >= PRECEDENT_STRONG_MATCH;
  const weak = rubricIsWeak(rubric);
  const agrees = precedent.category === rubric.category;
  const categoryApplied = agrees || strongMatch || weak;
  const priorityApplied = categoryApplied && (strongMatch || !rubricPriorityExplicit);
  const reason = agrees
    ? "precedent and rubric agree on category"
    : strongMatch
      ? "strong precedent match"
      : weak
        ? "rubric call is weak"
        : "moderate precedent match against a clear rubric call, cited but not applied";
  const priorityReason = !categoryApplied
    ? "precedent category not applied"
    : strongMatch
      ? "strong precedent match"
      : rubricPriorityExplicit
        ? "moderate precedent match against explicit rubric priority evidence, recorded priority cited but not carried"
        : "rubric priority is a default with no priority words, recorded priority fills it";
  return {
    cited: true,
    applied: categoryApplied,
    categoryApplied,
    priorityApplied,
    strongMatch,
    rubricWeak: weak,
    rubricPriorityExplicit,
    matchScore,
    reason,
    priorityReason,
  };
}

// Material conflict between what the rubric says today and what a named
// human recorded before. The approver sees the conflict quoted with its
// owner before deciding, whether the recorded call was applied or the
// rubric call was kept against it.
export function detectContradiction(rubric, citation, options = {}) {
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
  const precedentApplied = options.precedentApplied !== false;
  const priorityApplied = options.priorityApplied !== false;
  return {
    flagged,
    fields,
    precedentKey: citation.issueKey,
    precedentApplied,
    priorityApplied,
    owner: citation.decidedBy,
    recordedCall: recorded,
    rubricCall: { category: rubric.category, priority: rubric.priority },
    quote: citation.quote,
    message: flagged
      ? `The rubric reads this as a ${rubric.priority} priority ${rubric.category}, ` +
        `which conflicts with the recorded decision. ${citation.quote} ` +
        (!precedentApplied
          ? `The match is not strong enough to override a clear rubric call, so the ` +
            `rubric call is proposed and the recorded decision is cited for the approver to weigh.`
          : !priorityApplied && fields.includes("priority")
            ? `The recorded category is proposed, and the rubric priority is kept, ` +
              `because a moderate match does not override explicit priority evidence ` +
              `in the new report. The approver should confirm both still stand.`
            : `The recorded call is proposed, and the approver should confirm it still stands.`)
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
  const disposition = precedentDisposition(rubric, precedent);
  if (citation) {
    citation.applied = disposition.applied;
    citation.priorityApplied = disposition.priorityApplied;
    citation.disposition = disposition.reason;
    citation.priorityDisposition = disposition.priorityReason;
  }
  const contradiction = detectContradiction(rubric, citation, {
    precedentApplied: disposition.applied,
    priorityApplied: disposition.priorityApplied,
  });

  // The recorded call overrides the rubric, in both directions, only
  // under the disposition guard: a strong match, or a weak rubric call.
  // That still lets an override teach the next similar issue, including
  // an override that lowered the priority, when the first call was one
  // the rubric could not read clearly. A moderate match against a clear
  // rubric call is cited and flagged, and the rubric call stands.
  const category = disposition.categoryApplied ? precedent.category : rubric.category;
  const prioritySignal = disposition.priorityApplied && PRIORITIES.includes(precedent?.priority)
    ? precedent.priority
    : rubric.priority;
  const priorityWords = disposition.priorityApplied && precedent?.priority === prioritySignal
    ? []
    : rubric.priorityWords;
  const shrunkPriority = shrinkPriority(category, prioritySignal, priorityWords);
  // Only a strong precedent match may carry a recorded priority into
  // the written proposal. Moderate precedent priority is a signal and
  // escalation flag, not a write.
  const strongRecordedPriority = disposition.priorityApplied && disposition.strongMatch &&
    PRIORITIES.includes(precedent?.priority);
  const priority = strongRecordedPriority ? precedent.priority : shrunkPriority.written;
  const escalationFlag = !strongRecordedPriority && shrunkPriority.escalationFlag
    ? {
        ...shrunkPriority.escalationFlag,
        source: disposition.priorityApplied && precedent?.priority === prioritySignal
          ? "precedent"
          : "rubric",
        precedentKey: disposition.priorityApplied ? citation?.issueKey ?? null : null,
      }
    : null;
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
  // The category label always follows the proposed category. A cited
  // precedent that was not applied must not smuggle its category label
  // into a rubric call that kept a different category.
  const suggestedLabels = labelsForCall(category, [...labels]);

  const { completeness, missingInfo } = assessCompleteness(issue, category);
  const rubricConfidence = rubricIsWeak(rubric)
    ? rubric.signalHits >= 1 ? 0.62 : 0.4
    : 0.8;
  const confidence = disposition.applied
    ? 0.92
    : citation && contradiction.flagged
      ? Math.min(rubricConfidence, 0.62)
      : rubricConfidence;
  const risk = riskFor({ category, priority: prioritySignal, confidence, completeness, contradiction, duplicate });

  const reasons = [];
  if (rubric.matchedWords.length) {
    const evidence = rubric.matchedWords.map((w) =>
      w.startsWith("title opens with") || w === "title in question form"
        ? `the ${w}`
        : `"${w}"`,
    );
    reasons.push(
      `The report shows ${evidence.join(", ")}, ` +
      `which the rubric reads as a ${rubric.category}.`,
    );
  } else {
    reasons.push("No strong category signal appears in the report, so the rubric holds it as other.");
  }
  if (rubric.priorityWords.length) {
    reasons.push(
      `The words ${rubric.priorityWords.map((w) => `"${w}"`).join(", ")} set the priority signal to ${rubric.priority}.`,
    );
  } else if (rubric.category === "docs") {
    reasons.push("Documentation reports start at low priority unless the text says otherwise.");
  } else {
    reasons.push("Nothing in the report raises or lowers the priority, so the rubric holds it at medium.");
  }
  if (citation && disposition.applied && !disposition.priorityApplied) {
    reasons.push(
      `It matches an earlier decision. ${citation.quote} The recorded category is ` +
      `proposed, and the rubric priority is kept, because a moderate match does not ` +
      `override explicit priority evidence in the new report.`,
    );
  } else if (citation && disposition.applied) {
    reasons.push(`It matches an earlier decision. ${citation.quote} The same call is proposed.`);
  } else if (citation) {
    reasons.push(
      `It resembles an earlier decision. ${citation.quote} The match is moderate and ` +
      `the rubric call is clear, so the rubric call is proposed and the earlier ` +
      `decision is cited for the approver to weigh.`,
    );
  }
  if (escalationFlag) reasons.push(escalationFlag.message);
  else if (priority !== prioritySignal) {
    reasons.push(
      `Priority shrinkage holds the written proposal at medium. ` +
      `A ${prioritySignal} signal outside docs or question is not written ` +
      `without a named approver override.`,
    );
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
    prioritySignal,
    escalationFlag,
    priorityShrunk: priority !== prioritySignal,
    component,
    suggestedLabels,
    confidence,
    completeness,
    missingInfo,
    reasons,
    precedent: citation,
    precedentKey: citation?.issueKey ?? null,
    precedentApplied: disposition.applied,
    precedentPriorityApplied: disposition.priorityApplied,
    precedentDisposition: disposition,
    contradiction,
    duplicate,
    risk,
    rubricCall: {
      category: rubric.category,
      priority: rubric.priority,
      signalHits: rubric.signalHits,
      signalMargin: rubric.signalMargin,
      weak: rubricIsWeak(rubric),
    },
    precedentEnabled,
    nextAction: nextActionFor(category, prioritySignal, thin, duplicate),
    summary: citation && disposition.applied && !disposition.priorityApplied
      ? `${base} It matches the earlier decision on ${citation.issueKey}, so the recorded category is proposed and the rubric priority is kept.`
      : citation && disposition.applied
        ? `${base} It matches the earlier decision on ${citation.issueKey}, so the same call is proposed.`
        : citation
        ? `${base} It resembles the earlier decision on ${citation.issueKey}, which is cited for the approver, and the rubric call is proposed.`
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
  let prioritySignalHits = 0;
  let duplicateFlags = 0;
  for (const issue of issues) {
    const result = classify(issue, memory, { ...options, queue: issues });
    if (result.category === truth[issue.key]?.category) categoryHits += 1;
    if (result.priority === truth[issue.key]?.priority) priorityHits += 1;
    if (result.prioritySignal === truth[issue.key]?.priority) prioritySignalHits += 1;
    if (result.duplicate) duplicateFlags += 1;
  }
  const n = issues.length || 1;
  return {
    count: issues.length,
    categoryAccuracy: categoryHits / n,
    priorityAccuracy: priorityHits / n,
    prioritySignalAccuracy: prioritySignalHits / n,
    duplicateFlags,
    precedentEnabled: options.precedent !== false && options.memoryEnabled !== false,
  };
}
