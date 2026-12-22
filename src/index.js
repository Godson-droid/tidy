// Forge entry points. Thin adapters over the pure core in src/core.
// Reads run as the signed in user. Writes run only from an approved
// proposal, after the freeze check, the self approval check, the executor
// drift check and the idempotent delta planner have all had their say.
// Deterministic code decides; the Rovo agent only proposes.

import ResolverImport from "@forge/resolver";
import api, { route, privacy } from "@forge/api";

// The resolver package ships CommonJS. Unwrap its default export so the
// class resolves the same under the Forge bundler and plain Node.
const Resolver = ResolverImport.default ?? ResolverImport;
import { kvs } from "@forge/kvs";
import { classify, scan } from "./core/triage.js";
import {
  planDemoSeed,
  demoLoopGuide,
  DEMO_ISSUES,
  DEMO_SEED_LABEL,
} from "./core/demo-seed.js";
import { buildLinkedContext } from "./core/context.js";
import {
  makeProposal,
  decide,
  toMemoryRecord,
  makeDecisionLogEntry,
  appendDecisionLog,
  refreshPendingProposal,
  agreementStats,
} from "./core/gate.js";
import {
  planApply,
  previewWrites,
  checkExecutorDrift,
  normaliseSettings,
  setFreeze as setFreezeCore,
  assertNotFrozen,
  mapPriority,
  resolvePriorityValue,
  receiptForOutcome,
} from "./core/apply.js";
import { collectPersonalDataAccounts, eraseStoredNames } from "./core/privacy.js";

const MEMORY_KEY = "tidy:decision-memory";
const PROPOSALS_KEY = "tidy:proposals";
const LOG_KEY = "tidy:decision-log";
const SETTINGS_KEY = "tidy:settings";

const KVS_TIMEOUT_MS = 8000;
async function kvsGet(key, fallback) {
  let timer;
  try {
    return await Promise.race([
      kvs.get(key),
      new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), KVS_TIMEOUT_MS); }),
    ]) ?? fallback;
  } catch { return fallback; } finally { clearTimeout(timer); }
}
async function loadMemory() { return kvsGet(MEMORY_KEY, []); }
async function loadProposals() { return kvsGet(PROPOSALS_KEY, {}); }
async function loadLog() { return kvsGet(LOG_KEY, []); }
async function loadSettings() { return normaliseSettings(await kvsGet(SETTINGS_KEY, null)); }
async function rememberProjectKey(projectKey) {
  if (!projectKey) return;
  try { await kvs.set("tidy:last-project-key", projectKey); } catch {}
}

function flattenDescription(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  const parts = [];
  const walk = (n) => {
    if (n?.type === "text") parts.push(n.text);
    for (const child of n?.content ?? []) walk(child);
  };
  walk(node);
  return parts.join(" ");
}

function normaliseIssue(issue) {
  const fields = issue.fields ?? {};
  return {
    key: issue.key,
    summary: fields.summary ?? "",
    description: flattenDescription(fields.description),
    labels: fields.labels ?? [],
    priority: fields.priority?.name ?? null,
    components: (fields.components ?? []).map((c) => c.name),
    status: fields.status?.name ?? "",
    created: fields.created ?? "",
    reporter: fields.reporter?.accountId ?? null,
    reporterName: fields.reporter?.displayName ?? null,
    projectKey: fields.project?.key ?? String(issue.key ?? "").split("-")[0],
    comments: (fields.comment?.comments ?? []).map((c) => flattenDescription(c.body)),
    // Raw link bearing fields for the linked context panel. These stay
    // server side; only the built context list reaches the interface.
    issueLinks: fields.issuelinks ?? [],
    parent: fields.parent ?? null,
    subtasks: fields.subtasks ?? [],
    descriptionNode: fields.description ?? null,
    commentNodes: (fields.comment?.comments ?? []).map((c) => c.body),
  };
}

export function jqlForProject(projectKey) {
  // Raw JQL only. The Forge route template encodes interpolated values
  // itself, so pre-encoding here double encodes spaces and operators and
  // Jira rejects the search. That was the clean site failure.
  return `project = ${projectKey} AND statusCategory != Done ORDER BY created DESC`;
}

async function fetchIssues(projectKey) {
  const jql = jqlForProject(projectKey);
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=50&fields=summary,description,labels,priority,components,status,created,reporter,project,issuelinks,parent,subtasks`);
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = (body.errorMessages ?? []).join(" ") || body.message || "";
    } catch { /* status alone still reported */ }
    throw new Error(`Jira search failed with ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  const body = await response.json();
  return (body.issues ?? []).map(normaliseIssue);
}

async function fetchIssue(issueKey) {
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,priority,components,status,created,reporter,project,comment,issuelinks,parent,subtasks`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Jira issue read failed with ${response.status}`);
  return normaliseIssue(await response.json());
}

