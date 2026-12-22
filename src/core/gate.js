// Approval gate. No Jira write executes without a named human decision.
// A proposal is inert data until decide() is called by a person who is not
// the requester. Approvals, rejections and overrides all become decision
// memory, and every decision lands in an append only log with a receipt.

import {
  CATEGORIES,
  PRIORITIES,
  guardLabels,
  labelsForCall,
  unknownLabels,
} from "./triage.js";
import { assertNotFrozen, planApply } from "./apply.js";

export { TidyFrozenError } from "./apply.js";

const AGENT_REQUESTERS = new Set(["rovo", "tidy", "agent", "system"]);

export function isAgentIdentity(identity) {
  if (!identity) return false;
  const value = String(identity).trim().toLowerCase();
  return AGENT_REQUESTERS.has(value) || value.startsWith("rovo:") || value.startsWith("agent:");
}

function callFromClassification(classification) {
  return {
    category: classification.category,
    priority: classification.priority,
    component: classification.component,
    labels: guardLabels(classification.suggestedLabels ?? []),
  };
}

export function makeProposal(classification, requestedBy, options = {}) {
  if (!classification?.issueKey) throw new Error("A classification with an issue key is required");
  if (!requestedBy || !String(requestedBy).trim()) {
    throw new Error("A proposal needs a requester, even when the requester is the agent");
  }
  const proposedCall = callFromClassification(classification);
  return {
    id: options.id ?? `proposal:${classification.issueKey}`,
    issueKey: classification.issueKey,
    status: "pending",
    decision: null,
    requestedBy,
    requestedAt: options.at ?? null,
    proposedCall,
    finalCall: null,
    changes: { ...proposedCall },
    classification,
    contradiction: classification.contradiction ?? null,
    duplicate: classification.duplicate ?? null,
    risk: classification.risk ?? "medium",
    overridden: false,
    overrideFields: [],
    decidedBy: null,
    decidedAt: null,
    applyStatus: "not applied",
    appliedAt: null,
    deltaSummary: null,
  };
}

// A pending proposal must always carry the freshest classification. On a
// clean site both sample issues can be scanned before either is decided,
// so the second proposal is stored with the rubric call. After the first
// decision becomes memory, a rescan classifies it from precedent. Without
// this refresh the interface showed the precedent call while approval
// applied the stale stored call. Decided proposals are never refreshed.
export function refreshPendingProposal(proposal, classification, options = {}) {
  if (!proposal || proposal.status !== "pending") return proposal;
  if (!classification || classification.issueKey !== proposal.issueKey) return proposal;
  const proposedCall = callFromClassification(classification);
  return {
    ...proposal,
    classification,
    proposedCall,
    changes: { ...proposedCall },
    contradiction: classification.contradiction ?? null,
    duplicate: classification.duplicate ?? null,
    risk: classification.risk ?? proposal.risk ?? "medium",
    refreshedAt: options.at ?? new Date().toISOString(),
  };
}

function normaliseDecision(decision) {
  const value = String(decision ?? "").trim().toLowerCase();
  if (["approved", "approve", "approval"].includes(value)) return "approved";
  if (["rejected", "reject", "rejection"].includes(value)) return "rejected";
  if (["override", "overridden"].includes(value)) return "override";
  return null;
}

function validateOverride(override) {
  if (!override || typeof override !== "object") {
    throw new Error("An override needs the changed fields, for example a new priority");
  }
  const clean = {};
  if (override.category !== undefined) {
    if (!CATEGORIES.includes(override.category)) {
      throw new Error(`Unknown category ${override.category}. Use one of ${CATEGORIES.join(", ")}`);
    }
    clean.category = override.category;
  }
  if (override.priority !== undefined) {
    if (!PRIORITIES.includes(override.priority)) {
      throw new Error(`Unknown priority ${override.priority}. Use one of ${PRIORITIES.join(", ")}`);
    }
    clean.priority = override.priority;
  }
  if (override.component !== undefined) {
    if (!String(override.component).trim()) throw new Error("An override component cannot be blank");
    clean.component = String(override.component).trim();
  }
  if (override.labels !== undefined) {
    const unknown = unknownLabels(override.labels);
    if (unknown.length) {
      throw new Error(
        `Labels outside the vocabulary are never suggested or applied: ${unknown.join(", ")}`,
      );
    }
    clean.labels = guardLabels(override.labels);
  }
  const note = override.note ?? override.reason;
  if (note !== undefined && String(note).trim()) clean.note = String(note).trim();
  const fields = Object.keys(clean).filter((k) => k !== "note");
  if (!fields.length) {
    throw new Error("An override needs at least one changed field");
  }
  return clean;
}

