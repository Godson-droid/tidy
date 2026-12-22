// Executor side of the gate. Pure functions only: the Forge adapter reads
// the live issue, hands the state here, and executes exactly the delta
// this module returns. Nothing here talks to Jira.
//
// Three protections live here. The freeze switch refuses writes. The
// executor derives the verdict again from the live issue and holds the
// write if the issue drifted since approval. The apply planner is
// idempotent: a receipt marker on the issue makes a second apply empty.

import { classify, guardLabels, labelsForCall, nextActionFor, priorityDistance } from "./triage.js";

export const PRIORITY_TO_JIRA = {
  critical: "Highest",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const JIRA_TO_PRIORITY = Object.fromEntries(
  Object.entries(PRIORITY_TO_JIRA).map(([internal, jira]) => [jira.toLowerCase(), internal]),
);

// The legacy five level Jira scheme still used by long lived projects:
// Blocker, Critical, Major, Minor, Trivial. Tidy has four internal
// levels, so the mapping is ordinal and lossy at the bottom: Blocker
// is critical, Critical is high, Major is medium, and Minor and
// Trivial both read as low. Writing back into a legacy project, low
// becomes Minor, never Trivial, because the internal call cannot tell
// the two apart and Minor is the safer of the pair to assert. Reading
// a legacy name and writing the same internal level back is stable,
// which is what keeps the apply planner idempotent on those projects.
export const PRIORITY_TO_LEGACY_JIRA = {
  critical: "Blocker",
  high: "Critical",
  medium: "Major",
  low: "Minor",
};

export const LEGACY_JIRA_TO_PRIORITY = {
  blocker: "critical",
  critical: "high",
  major: "medium",
  minor: "low",
  trivial: "low",
};

const LEGACY_JIRA_NAMES = new Set(Object.values(PRIORITY_TO_LEGACY_JIRA).concat("Trivial"));
const MODERN_JIRA_NAMES = new Set(Object.values(PRIORITY_TO_JIRA));

// Which scheme a live Jira priority name belongs to. Exact display
// names decide first, because Critical the legacy Jira name and
// critical the internal name are the same word with different levels.
// The Jira API returns display names, so an exact Critical is legacy
// high, while a lower case critical is the internal name passing
// through. Blocker, Major, Minor and Trivial have no internal meaning,
// so they read as legacy in any case.
export function prioritySchemeFor(jiraName) {
  if (!jiraName) return null;
  const name = String(jiraName).trim();
  if (LEGACY_JIRA_NAMES.has(name)) return "legacy";
  if (MODERN_JIRA_NAMES.has(name)) return "modern";
  const lower = name.toLowerCase();
  if (["blocker", "major", "minor", "trivial"].includes(lower)) return "legacy";
  if (JIRA_TO_PRIORITY[lower]) return "modern";
  return null;
}

function schemeOf(schemeOrOptions) {
  if (typeof schemeOrOptions === "string") return schemeOrOptions;
  return schemeOrOptions?.priorityScheme ?? schemeOrOptions?.scheme ?? null;
}

export function mapPriority(priority, schemeOrOptions = null) {
  const table = schemeOf(schemeOrOptions) === "legacy"
    ? PRIORITY_TO_LEGACY_JIRA
    : PRIORITY_TO_JIRA;
  return table[priority] ?? null;
}

// Resolve an internal priority against the priorities Jira actually
// allows on this issue, from editmeta allowedValues [{id, name}].
// Guessing the scheme from the current name fails on custom schemes:
// a site whose top priority is called Critical has no Minor, so
// writing low as "Minor" is rejected 400 "Specify the Priority
// (id or name) in the string format". The allowed list is the only
// authoritative name set, so pick from it by severity rank. Ranks:
// Highest/Blocker 0, High 1, Medium/Major 2, Low/Minor 3,
// Lowest/Trivial 4. Critical is rank 1 only beside Blocker (legacy);
// alone it is the top of a custom scheme, rank 0. Unknown custom
// names fall back to list position, which Jira returns in severity
// order. Returns {id, name} exactly as Jira spells them, or null.
const PRIORITY_RANKS = {
  highest: 0, blocker: 0, urgent: 0,
  high: 1,
  medium: 2, major: 2, normal: 2,
  low: 3, minor: 3,
  lowest: 4, trivial: 4,
};
const INTERNAL_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

export function resolvePriorityValue(priority, allowedValues) {
  const allowed = (allowedValues ?? [])
    .map((v) => (typeof v === "string" ? { name: v } : v))
    .filter((v) => v?.name);
  const target = INTERNAL_RANK[priority];
  if (!allowed.length || target === undefined) return null;
  const names = allowed.map((v) => String(v.name).trim().toLowerCase());
  const rankOf = (name, index) => {
    if (name === "critical") return names.includes("blocker") ? 1 : 0;
    if (name in PRIORITY_RANKS) return PRIORITY_RANKS[name];
    // Unknown name: scale its position onto the 0..4 rank range.
    return allowed.length > 1 ? (index / (allowed.length - 1)) * 4 : 2;
  };
  let best = null;
  allowed.forEach((value, index) => {
    const distance = Math.abs(rankOf(names[index], index) - target);
    if (!best || distance < best.distance) best = { value, distance };
  });
  return { id: best.value.id != null ? String(best.value.id) : null, name: String(best.value.name) };
}

export function unmapPriority(jiraName) {
  if (!jiraName) return null;
  const name = String(jiraName).trim();
  if (LEGACY_JIRA_NAMES.has(name)) return LEGACY_JIRA_TO_PRIORITY[name.toLowerCase()];
  const lower = name.toLowerCase();
  if (["blocker", "major", "minor", "trivial"].includes(lower)) {
    return LEGACY_JIRA_TO_PRIORITY[lower];
  }
  if (JIRA_TO_PRIORITY[lower]) return JIRA_TO_PRIORITY[lower];
  if (PRIORITY_TO_JIRA[lower]) return lower;
  return null;
}

export class TidyFrozenError extends Error {
  constructor(settings) {
    const by = settings?.frozenBy ? ` by ${settings.frozenBy}` : "";
    const reason = settings?.reason ? ` Reason given: ${settings.reason}` : "";
    super(`Tidy writes are frozen${by}, so no change was written to Jira.${reason}`);
    this.name = "TidyFrozenError";
    this.code = "TIDY_FROZEN";
    this.settings = settings ?? null;
  }
}

export function defaultSettings() {
  return { frozen: false, frozenBy: null, frozenAt: null, reason: null };
}

export function normaliseSettings(settings) {
  return { ...defaultSettings(), ...(settings ?? {}), frozen: Boolean(settings?.frozen) };
}

export function isFrozen(settings) {
  return Boolean(settings?.frozen);
}

export function assertNotFrozen(settings) {
  if (isFrozen(settings)) throw new TidyFrozenError(normaliseSettings(settings));
  return true;
}

// Pure freeze toggle. The adapter persists the returned object and is
// responsible for only calling this with a named human account.
export function setFreeze(settings, { frozen, by, at = new Date().toISOString(), reason = null } = {}) {
  if (!by || !String(by).trim()) {
    throw new Error("A named person is required to change the freeze switch");
  }
  if (frozen) {
    return { frozen: true, frozenBy: by, frozenAt: at, reason: reason ?? null };
  }
  return {
    frozen: false,
    frozenBy: null,
    frozenAt: null,
    reason: null,
    unfrozenBy: by,
    unfrozenAt: at,
  };
}

export function receiptMarker(proposalId) {
  return `tidy:receipt:${proposalId}`;
}

export function hasReceipt(current, proposalId) {
  const marker = receiptMarker(proposalId);
  if ((current?.receiptMarkers ?? []).includes(marker)) return true;
  if ((current?.receiptMarkers ?? []).includes(proposalId)) return true;
  const comments = current?.comments ?? [];
  return comments.some((comment) => {
    const text = typeof comment === "string" ? comment : comment?.body ?? comment?.text ?? "";
    return String(text).includes(marker);
  });
}

export function receiptComment(proposal, deltaSummary, notes = []) {
  const who = proposal.decidedByName ?? (/^[0-9a-f: -]{20,}$/i.test(String(proposal.decidedBy??"")) ? "a named approver" : (proposal.decidedBy ?? "a named approver"));
  const verb = proposal.overridden ? "approved with an override" : "approved";
  // The receipt states the decided call. The classification summary holds
  // the rubric call, which an override deliberately corrected and a
  // precedent approval deliberately superseded, so it must never be the
  // headline of the receipt.
  const final = finalCallOf(proposal);
  const component = final.component && final.component !== "unassigned"
    ? ` for ${final.component}` : "";
  const precedent = proposal.classification?.precedent;
  const reason = proposal.overrideReason ?? proposal.override?.note ?? null;
  const parts = [
    `Tidy triage ${verb} by ${who}.`,
    `Final call: ${final.priority} priority ${final.category}${component}.`,
    precedent?.quote && !proposal.overridden ? `Precedent: ${precedent.quote}` : "",
    reason ? `Override reason: ${reason}.` : "",
    deltaSummary ? `Applied: ${deltaSummary}.` : "The issue already matched the approved call, so no field changed.",
    ...(notes ?? []),
    `Next step: ${nextActionFor(final.category, final.priority, false, proposal.classification?.duplicate ?? null)}.`,
    receiptMarker(proposal.id),
  ];
  return parts.filter(Boolean).join(" ");
}

// The planned delta is not the applied delta. Jira can reject one field
// with 400, for example priority when it is not on the project screen,
// while labels and components land. The receipt and decision log must
// therefore be built from the fields that actually landed, never from
// the plan alone, or the receipt claims a priority that is not on the
// issue.
export function appliedDeltaSummary(plan, skippedFields = []) {
  const skipped = new Set(skippedFields ?? []);
  const parts = [];
  if (plan?.addLabels?.length && !skipped.has("labels")) {
    parts.push(`labels added ${plan.addLabels.join(", ")}`);
  }
  if (plan?.setPriority && !skipped.has("priority")) {
    parts.push(`priority set to ${plan.setPriorityName ?? plan.setPriority}`);
  }
  if (plan?.setComponent && !skipped.has("components")) {
    parts.push(`component set to ${plan.setComponent}`);
  }
  if (!parts.length && skipped.size) {
    return `no field changed; Jira rejected ${[...skipped].join(", ")}`;
  }
  return parts.join("; ");
}

export function receiptForOutcome(proposal, plan, { skippedFields = [], notes = [] } = {}) {
  const deltaSummary = appliedDeltaSummary(plan, skippedFields);
  return {
    deltaSummary,
    comment: receiptComment(proposal, deltaSummary, notes),
  };
}

function finalCallOf(proposal) {
  const call = proposal.finalCall ?? {
    category: proposal.changes?.category ?? proposal.classification?.category,
    priority: proposal.changes?.priority ?? proposal.classification?.priority,
    component: proposal.changes?.component ?? proposal.classification?.component,
    labels: proposal.changes?.labels ?? proposal.classification?.suggestedLabels ?? [],
  };
  return { ...call, labels: labelsForCall(call.category, call.labels ?? []) };
}

// Delta between the live issue state and a target call. Labels merge and
// never replace. A component that does not exist on the project is skipped
// with a note instead of failing the whole write.
export function planDelta(current, target, options = {}) {
  const currentLabels = current?.labels ?? [];
  const wantedLabels = guardLabels(target.labels ?? []);
  const addLabels = wantedLabels.filter((l) => !currentLabels.includes(l));
  const mergedLabels = [...new Set([...currentLabels, ...addLabels])];

  const currentPriority = unmapPriority(current?.priority) ?? current?.priority ?? null;
  const setPriority = target.priority && target.priority !== currentPriority
    ? target.priority
    : null;
  // Write the priority name in the scheme the project already uses, as
  // shown by the live issue, unless the caller names the scheme. A
  // legacy project has no Highest to write, and a modern project has
  // no Blocker.
  const priorityScheme = schemeOf(options)
    ?? current?.priorityScheme
    ?? prioritySchemeFor(current?.priority)
    ?? "modern";
  const setPriorityName = setPriority ? mapPriority(setPriority, priorityScheme) : null;

  const currentComponents = current?.components ?? (current?.component ? [current.component] : []);
  const projectComponents = options.projectComponents ?? current?.projectComponents ?? null;
  let setComponent = null;
  let skippedComponent = null;
  const wantedComponent = target.component && target.component !== "unassigned"
    ? target.component
    : null;
  if (wantedComponent && !currentComponents.includes(wantedComponent)) {
    if (projectComponents && !projectComponents.includes(wantedComponent)) {
      skippedComponent = wantedComponent;
    } else if (!projectComponents && options.requireKnownComponent) {
      skippedComponent = wantedComponent;
    } else {
      setComponent = wantedComponent;
    }
  }
  const mergedComponents = setComponent
    ? [...new Set([...currentComponents, setComponent])]
    : currentComponents;

  const notes = [];
  if (skippedComponent) {
    const tag = `component-${String(skippedComponent).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    if (!mergedLabels.includes(tag)) { mergedLabels.push(tag); addLabels.push(tag); }
    notes.push(
      `Component ${skippedComponent} does not exist on this project, so it is shown as label ${tag} on the issue instead.`,
    );
  }
  const summaryParts = [];
  if (addLabels.length) summaryParts.push(`labels added ${addLabels.join(", ")}`);
  if (setPriority) summaryParts.push(`priority set to ${setPriorityName ?? setPriority}`);
  if (setComponent) summaryParts.push(`component set to ${setComponent}`);

  return {
    addLabels,
    mergedLabels,
    setPriority,
    setPriorityName,
    priorityScheme,
    setComponent,
    mergedComponents,
    skippedComponent,
    notes,
    isEmpty: summaryParts.length === 0,
    summary: summaryParts.join("; "),
  };
}

// Preview for the issue panel: what approving this call would change on
// the issue as it stands right now. Read only, no receipt logic.
export function previewWrites(current, classificationOrProposal, options = {}) {
  const target = classificationOrProposal?.changes || classificationOrProposal?.finalCall
    ? finalCallOf(classificationOrProposal)
    : {
        category: classificationOrProposal?.category,
        priority: classificationOrProposal?.priority,
        component: classificationOrProposal?.component,
        labels: classificationOrProposal?.suggestedLabels ?? [],
      };
  return planDelta(current, target, options);
}

// Idempotent apply planner. Given the live issue state and an approved
// proposal, produce only the delta writes. If the receipt marker for this
// proposal already sits on the issue, the plan is empty and the caller
// writes nothing at all.
export function planApply(current, proposal, options = {}) {
  assertNotFrozen(options.settings);
  if (!proposal || !["approved", "overridden"].includes(proposal.status)) {
    throw new Error("Only an approved proposal can be applied");
  }
  if (hasReceipt(current, proposal.id)) {
    return {
      issueKey: proposal.issueKey,
      proposalId: proposal.id,
      alreadyApplied: true,
      writes: [],
      addLabels: [],
      mergedLabels: current?.labels ?? [],
      setPriority: null,
      setPriorityName: null,
      setComponent: null,
      mergedComponents: current?.components ?? [],
      skippedComponent: null,
      notes: ["This proposal was already applied, so nothing was written again."],
      comment: null,
      deltaSummary: "",
      isEmpty: true,
    };
  }
  const delta = planDelta(current, finalCallOf(proposal), options);
  const comment = receiptComment(proposal, delta.summary, delta.notes);
  const writes = [];
  if (delta.addLabels.length) writes.push({ type: "labels", add: delta.addLabels, merged: delta.mergedLabels });
  if (delta.setPriority) writes.push({ type: "priority", set: delta.setPriority, jiraName: delta.setPriorityName });
  if (delta.setComponent) writes.push({ type: "component", set: delta.setComponent, merged: delta.mergedComponents });
  writes.push({ type: "comment", text: comment, marker: receiptMarker(proposal.id) });
  return {
    issueKey: proposal.issueKey,
    proposalId: proposal.id,
    alreadyApplied: false,
    writes,
    ...delta,
    comment,
    deltaSummary: delta.summary,
  };
}

// Executor check. Derive the verdict again from the live issue text and
// compare it with the rubric call that was approved. The comparison uses
// the rubric on both sides, so an approver override, which deliberately
// differs from the rubric, never trips the hold by itself. A category
// change or any priority change since approval holds the write.
export function checkExecutorDrift(liveIssue, proposal, options = {}) {
  const baselineRaw = proposal?.classification?.rubricCall ?? {
    category: proposal?.classification?.category,
    priority: proposal?.classification?.priority,
  };
  const baseline = {
    category: baselineRaw.category,
    priority: baselineRaw.priority,
  };
  const live = classify(liveIssue, [], { precedent: false });
  const liveCall = { category: live.category, priority: live.prioritySignal ?? live.priority };
  const fields = [];
  if (baseline.category && liveCall.category !== baseline.category) fields.push("category");
  if (baseline.priority && liveCall.priority !== baseline.priority) fields.push("priority");
  const held = fields.length > 0;
  return {
    held,
    ok: !held,
    fields,
    approvedCall: baseline,
    finalCall: finalCallOf(proposal ?? {}),
    liveCall,
    priorityDistance: priorityDistance(baseline.priority, liveCall.priority),
    reason: held
      ? `The issue changed since approval. It now reads as a ${liveCall.priority} ` +
        `priority ${liveCall.category}, where the approved call was a ` +
        `${baseline.priority} priority ${baseline.category}. The write was held ` +
        `so a person can look again.`
      : null,
    live,
  };
}

export const rederiveVerdict = checkExecutorDrift;