// Remote links are where Jira records a linked Confluence page on the
// issue. Reading them needs only the existing read:jira-work scope.
// A failure here never fails triage: the panel shows issue and
// description links and says remote links could not be read.
async function fetchRemoteLinks(issueKey) {
  try {
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/issue/${issueKey}/remotelink`);
    if (!response.ok) return { links: [], unavailable: true };
    const body = await response.json();
    return { links: Array.isArray(body) ? body : [], unavailable: false };
  } catch {
    return { links: [], unavailable: true };
  }
}

export function linkedContextFromIssue(issue, remote = null) {
  return buildLinkedContext({
    issueKey: issue.key,
    issueLinks: issue.issueLinks,
    parent: issue.parent,
    subtasks: issue.subtasks,
    remoteLinks: remote?.links ?? [],
    description: issue.descriptionNode,
    comments: issue.commentNodes,
    remoteLinksChecked: remote !== null,
    remoteLinksUnavailable: Boolean(remote?.unavailable),
  });
}

export async function getLinkedContext(payload, context) {
  const issueKey = validIssueKey(payload, context);
  if (!issueKey) return { error: "Give a valid Jira issue key, for example APP-123." };
  const issue = await fetchIssue(issueKey);
  if (!issue) return { error: `Issue ${issueKey} was not found.` };
  const remote = await fetchRemoteLinks(issueKey);
  return {
    issueKey,
    linkedContext: linkedContextFromIssue(issue, remote),
    readOnly: true,
    writesToJira: false,
  };
}

// Null means the component list could not be read. The planner then skips
// the component write with a note rather than guessing it exists.
async function fetchUserName(accountId) {
  if (!accountId || accountId === "rovo") return null;
  try {
    const r = await api.asUser().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
    if (!r.ok) return null;
    const b = await r.json();
    return b.displayName ?? null;
  } catch { return null; }
}
async function fetchProjectComponents(projectKey) {
  try {
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/project/${projectKey}/components`);
    if (!response.ok) return null;
    const body = await response.json();
    return (Array.isArray(body) ? body : []).map((c) => c.name);
  } catch {
    return null;
  }
}

export function validProjectKey(payload) {
  const projectKey = String(payload?.projectKey ?? "").trim().toUpperCase();
  return /^[A-Z][A-Z0-9_]+$/.test(projectKey) ? projectKey : null;
}

export function validIssueKey(payload, context) {
  const raw =
    payload?.issueKey ??
    context?.extension?.issue?.key ??
    context?.extension?.issueKey ??
    "";
  const issueKey = String(raw).trim().toUpperCase();
  return /^[A-Z][A-Z0-9_]+-\d+$/.test(issueKey) ? issueKey : null;
}

function pendingProposals(proposals) {
  return Object.values(proposals).filter((p) => p.status === "pending");
}

// A stored proposal as the approval queue renders it. The classification
// is flattened beside the proposal identity, and requestedBy is carried
// exactly as stored: loading the waiting queue must never re-request a
// proposal as the viewer, or the original requester is lost and the
// viewer becomes self blocked on a call they only came to decide.
export function proposalView(proposal) {
  const { linkedContext, description, ...classification } = proposal.classification ?? {};
  return {
    ...classification,
    proposalId: proposal.id,
    issueKey: proposal.issueKey,
    status: proposal.status,
    requestedBy: proposal.requestedBy,
    requestedAt: proposal.requestedAt ?? null,
    summary: classification.issueSummary || classification.summary || "",
    verdict: classification.summary ?? null,
    proposedCall: proposal.proposedCall ?? null,
  };
}

// Every proposal still waiting for a decision, oldest request first, in
// queue shape. This is what another approver loads on open, server side,
// with no scan and no re-request in their name.
export function waitingProposals(proposals) {
  return pendingProposals(proposals ?? {})
    .sort((a, b) => String(a.requestedAt ?? "").localeCompare(String(b.requestedAt ?? "")))
    .map(proposalView);
}

function latestProposalFor(proposals, issueKey) {
  const matches = Object.values(proposals).filter((p) => p.issueKey === issueKey);
  matches.sort((a, b) => String(b.requestedAt ?? "").localeCompare(String(a.requestedAt ?? "")));
  return matches[0] ?? null;
}

export function requesterForContext(context) {
  return context?.accountId ?? "rovo";
}