function changedFields(proposed, final) {
  const fields = [];
  for (const field of ["category", "priority", "component"]) {
    if (final[field] !== proposed[field]) fields.push(field);
  }
  const a = [...(proposed.labels ?? [])].sort().join(",");
  const b = [...(final.labels ?? [])].sort().join(",");
  if (a !== b) fields.push("labels");
  return fields;
}

// decide(proposal, decision, decidedBy, atOrOptions)
// decision is approved, rejected or override. An override is an approval
// where the approver changed the call, recorded distinctly so memory
// learns the final call and the rates can count it.
// Options may carry settings for the freeze switch and override fields.
export function decide(proposal, decision, decidedBy, atOrOptions = {}) {
  const options = typeof atOrOptions === "string" ? { at: atOrOptions } : (atOrOptions ?? {});
  const at = options.at ?? new Date().toISOString();
  if (proposal.status !== "pending") {
    throw new Error(`Proposal ${proposal.id} is already ${proposal.status} and decisions are final`);
  }
  const kind = normaliseDecision(decision);
  if (!kind) throw new Error(`Unknown decision ${decision}`);
  if (!decidedBy || !String(decidedBy).trim()) {
    throw new Error("A named approver is required");
  }
  if (isAgentIdentity(decidedBy)) {
    throw new Error("The agent cannot approve its own proposal. A named human must decide");
  }
  if (String(decidedBy) === String(proposal.requestedBy)) {
    throw new Error("Self approval is blocked. The requester cannot approve their own proposal");
  }

  const overrideInput = options.override ?? (kind === "override" ? options.changes : null);
  const hasOverride = kind === "override" || (overrideInput && Object.keys(overrideInput).length > 0);
  if (kind === "rejected" && overrideInput) {
    throw new Error("A rejection cannot carry override fields. Reject, or override and approve");
  }
  // The freeze switch refuses writes. Approval and override lead to a
  // write, so both stop here. Rejection writes nothing to Jira and stays
  // available while frozen.
  if (kind !== "rejected") assertNotFrozen(options.settings);

  const proposedCall = proposal.proposedCall ?? callFromClassification(proposal.classification);
  let finalCall = { ...proposedCall, labels: [...(proposedCall.labels ?? [])] };
  let override = null;
  let overrideReason = null;
  if (hasOverride) {
    override = validateOverride(overrideInput ?? {});
    overrideReason = override.note ?? null;
    const { note, ...fields } = override;
    finalCall = { ...finalCall, ...fields };
  }
  // The decided category drives the labels that get written. An override
  // from other to bug must add the bug label even though the rubric call
  // suggested none, and a plain approval of a legacy proposal with no
  // labels still writes its category label.
  if (kind !== "rejected") {
    finalCall = { ...finalCall, labels: labelsForCall(finalCall.category, finalCall.labels) };
  }
  const overrideFields = changedFields(proposedCall, finalCall);
  const overridden = kind !== "rejected" && overrideFields.length > 0;
  if (kind === "override" && !overridden) {
    throw new Error("That override changes nothing. Approve as proposed, or change a field");
  }

  const status = kind === "rejected" ? "rejected" : "approved";
  return {
    ...proposal,
    status,
    decision: kind === "rejected" ? "rejected" : overridden ? "override" : "approved",
    proposedCall,
    finalCall: kind === "rejected" ? null : finalCall,
    changes: kind === "rejected" ? { ...proposedCall } : { ...finalCall },
    override: overridden ? override : null,
    overrideReason: overridden ? overrideReason : null,
    overridden,
    overrideFields,
    decidedBy,
    decidedAt: at,
    applyStatus: kind === "rejected" ? "not applied" : "awaiting apply",
  };
}

// Only an approved proposal yields write instructions for the Jira adapter.
// With live state supplied this returns the idempotent delta plan from
// apply.js. Without it, it returns the plain target call for previews.
export function writePlan(proposal, current = null, options = {}) {
  if (!proposal || proposal.status !== "approved") return null;
  if (current) return planApply(current, proposal, options);
  const final = proposal.finalCall ?? proposal.changes;
  return {
    issueKey: proposal.issueKey,
    proposalId: proposal.id,
    addLabels: guardLabels(final.labels ?? []),
    setPriority: final.priority,
    setComponent: final.component === "unassigned" ? null : final.component,
    comment:
      `Tidy triage approved by ${proposal.decidedByName ?? "a named approver"}. ` +
      `${proposal.classification.summary} Next step: ${proposal.classification.nextAction}.`,
  };
}