// A scan proposes. Each fresh classification gets a stored pending
// proposal, reused on rescan, so the interface approve action always
// decides a real proposal and nothing is written before that decision.
// Shared by the queue scan and the one press demo so the two paths can
// never store proposals differently.
async function storeScanProposals(result, issues, context, proposals) {
  const byKey = new Map(issues.map((i) => [i.key, i]));
  let proposalsChanged = false;
  let proposalsCreated = 0;
  let proposalsReused = 0;
  let proposalsRefreshed = 0;
  const enriched = result.proposals.map((classification) => {
    let proposal = pendingProposals(proposals).find(
      (p) => p.issueKey === classification.issueKey,
    );
    if (!proposal) {
      proposal = makeProposal(classification, requesterForContext(context), {
        at: new Date().toISOString(),
      });
      proposals[proposal.id] = proposal;
      proposalsChanged = true;
      proposalsCreated += 1;
    } else {
      // Refresh the stored pending proposal with the fresh classification.
      // Memory may have changed since it was stored, and approval must
      // apply the call the interface is showing, never a stale one.
      const refreshed = refreshPendingProposal(proposal, classification);
      if (JSON.stringify(refreshed.proposedCall) !== JSON.stringify(proposal.proposedCall)
        || refreshed.classification?.precedentKey !== proposal.classification?.precedentKey) {
        proposalsRefreshed += 1;
      }
      // The stored requester stands. A rescan by another person refreshes
      // the classification only; it never re-requests the proposal in the
      // viewer's name, so the self approval check keeps judging the
      // person who actually asked for the call.
      proposal = refreshed;
      proposals[proposal.id] = proposal;
      proposalsChanged = true;
      proposalsReused += 1;
    }
    const issue = byKey.get(classification.issueKey) ?? {};
    return {
      ...classification,
      proposalId: proposal.id,
      requestedBy: proposal.requestedBy,
      summary: classification.issueSummary || issue.summary || "",
      verdict: classification.summary,
      owner: issue.reporterName ?? null,
      // Issue and description links only in a scan. Remote links, where
      // a Confluence page is recorded, load lazily for the selected
      // issue so a fifty issue scan stays one search call.
      linkedContext: issue.key ? linkedContextFromIssue(issue) : null,
      current: {
        labels: issue.labels ?? [],
        priority: issue.priority ?? null,
        components: issue.components ?? [],
        status: issue.status ?? "",
      },
    };
  });
  if (proposalsChanged) await kvs.set(PROPOSALS_KEY, proposals);
  return { enriched, proposalsCreated, proposalsReused, proposalsRefreshed };
}

export async function scanQueue(payload, context) {
  const projectKey = validProjectKey(payload);
  if (!projectKey) {
    return { error: "Give a valid Jira project key, for example APP." };
  }
  const [issues, memory, settings, proposals, log] = await Promise.all([
    fetchIssues(projectKey),
    loadMemory(),
    loadSettings(),
    loadProposals(),
    loadLog(),
  ]);
  const result = scan(issues, memory, { precedent: payload?.precedent !== false });
  const stored = await storeScanProposals(result, issues, context, proposals);
  await rememberProjectKey(projectKey);
  return {
    ...result,
    proposals: stored.enriched,
    projectKey,
    settings,
    writesToJira: false,
    proposalsCreated: stored.proposalsCreated,
    proposalsReused: stored.proposalsReused,
    proposalsRefreshed: stored.proposalsRefreshed,
    note: settings.frozen
      ? "Pending proposals are stored and nothing has been written to Jira. Writes are frozen, so approval is refused until the freeze lifts. Rejection still records."
      : "Pending proposals are stored and nothing has been written to Jira. A named human who is not the requester approves, rejects or overrides each one in Tidy.",
    stats: agreementStats(log.length ? log : memory),
  };
}

export async function explainIssue(payload) {
  const issueKey = validIssueKey(payload);
  if (!issueKey) return { error: "Give a valid Jira issue key, for example APP-123." };
  const [issue, memory] = await Promise.all([fetchIssue(issueKey), loadMemory()]);
  if (!issue) return { error: `Issue ${issueKey} was not found.` };
  let queue = [];
  let remote = { links: [], unavailable: true };
  [queue, remote] = await Promise.all([
    fetchIssues(issue.projectKey).catch(() => []),
    fetchRemoteLinks(issueKey),
  ]);
  return {
    ...classify(issue, memory, {
      queue,
      precedent: payload?.precedent !== false,
    }),
    linkedContext: linkedContextFromIssue(issue, remote),
    readOnly: true,
    writesToJira: false,
  };
}

// Dry run and precedent check share the explain path. They read only, are
// safe for other agents to call, and say so in their result so a caller
// never mistakes a dry run for a stored proposal.
export async function dryRunTriage(payload) {
  const explanation = await explainIssue(payload);
  if (explanation.error) return explanation;
  return {
    ...explanation,
    dryRun: true,
    proposalCreated: false,
    note: "Dry run only. No proposal was created and nothing was written to Jira.",
  };
}

export async function checkPrecedent(payload) {
  // Precedent matching is the whole point of this action, so a caller
  // cannot switch it off here. The control path lives on the dry run.
  const explanation = await explainIssue({ ...payload, precedent: true });
  if (explanation.error) return explanation;
  return {
    issueKey: explanation.issueKey,
    precedent: explanation.precedent,
    contradiction: explanation.contradiction,
    duplicate: explanation.duplicate,
    category: explanation.category,
    priority: explanation.priority,
    prioritySignal: explanation.prioritySignal,
    escalationFlag: explanation.escalationFlag,
    risk: explanation.risk,
    reasons: explanation.reasons,
    linkedContext: explanation.linkedContext ?? null,
    readOnly: true,
    writesToJira: false,
    proposalCreated: false,
    precedentApplied: explanation.precedentApplied ?? false,
    note: explanation.precedent && explanation.precedentApplied
      ? "Read only. The cited precedent is the recorded call this issue would follow. No proposal was created."
      : explanation.precedent
        ? "Read only. A recorded decision resembles this issue and is cited, but the match is moderate against a clear rubric call, so the rubric call stands. No proposal was created."
        : "Read only. No recorded decision matches this issue yet. No proposal was created.",
  };
}

export async function proposeTriage(payload, context) {
  const issueKey = validIssueKey(payload);
  if (!issueKey) return { error: "Give a valid Jira issue key, for example APP-123." };
  const [issue, memory, proposals, settings] = await Promise.all([
    fetchIssue(issueKey),
    loadMemory(),
    loadProposals(),
    loadSettings(),
  ]);
  if (!issue) return { error: `Issue ${issueKey} was not found.` };

  const existing = latestProposalFor(proposals, issueKey);
  if (existing && existing.status === "pending") {
    let queue = [];
    try {
      queue = await fetchIssues(issue.projectKey);
    } catch {
      queue = [];
    }
    const refreshed = refreshPendingProposal(
      existing,
      classify(issue, memory, { queue }),
    );
    proposals[refreshed.id] = refreshed;
    await kvs.set(PROPOSALS_KEY, proposals);
    return {
      proposalId: refreshed.id,
      status: refreshed.status,
      note: settings.frozen
        ? "A pending proposal already exists for this issue. Nothing has been written to Jira. Writes are frozen, so approval is refused until the freeze lifts. Rejection still records."
        : "A pending proposal already exists for this issue. Nothing has been written to Jira. A named human who is not the requester approves, rejects or overrides this in Tidy.",
      classification: refreshed.classification,
      proposal: refreshed,
      settings,
    };
  }

  let queue = [];
  try {
    queue = await fetchIssues(issue.projectKey);
  } catch {
    queue = [];
  }
  const classification = classify(issue, memory, { queue });
  // The requester is always the agent. Accepting a caller supplied
  // requester would let a caller name someone else and bend the self
  // approval check, so the payload field is ignored on purpose.
  const proposal = makeProposal(classification, requesterForContext(context), {
    id: `proposal:${issueKey}:${Date.now()}`,
    at: new Date().toISOString(),
  });
  proposals[proposal.id] = proposal;
  await kvs.set(PROPOSALS_KEY, proposals);
  return {
    proposalId: proposal.id,
    status: proposal.status,
    note: settings.frozen
      ? "Pending. Nothing has been written to Jira. Writes are frozen, so approval is refused until the freeze lifts. Rejection still records."
      : "Pending. Nothing has been written to Jira. A named human who is not the requester approves, rejects or overrides this in Tidy.",
    classification,
    proposal,
    settings,
  };
}

export function normaliseLogLimit(limit) {
  const value = Number(limit);
  if (!Number.isFinite(value) || value <= 0) return 100;
  return Math.min(Math.max(Math.floor(value), 1), 500);
}

export async function readTriageLog(payload) {
  const log = await loadLog();
  const limit = normaliseLogLimit(payload?.limit);
  return {
    entries: log.slice(-limit).reverse(),
    total: log.length,
    limit,
    stats: agreementStats(log),
    readOnly: true,
    writesToJira: false,
  };
}

export function fieldWritesForPlan(plan) {
  const writes = [];
  if (plan.addLabels.length) writes.push({ field: "labels", value: plan.mergedLabels });
  // Forge requestJira goes through Atlassian's gateway, which rejects
  // the documented { name } object for priority with 400 "Specify the
  // Priority (id or name) in the string format". Send a string, and
  // make it a name this issue actually allows: executePlan resolves
  // plan.setPriorityName against editmeta allowedValues first, since
  // a guessed scheme name (Minor on a Critical/High/Medium/Low site)
  // draws the same 400.
  if (plan.setPriority) writes.push({ field: "priority", value: plan.setPriorityName ?? mapPriority(plan.setPriority) });
  if (plan.setComponent) writes.push({ field: "components", value: plan.mergedComponents.map((name) => ({ name })) });
  return writes;
}

async function jiraErrorDetail(response) {
  try {
    const body = await response.json();
    return (body.errorMessages ?? []).join(" ")
      || Object.entries(body.errors ?? {}).map(([k, v]) => `${k}: ${v}`).join(" ")
      || body.message || "";
  } catch { return ""; }
}

// Write field by field. A project screen may not carry priority or
// components, and Jira then rejects the whole update with 400. Sending
// fields separately lets the writable fields land and names the skipped
// field instead of failing the approved write outright.
// The priorities this issue may take, per its edit screen. This is
// the scheme as Jira enforces it, names and ids, unlike the global
// priority list which mixes every scheme on the site.
async function fetchAllowedPriorities(issueKey) {
  try {
    const response = await api.asUser()
      .requestJira(route`/rest/api/3/issue/${issueKey}/editmeta`);
    if (!response.ok) {
      console.log(`tidy priority editmeta ${issueKey} status ${response.status}`);
      return null;
    }
    const body = await response.json();
    const allowed = body.fields?.priority?.allowedValues ?? null;
    console.log(`tidy priority editmeta ${issueKey} allowed ${JSON.stringify(allowed)}`);
    return allowed;
  } catch (error) {
    console.log(`tidy priority editmeta ${issueKey} error ${error.message}`);
    return null;
  }
}