// Memory stores the final applied call next to what was proposed, so
// precedent matching learns an override rather than repeating the rubric
// call the approver corrected. The issue text is kept for matching.
export function toMemoryRecord(proposal, options = {}) {
  const proposed = proposal.proposedCall ?? callFromClassification(proposal.classification);
  const final = proposal.finalCall ?? proposed;
  return {
    issueKey: proposal.issueKey,
    proposalId: proposal.id,
    title: proposal.classification.issueSummary ?? "",
    summary: proposal.classification.issueSummary ?? proposal.classification.summary,
    description: proposal.classification.issueDescription ?? "",
    category: final.category,
    priority: final.priority,
    component: final.component,
    labels: guardLabels(final.labels ?? []),
    proposedCall: proposed,
    finalCall: final,
    decision: proposal.decision ?? proposal.status,
    status: proposal.status,
    overridden: Boolean(proposal.overridden),
    overrideFields: proposal.overrideFields ?? [],
    overrideReason: proposal.overrideReason ?? proposal.override?.note ?? null,
    requestedBy: proposal.requestedBy,
    decidedBy: proposal.decidedBy,
    decidedByName: proposal.decidedByName ?? null,
    actorName: proposal.decidedByName ?? null,
    decidedAt: proposal.decidedAt,
    appliedAt: options.appliedAt ?? proposal.appliedAt ?? null,
    deltaSummary: options.deltaSummary ?? proposal.deltaSummary ?? null,
  };
}

// One append only log entry per decision or apply attempt. Entries are
// never edited in place; a retry after a held write appends a new entry.
export function makeDecisionLogEntry(proposal, options = {}) {
  return {
    proposalId: proposal.id,
    issueKey: proposal.issueKey,
    decision: options.decision ?? proposal.decision ?? proposal.status,
    requestedBy: proposal.requestedBy,
    decidedBy: proposal.decidedBy,
    decidedByName: proposal.decidedByName ?? null,
    actorName: proposal.decidedByName ?? null,
    decidedAt: proposal.decidedAt,
    loggedAt: options.at ?? new Date().toISOString(),
    overridden: Boolean(proposal.overridden),
    overrideFields: proposal.overrideFields ?? [],
    overrideReason: proposal.overrideReason ?? proposal.override?.note ?? null,
    precedentKey: proposal.classification?.precedent?.issueKey ?? proposal.classification?.precedentKey ?? null,
    proposedCall: proposal.proposedCall ?? null,
    finalCall: proposal.finalCall ?? null,
    contradictionFlagged: Boolean(proposal.contradiction?.flagged),
    duplicateOf: proposal.duplicate?.issueKey ?? null,
    risk: proposal.risk ?? null,
    applyStatus: options.applyStatus ?? proposal.applyStatus ?? null,
    appliedDeltaSummary: options.deltaSummary ?? proposal.deltaSummary ?? "",
    alreadyApplied: Boolean(options.alreadyApplied),
    heldReason: options.heldReason ?? null,
    notes: options.notes ?? [],
  };
}

export function appendDecisionLog(log, entry) {
  return [...(log ?? []), entry];
}

// Agreement and override rates over memory records or log entries. Rates
// are null when nothing has been decided yet, never an invented number.
export function agreementStats(records = []) {
  const kindOf = (r) => {
    const value = String(r?.decision ?? r?.status ?? "").trim().toLowerCase();
    if (["override", "overridden"].includes(value) || r?.overridden) return "override";
    if (["approved", "approve"].includes(value)) return "approved";
    if (["rejected", "reject"].includes(value)) return "rejected";
    return null;
  };
  // The append only log can hold a held entry and a later applied entry
  // for one proposal. Count each proposal once, by its latest entry.
  const byProposal = new Map();
  const unkeyed = [];
  for (const record of records ?? []) {
    if (!kindOf(record)) continue;
    const key = record.proposalId ?? null;
    if (key) byProposal.set(key, record);
    else unkeyed.push(record);
  }
  const decided = [...byProposal.values(), ...unkeyed];
  const overridden = decided.filter((r) => kindOf(r) === "override").length;
  const rejected = decided.filter((r) => kindOf(r) === "rejected").length;
  const approvedPlain = decided.length - overridden - rejected;
  const approvals = approvedPlain + overridden;
  return {
    total: decided.length,
    approved: approvedPlain,
    overridden,
    rejected,
    approvals,
    agreementRate: approvals ? round3(approvedPlain / approvals) : null,
    overrideRate: approvals ? round3(overridden / approvals) : null,
    rejectionRate: decided.length ? round3(rejected / decided.length) : null,
  };
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}