async function executePlan(plan, proposal = null) {
  const notes = [];
  const skippedFields = [];
  // Resolve the priority name against the allowed list before writing,
  // and remember the id so a name rejection can retry by id string.
  let priorityId = null;
  if (plan.setPriority) {
    const resolved = resolvePriorityValue(
      plan.setPriority,
      await fetchAllowedPriorities(plan.issueKey),
    );
    if (resolved) {
      plan.setPriorityName = resolved.name;
      priorityId = resolved.id;
    }
  }
  for (const write of fieldWritesForPlan(plan)) {
    const putField = (value) => api.asUser().requestJira(route`/rest/api/3/issue/${plan.issueKey}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { [write.field]: value } }),
    });
    let response = await putField(write.value);
    if (write.field === "priority") {
      console.log(`tidy priority write ${plan.issueKey} payload ${JSON.stringify(write.value)} status ${response.status}`);
    }
    // Priority payload format varies by scheme/gateway: name string
    // lands on some sites, others demand {id}/{name} objects. Try each
    // exact form from editmeta before skipping the field.
    if (!response.ok && response.status === 400 && write.field === "priority") {
      const attempts = [
        priorityId ? { id: priorityId } : null,
        plan.setPriorityName ? { name: plan.setPriorityName } : null,
        priorityId,
      ].filter((v) => v != null && JSON.stringify(v) !== JSON.stringify(write.value));
      for (const attempt of attempts) {
        response = await putField(attempt);
        console.log(`tidy priority retry ${plan.issueKey} payload ${JSON.stringify(attempt)} status ${response.status}`);
        if (response.ok || response.status !== 400) break;
      }
    }
    if (!response.ok) {
      const detail = await jiraErrorDetail(response);
      if (response.status === 400) {
        skippedFields.push(write.field);
        notes.push(`Skipped ${write.field}: Jira rejected it with 400${detail ? ` (${detail})` : ""}. The field may not be on this project screen.`);
        continue;
      }
      throw new Error(`Jira update failed with ${response.status}${detail ? `: ${detail}` : ""}`);
    }
  }
  // Rebuild the receipt from the outcome. The planned comment claims
  // every planned field, so posting it after a 400 would record a
  // priority or component that Jira refused and never landed.
  const outcome = proposal
    ? receiptForOutcome(proposal, plan, {
        skippedFields,
        notes: [...(plan.notes ?? []), ...notes],
      })
    : { deltaSummary: plan.deltaSummary, comment: plan.comment };
  const comment = outcome.comment;
  if (comment) {
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/issue/${plan.issueKey}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: {
            type: "doc",
            version: 1,
            content: [{ type: "paragraph", content: [{ type: "text", text: comment }] }],
          },
        }),
      });
    if (!response.ok) {
      const detail = await jiraErrorDetail(response);
      throw new Error(`Jira comment failed with ${response.status}${detail ? `: ${detail}` : ""}`);
    }
  }
  return { notes, skippedFields, deltaSummary: outcome.deltaSummary, comment };
}

async function recordOutcome(proposal, options = {}) {
  const [memory, log] = await Promise.all([loadMemory(), loadLog()]);
  if (!memory.some((r) => r.proposalId === proposal.id)) {
    memory.push(toMemoryRecord(proposal, options));
    await kvs.set(MEMORY_KEY, memory);
  }
  const entry = makeDecisionLogEntry(proposal, options);
  await kvs.set(LOG_KEY, appendDecisionLog(log, entry));
  return entry;
}

// Apply an already decided proposal. Safe to call again: the receipt
// marker on the live issue turns a repeat into an empty plan, and a held
// or failed apply can be retried by a named human without deciding twice.
async function applyDecided(proposal, proposals) {
  const settings = await loadSettings();
  assertNotFrozen(settings);
  const [live, memory] = await Promise.all([fetchIssue(proposal.issueKey), loadMemory()]);
  if (!live) return { error: `Issue ${proposal.issueKey} was not found.` };

  const drift = checkExecutorDrift(live, proposal);
  if (drift.held) {
    const held = { ...proposal, applyStatus: "held", heldReason: drift.reason };
    proposals[proposal.id] = held;
    await kvs.set(PROPOSALS_KEY, proposals);
    const log = await loadLog();
    await kvs.set(
      LOG_KEY,
      appendDecisionLog(log, makeDecisionLogEntry(held, {
        applyStatus: "held",
        heldReason: drift.reason,
      })),
    );
    return {
      status: held.status,
      decision: held.decision,
      applied: false,
      held: true,
      reason: drift.reason,
      drift: { fields: drift.fields, approvedCall: drift.approvedCall, liveCall: drift.liveCall },
      proposal: held,
    };
  }

  const projectComponents = await fetchProjectComponents(live.projectKey);
  const plan = planApply(live, proposal, {
    settings,
    projectComponents,
    requireKnownComponent: true,
  });

  let writeNotes = [];
  let appliedDeltaSummary = plan.deltaSummary;
  if (!plan.alreadyApplied) {
    try {
      const outcome = await executePlan(plan, proposal);
      writeNotes = outcome.notes;
      appliedDeltaSummary = outcome.deltaSummary;
    } catch (error) {
      const failed = { ...proposal, applyStatus: "failed", heldReason: error.message };
      proposals[proposal.id] = failed;
      await kvs.set(PROPOSALS_KEY, proposals);
      return {
        status: failed.status,
        decision: failed.decision,
        applied: false,
        held: true,
        reason: `The Jira write failed and can be retried. ${error.message}`,
        proposal: failed,
      };
    }
  }

  const appliedAt = new Date().toISOString();
  const applied = {
    ...proposal,
    applyStatus: plan.alreadyApplied ? "already applied" : "applied",
    appliedAt: proposal.appliedAt ?? appliedAt,
    deltaSummary: appliedDeltaSummary,
    heldReason: null,
  };
  proposals[proposal.id] = applied;
  await kvs.set(PROPOSALS_KEY, proposals);
  await recordOutcome(applied, {
    appliedAt: applied.appliedAt,
    deltaSummary: appliedDeltaSummary,
    applyStatus: applied.applyStatus,
    alreadyApplied: plan.alreadyApplied,
    notes: [...(plan.notes ?? []), ...writeNotes],
  });
  return {
    status: applied.status,
    decision: applied.decision,
    applied: !plan.alreadyApplied,
    alreadyApplied: plan.alreadyApplied,
    held: false,
    deltaSummary: appliedDeltaSummary,
    notes: [...(plan.notes ?? []), ...writeNotes],
    plan,
    proposal: applied,
    stats: agreementStats(await loadLog()),
  };
}

async function decideProposal(payload, context) {
  const proposals = await loadProposals();
  const proposal = proposals[payload?.proposalId];
  if (!proposal) return { error: "That proposal no longer exists." };
  // The approver identity comes from the signed in context only. A payload
  // field could name someone else and bend the self approval check.
  const decidedBy = context?.accountId;
  const decision = String(payload?.decision ?? "").toLowerCase();

  try {
    // Retry path for a held or failed apply, and the idempotent repeat.
    if (proposal.status === "approved" && ["approved", "approve", "override", "overridden"].includes(decision)) {
      if (!decidedBy) return { error: "A named approver is required" };
      if (String(decidedBy) === String(proposal.requestedBy)) {
        return { error: "Self approval is blocked. The requester cannot approve their own proposal" };
      }
      return await applyDecided(proposal, proposals);
    }

    const settings = await loadSettings();
    const decidedByName = await fetchUserName(decidedBy);
    const decidedRaw = decide(proposal, decision, decidedBy, {
      settings,
      override: payload?.override ?? null,
    });
    const decided = { ...decidedRaw, decidedByName };
    proposals[payload.proposalId] = decided;
    await kvs.set(PROPOSALS_KEY, proposals);

    if (decided.status === "rejected") {
      await recordOutcome(decided, { applyStatus: "not applied" });
      return {
        status: decided.status,
        decision: decided.decision,
        applied: false,
        proposal: decided,
        stats: agreementStats(await loadLog()),
      };
    }
    return await applyDecided(decided, proposals);
  } catch (error) {
    return { error: error.message, code: error.code ?? null, proposal };
  }
}


// One press judge demo for a fresh site. A single press creates the
// nine labelled sample issues in the named project, scans them and
// stores the inert proposals, so the approval inbox is populated
// before the judge has to find a second button. It writes no decision,
// no precedent and no memory: the first decision is still a human one.
// Idempotent by summary, so a second press creates nothing and simply
// rescans, which is also how the follow up citation appears after the
// weak checkout call is overridden. Refused while writes are frozen,
// because the freeze halts all writes and seeding is a write. The
// presser must be a named signed in person, and becomes the requester
// of the stored proposals, so self approval stays refused.
export async function seedDemoIssues(payload, context) {
  const projectKey = validProjectKey(payload);
  if (!projectKey) return { error: "Give a valid Jira project key, for example APP." };
  if (!context?.accountId) return { error: "A named signed in person is required to seed demo issues." };
  const settings = await loadSettings();
  if (settings.frozen) {
    return { error: "Writes are frozen, so demo seeding is refused until the freeze lifts." };
  }
  const jql = `project = ${projectKey} AND labels = ${DEMO_SEED_LABEL}`;
  const search = await api.asUser().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&maxResults=50&fields=summary,labels`,
  );
  if (!search.ok) return { error: `Jira search failed with ${search.status}` };
  const existingBySummary = new Map(
    ((await search.json()).issues ?? []).map((i) => [
      String(i.fields?.summary ?? "").trim().toLowerCase().replace(/\s+/g, " "),
      i.key,
    ]),
  );
  const plan = planDemoSeed([...existingBySummary.keys()]);
  const created = [];
  const failures = [];
  const keyBySummary = new Map(existingBySummary);
  const createOne = async (issue) => {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          summary: issue.summary,
          description: {
            type: "doc",
            version: 1,
            content: [{ type: "paragraph", content: [{ type: "text", text: issue.description }] }],
          },
          issuetype: { name: "Task" },
          labels: [DEMO_SEED_LABEL],
        },
      }),
    });
    if (response.ok) {
      const body = await response.json();
      created.push({ key: body.key, summary: issue.summary, role: issue.role });
      keyBySummary.set(
        issue.summary.trim().toLowerCase().replace(/\s+/g, " "),
        body.key,
      );
    } else {
      let detail = "";
      try {
        const body = await response.json();
        detail = (body.errorMessages ?? []).join(" ")
          || Object.values(body.errors ?? {}).join(" ") || "";
      } catch { /* status alone still reported */ }
      failures.push({ summary: issue.summary, status: response.status, detail });
    }
  };
  for (let i = 0; i < plan.toCreate.length; i += 3) {
    await Promise.all(plan.toCreate.slice(i, i + 3).map(createOne));
  }
  const skipped = plan.skipped.map((issue) => ({
    key: keyBySummary.get(
      issue.summary.trim().toLowerCase().replace(/\s+/g, " "),
    ) ?? null,
    summary: issue.summary,
    role: issue.role,
  }));
  // Scan from the keys this press created or found, never from a fresh
  // JQL search: a just created issue can lag the search index, and a
  // judge whose one press returns an empty inbox has seen no loop.
  // The sample text is known exactly, so classification needs no read
  // back. Decided samples split out inside scan, exactly as a queue
  // scan splits them.
  const demoIssues = DEMO_ISSUES.flatMap((issue) => {
    const key = keyBySummary.get(
      issue.summary.trim().toLowerCase().replace(/\s+/g, " "),
    );
    return key
      ? [{
          key,
          summary: issue.summary,
          description: issue.description,
          labels: [DEMO_SEED_LABEL],
          priority: null,
          components: [],
          status: "",
          reporter: null,
          projectKey,
        }]
      : [];
  });
  if (!demoIssues.length) {
    return {
      error: "No demo issues could be created in this project. "
        + "Check that the project exists and that you can create issues in it.",
      projectKey,
      label: DEMO_SEED_LABEL,
      created,
      skipped,
      failures,
      total: plan.total,
    };
  }
  const [memory, proposals, log] = await Promise.all([
    loadMemory(),
    loadProposals(),
    loadLog(),
  ]);
  const result = scan(demoIssues, memory);
  const stored = await storeScanProposals(result, demoIssues, context, proposals);
  const loop = demoLoopGuide(
    DEMO_ISSUES.map((issue) => keyBySummary.get(
      issue.summary.trim().toLowerCase().replace(/\s+/g, " "),
    ) ?? null),
  );
  const followUp = stored.enriched.find((p) => p.issueKey === loop.followUpKey);
  await rememberProjectKey(projectKey);
  return {
    ...result,
    proposals: stored.enriched,
    projectKey,
    settings,
    label: DEMO_SEED_LABEL,
    created,
    skipped,
    failures,
    total: plan.total,
    proposalsCreated: stored.proposalsCreated,
    proposalsReused: stored.proposalsReused,
    proposalsRefreshed: stored.proposalsRefreshed,
    // The seed issues themselves are the only Jira writes in this press.
    // Every proposed triage write stays held for a named approver.
    proposalWritesToJira: false,
    loop: {
      ...loop,
      firstDecided: result.alreadyTriagedKeys.includes(loop.firstKey),
      citationLive: Boolean(
        followUp && followUp.precedentKey === loop.firstKey,
      ),
    },
    stats: agreementStats(log.length ? log : memory),
    note: "One press seeded and scanned. Sample issues are labelled "
      + DEMO_SEED_LABEL + " and safe to delete. No decision or precedent "
      + "was created, and every proposed write is held. A second named "
      + "person overrides the weak checkout call, then this button or a "
      + "scan shows the similar report citing that decision.",
  };
}

const resolver = new Resolver();

resolver.define("getBootstrap", async ({ context }) => {
  const [settings, proposals, log, memory, lastProjectKey] = await Promise.all([
    loadSettings(), loadProposals(), loadLog(), loadMemory(),
    kvsGet("tidy:last-project-key", null),
  ]);
  const allWaiting = waitingProposals(proposals);
  const waiting = allWaiting.slice(0, 25);
  return {
    queue: {
      fetchedCount: 0, newKeys: [], alreadyTriagedKeys: [],
      proposals: waiting, waitingLoaded: waiting.length, waitingTotal: allWaiting.length,
      projectKey: lastProjectKey,
      settings, stats: agreementStats(log.length ? log : memory),
      currentAccountId: context?.accountId ?? null,
    },
    log: { entries: log.slice(-25).reverse(), total: log.length, stats: agreementStats(log), currentAccountId: context?.accountId ?? null },
    settings: { settings },
  };
});

resolver.define("getQueue", async ({ payload, context }) => {
  if (!validProjectKey(payload)) {
    // Opening Tidy loads what is already waiting, server side. Another
    // approver sees every pending proposal with its stored requester and
    // can decide it straight away: no scan, and nothing is re-requested
    // in the viewer's name. Scanning stays an explicit action.
    const [settings, proposals, log, memory] = await Promise.all([
      loadSettings(),
      loadProposals(),
      loadLog(),
      loadMemory(),
    ]);
    const waiting = waitingProposals(proposals);
    return {
      fetchedCount: 0,
      newKeys: [],
      alreadyTriagedKeys: [],
      proposals: waiting,
      waitingLoaded: waiting.length,
      note: waiting.length
        ? `${waiting.length} proposal${waiting.length === 1 ? "" : "s"} already waiting for a named approver, loaded as stored. Nothing was re-requested in your name.`
        : "Nothing is waiting. Give a project key to scan its open queue.",
      settings,
      stats: agreementStats(log.length ? log : memory),
        currentAccountId: context?.accountId ?? null,
    };
  }
  try {
    return { ...(await scanQueue(payload, context)), currentAccountId: context?.accountId ?? null };
  } catch (error) {
    return {
      error: error.message,
      fetchedCount: 0,
      newKeys: [],
      alreadyTriagedKeys: [],
      proposals: [],
      projectKey: validProjectKey(payload),
    };
  }
});

resolver.define("getIssuePanel", async ({ payload, context }) => {
  const issueKey = validIssueKey(payload, context);
  if (!issueKey) return { error: "Give a valid Jira issue key, for example APP-123." };
  const [issue, memory, proposals, settings, log] = await Promise.all([
    fetchIssue(issueKey),
    loadMemory(),
    loadProposals(),
    loadSettings(),
    loadLog(),
  ]);
  if (!issue) return { error: `Issue ${issueKey} was not found.` };
  let queue = [];
  try {
    queue = await fetchIssues(issue.projectKey);
  } catch {
    queue = [];
  }
  const classification = classify(issue, memory, { queue });
  let proposal = latestProposalFor(proposals, issueKey);
  if (proposal && proposal.status === "pending") {
    proposal = refreshPendingProposal(proposal, classification);
    proposals[proposal.id] = proposal;
    await kvs.set(PROPOSALS_KEY, proposals);
  }
  const [projectComponents, remote] = await Promise.all([
    fetchProjectComponents(issue.projectKey),
    fetchRemoteLinks(issueKey),
  ]);
  const proposedWrites = previewWrites(
    issue,
    proposal && proposal.status !== "pending" ? proposal : classification,
    {
    projectComponents,
    requireKnownComponent: true,
  });
  return {
    issueKey,
    issue: {
      key: issue.key,
      summary: issue.summary,
      labels: issue.labels,
      priority: issue.priority,
      components: issue.components,
      status: issue.status,
    },
    verdict: classification,
    linkedContext: linkedContextFromIssue(issue, remote),
    precedent: classification.precedent,
    contradiction: classification.contradiction,
    duplicate: classification.duplicate,
    risk: classification.risk,
    proposedWrites,
    proposal,
    requestedBy: proposal?.requestedBy ?? null,
    currentAccountId: context?.accountId ?? null,
    settings,
    frozen: settings.frozen,
    // Issue panel header counts come from the same decision log as the
    // global page, so decidedToday and agreement never read zero here.
    stats: agreementStats(log.length ? log : memory),
    log: { entries: log.slice(-25).reverse(), total: log.length, stats: agreementStats(log) },
  };
});

resolver.define("getLinkedContext", async ({ payload, context }) =>
  getLinkedContext(payload, context),
);

resolver.define("seedDemo", async ({ payload, context }) => seedDemoIssues(payload, context));

resolver.define("decideProposal", async ({ payload, context }) =>
  decideProposal(payload, context),
);

resolver.define("getDecisionLog", async ({ payload, context }) => ({
  ...(await readTriageLog(payload)),
  currentAccountId: context?.accountId ?? null,
}));

resolver.define("getProposals", async ({ context }) => {
  const proposals = await loadProposals();
  const all = Object.values(proposals);
  return {
    pending: waitingProposals(proposals),
    decided: all.filter((p) => p.status !== "pending"),
    total: all.length,
    currentAccountId: context?.accountId ?? null,
  };
});

resolver.define("getSettings", async () => ({ settings: await loadSettings() }));

resolver.define("setFreeze", async ({ payload, context }) => {
  const by = context?.accountId;
  if (!by) return { error: "A named person is required to change the freeze switch" };
  try {
    const settings = setFreezeCore(await loadSettings(), {
      frozen: Boolean(payload?.frozen),
      by,
      reason: payload?.reason ?? null,
    });
    await kvs.set(SETTINGS_KEY, settings);
    return { settings };
  } catch (error) {
    return { error: error.message };
  }
});

export const handler = resolver.getDefinitions();

// Weekly Personal Data Reporting API cycle. Approver display names are
// stored beside accountIds, so those accounts are reported to Atlassian
// and stored names erased for any account reported closed or updated.
export async function reportPersonalDataTrigger() {
  const state = {
    proposals: await loadProposals(),
    memory: await loadMemory(),
    log: await loadLog(),
  };
  const accounts = collectPersonalDataAccounts(state);
  if (!accounts.length) return { reported: 0, erased: 0 };
  const updates = await privacy.reportPersonalData(accounts);
  const targets = (updates ?? [])
    .filter((u) => u?.status === "closed" || u?.status === "updated")
    .map((u) => u.accountId);
  if (!targets.length) return { reported: accounts.length, erased: 0 };
  const next = eraseStoredNames(state, targets);
  await Promise.all([
    kvs.set(PROPOSALS_KEY, next.proposals),
    kvs.set(MEMORY_KEY, next.memory),
    kvs.set(LOG_KEY, next.log),
  ]);
  return { reported: accounts.length, erased: next.erased };
}
