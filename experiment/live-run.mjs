// Live approval run evidence for Tidy on tidydev, project TIDYDEMO.
//
// Honest framing: this script exercises the pure core in src/core
// (triage, gate, apply) plus the same Jira REST writes the Forge adapter
// in src/index.js performs (PUT issue fields for labels, priority and
// components, then POST a receipt comment). It does not invoke the
// deployed Forge function and it does not click the interface. Decision
// memory, proposals, the decision log and settings live only in this
// script for the run, mirroring the adapter logic without touching Forge
// storage, so the app interface will not show these proposals.
//
// Auth comes from the Forge CLI credentials file, read programmatically
// inside this script, the same pattern as seed-jira.mjs. No credential
// value is printed, logged or copied. Run with:
//   NODE_USE_ENV_PROXY=1 node experiment/live-run.mjs
// The script respawns itself with that setting when it is missing,
// because outbound network in this sandbox goes through a proxy.
//
// Dedicated live run issues are labelled tidyliverun and reused on rerun
// by exact summary match. Evidence is written to
// experiment/live-run-evidence.json and to
// ../../hidden_files/live-run-2026-12-11.md relative to this folder.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { classify, scan } from "../src/core/triage.js";
import {
  makeProposal,
  decide,
  toMemoryRecord,
  makeDecisionLogEntry,
  appendDecisionLog,
  agreementStats,
} from "../src/core/gate.js";
import {
  planApply,
  checkExecutorDrift,
  defaultSettings,
  setFreeze,
  assertNotFrozen,
  mapPriority,
  receiptMarker,
} from "../src/core/apply.js";

if (process.env.NODE_USE_ENV_PROXY !== "1" && !process.env.TIDY_LIVE_RUN_RESPAWNED) {
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", TIDY_LIVE_RUN_RESPAWNED: "1" },
  });
  process.exit(child.status ?? 1);
}

const here = dirname(fileURLToPath(import.meta.url));
const SITE = "https://tidydev.atlassian.net";
const API = `${SITE}/rest/api/3`;
const PROJECT_KEY = "TIDYDEMO";
const EVIDENCE_JSON = join(here, "live-run-evidence.json");
const EVIDENCE_MD = join(here, "..", "..", "hidden_files", "live-run-2026-12-11.md");

const credentialsPath =
  process.env.TIDY_FORGE_CREDENTIALS ??
  join(
    here, "..", "..", "tools", "forge-home",
    ".local", "share", "Atlassian", "Forge", "credentials.json",
  );

function loadAuthHeader() {
  if (!existsSync(credentialsPath)) {
    throw new Error(`Forge credentials file not found at ${credentialsPath}`);
  }
  const parsed = JSON.parse(readFileSync(credentialsPath, "utf8"));
  const ecosystem = parsed.Ecosystem ?? parsed.ecosystem ?? {};
  const email = ecosystem.email;
  const token = ecosystem.token;
  if (!email || !token) {
    throw new Error("Forge credentials file has no Ecosystem email and token pair");
  }
  return `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`;
}

const authHeader = loadAuthHeader();
const now = () => new Date().toISOString();
const issueUrl = (key) => `${SITE}/browse/${key}`;

async function api(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: authHeader,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  return { status: response.status, ok: response.ok, body: parsed, text };
}

function describeError(result) {
  const messages = [];
  if (result.body?.errorMessages?.length) messages.push(...result.body.errorMessages);
  if (result.body?.errors) {
    for (const [field, message] of Object.entries(result.body.errors)) {
      messages.push(`${field}: ${message}`);
    }
  }
  if (!messages.length && result.text) messages.push(result.text.slice(0, 500));
  return `HTTP ${result.status}: ${messages.join("; ") || "no error detail returned"}`;
}

function adf(paragraphs) {
  return {
    type: "doc",
    version: 1,
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

// Same normalisation as the Forge adapter in src/index.js.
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
    projectKey: fields.project?.key ?? String(issue.key ?? "").split("-")[0],
    comments: (fields.comment?.comments ?? []).map((c) => flattenDescription(c.body)),
    commentTotal: fields.comment?.total ?? (fields.comment?.comments ?? []).length,
  };
}

async function fetchIssue(issueKey) {
  const result = await api(
    "GET",
    `/issue/${issueKey}?fields=summary,description,labels,priority,components,status,created,reporter,project,comment`,
  );
  if (!result.ok) throw new Error(`Reading issue ${issueKey} failed. ${describeError(result)}`);
  return normaliseIssue(result.body);
}

function snapshot(issue, at = now()) {
  return {
    at,
    key: issue.key,
    url: issueUrl(issue.key),
    summary: issue.summary,
    status: issue.status,
    labels: [...issue.labels],
    priority: issue.priority,
    components: [...issue.components],
    commentCount: issue.comments.length,
    commentTotal: issue.commentTotal,
    comments: [...issue.comments],
  };
}

// Null means the component list could not be read, exactly as the adapter
// treats it: the planner then skips the component write with a note.
async function fetchProjectComponents(projectKey) {
  const result = await api("GET", `/project/${projectKey}/components`);
  if (!result.ok) return { components: null, status: result.status };
  const names = (Array.isArray(result.body) ? result.body : []).map((c) => c.name);
  return { components: names, status: result.status };
}

function pickIssueType(project) {
  const types = (project.issueTypes ?? []).filter((t) => !t.subtask);
  for (const name of ["Task", "Story", "Bug"]) {
    const found = types.find((t) => t.name === name);
    if (found) return found;
  }
  if (types.length) return types[0];
  throw new Error(`Project ${PROJECT_KEY} exposes no usable issue type`);
}

async function existingIssuesBySummary() {
  const jql = `project = ${PROJECT_KEY} ORDER BY created ASC`;
  const map = new Map();
  let nextPageToken = null;
  for (let page = 0; page < 10; page += 1) {
    const body = { jql, fields: ["summary"], maxResults: 100 };
    if (nextPageToken) body.nextPageToken = nextPageToken;
    let result = await api("POST", "/search/jql", body);
    if (!result.ok && page === 0) {
      result = await api("GET", `/search?jql=${encodeURIComponent(jql)}&fields=summary&maxResults=100`);
    }
    if (!result.ok) throw new Error(`Listing existing issues failed. ${describeError(result)}`);
    for (const issue of result.body.issues ?? []) {
      const summary = issue.fields?.summary;
      if (summary && !map.has(summary)) map.set(summary, issue.key);
    }
    nextPageToken = result.body.nextPageToken ?? null;
    if (!nextPageToken || result.body.isLast) break;
  }
  return map;
}

const FOOTER = " Tidy live run evidence issue.";
const LIVE_ISSUES = [
  {
    role: "approve",
    proves: "A clear bug is proposed with a cited precedent, approved by a named human, applied to Jira, and read back.",
    summary: "Live run payment crash error on checkout billing page",
    description:
      "Steps to reproduce: open the checkout page and click pay. A crash error happens " +
      "instead of a confirmation. Expected the payment to complete. Chrome browser " +
      "version 4.2. Every customer trying to pay is blocked." + FOOTER,
  },
  {
    role: "override",
    proves: "A proposal the approver disagrees with is overridden, and Jira shows the override call, not the proposed call.",
    summary: "Live run export button alignment cosmetic issue in reporting",
    description:
      "The export button on the reporting dashboard sits a few pixels low. It looks " +
      "cosmetic and minor, and the weekly report still downloads for the whole team. " +
      "Noticed on Chrome version 4.2 while preparing the Monday summary." + FOOTER,
  },
  {
    role: "followUp",
    proves: "A similar later issue is classified from the overridden decision, with that decision cited as precedent.",
    summary: "Live run reporting export control looks misaligned and minor",
    description:
      "On the reporting dashboard the export control appears offset by a few pixels. " +
      "It seems cosmetic, the weekly report downloads fine, and the team noticed it " +
      "during the Monday summary in Chrome." + FOOTER,
  },
  {
    role: "freeze",
    proves: "With the freeze switch on, deciding and applying are both blocked and the Jira issue is unchanged.",
    summary: "Live run search error fails for invoice numbers with leading zeros",
    description:
      "Steps to reproduce: open search, type an invoice number with leading zeros, " +
      "and click search. An error happens instead of results. Expected the matching " +
      "invoice to appear. Firefox browser version 4.2. Every team member using " +
      "search is blocked." + FOOTER,
  },
];

// The same write execution as executePlan in src/index.js: one PUT with
// merged labels, mapped priority name and merged components, then one
// POST of the receipt comment as a single paragraph document.
async function executePlan(plan) {
  const writes = [];
  const fields = {};
  if (plan.addLabels.length) fields.labels = plan.mergedLabels;
  if (plan.setPriority) fields.priority = { name: mapPriority(plan.setPriority) };
  if (plan.setComponent) {
    fields.components = plan.mergedComponents.map((name) => ({ name }));
  }
  if (Object.keys(fields).length) {
    const at = now();
    const result = await api("PUT", `/issue/${plan.issueKey}`, { fields });
    writes.push({ at, method: "PUT", path: `/rest/api/3/issue/${plan.issueKey}`, fields, status: result.status });
    if (!result.ok) throw new Error(`Jira update failed. ${describeError(result)}`);
  }
  if (plan.comment) {
    const at = now();
    const result = await api("POST", `/issue/${plan.issueKey}/comment`, { body: adf([plan.comment]) });
    writes.push({
      at,
      method: "POST",
      path: `/rest/api/3/issue/${plan.issueKey}/comment`,
      commentId: result.body?.id ?? null,
      receiptMarker: receiptMarker(plan.proposalId),
      status: result.status,
    });
    if (!result.ok) throw new Error(`Jira comment failed. ${describeError(result)}`);
  }
  return writes;
}

const evidence = {
  title: "Tidy live approval run evidence",
  honestFraming:
    "This run exercises the pure core in src/core (triage, gate, apply) plus the same " +
    "Jira REST writes the Forge adapter in src/index.js performs (PUT issue fields " +
    "labels, priority and components, then POST receipt comment) against the live " +
    "tidydev site. It does not invoke the deployed Forge function and it does not " +
    "click the interface. Decision memory, proposals, the decision log and settings " +
    "were held in the script, mirroring the adapter logic without touching Forge " +
    "storage, so the app interface will not show these proposals or decisions.",
  site: SITE,
  projectKey: PROJECT_KEY,
  startedAt: now(),
  finishedAt: null,
  auth: null,
  projectComponents: null,
  issues: [],
  seedMemory: null,
  scan: null,
  steps: {},
  decisionLog: [],
  agreementStats: null,
  checks: [],
  failures: [],
  limits: [
    "Single Atlassian account. The approver is the authenticated account, and the requester is the rovo agent identity in core, so the named approver differs from the requester, but no second human account took part.",
    "The deployed Forge function was not invoked. Core functions ran in this script and Jira writes went through the REST API directly, with the same field payloads and receipt comment shape as the adapter.",
    "The interface click path is untested here. No approval inbox, issue panel or Rovo conversation was opened.",
    "Decision memory, proposals, the decision log and the freeze setting were script local. Forge storage was not read or written, so the live app holds none of this run state.",
    "The prior decided example that the approve step cites was seeded into script memory at the start of the run. It is a synthetic memory record, not a Jira issue and not a decision stored by the deployed app.",
    "The scan ran over the four dedicated live run issues fetched from Jira, not over the whole project queue, so no proposal was created for the forty seeded experiment issues.",
    "The follow up issue was classified and left as a pending proposal. Nothing was written to it, by design, so learning is shown at proposal level only.",
    "The freeze step approved a proposal in core after unfreezing, purely so the apply block could be attempted, then left it unapplied. That proposal exists only in this evidence.",
  ],
  remainingSecondAccountItems: [
    "Invite a second Atlassian account to tidydev and sign in as that account.",
    "In the Tidy interface, scan the project so the deployed Forge function creates pending proposals in Forge storage, then approve one as the second account and read the issue back for labels, priority, component and receipt comment.",
    "Prove self approval blocked in the interface: a proposal requested by the signed in account must refuse approval by that same account, with the named error shown.",
    "Toggle the freeze switch in the interface, confirm it persists in Forge storage across accounts, and confirm an approval attempt while frozen writes nothing.",
    "Run a Rovo conversation that proposes triage, confirm it states nothing was written, then approve that proposal as the second account.",
    "Confirm the decision log and precedent citation in the interface reflect decisions made by both accounts.",
  ],
};

function check(name, passed, detail) {
  evidence.checks.push({ at: now(), name, passed: Boolean(passed), detail });
  if (!passed) evidence.failures.push(`${name}: ${detail}`);
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
  return Boolean(passed);
}

const sameList = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// Mirror of applyDecided plus recordOutcome in src/index.js, minus Forge
// storage: freeze assert, live read, executor drift check, idempotent
// delta plan, execute, then memory and append only log in script state.
async function applyDecided(proposal, state) {
  assertNotFrozen(state.settings);
  const live = await fetchIssue(proposal.issueKey);
  const drift = checkExecutorDrift(live, proposal);
  if (drift.held) {
    return {
      held: true,
      reason: drift.reason,
      drift: { fields: drift.fields, approvedCall: drift.approvedCall, liveCall: drift.liveCall },
      plan: null,
      writes: [],
      liveBefore: snapshot(live),
    };
  }
  const plan = planApply(live, proposal, {
    settings: state.settings,
    projectComponents: state.projectComponents,
    requireKnownComponent: true,
  });
  const writes = plan.alreadyApplied ? [] : await executePlan(plan);
  const appliedAt = now();
  const applied = {
    ...proposal,
    applyStatus: plan.alreadyApplied ? "already applied" : "applied",
    appliedAt: proposal.appliedAt ?? appliedAt,
    deltaSummary: plan.deltaSummary,
    heldReason: null,
  };
  if (!state.memory.some((r) => r.proposalId === applied.id)) {
    state.memory.push(toMemoryRecord(applied, {
      appliedAt: applied.appliedAt,
      deltaSummary: plan.deltaSummary,
    }));
  }
  state.log = appendDecisionLog(state.log, makeDecisionLogEntry(applied, {
    appliedAt: applied.appliedAt,
    deltaSummary: plan.deltaSummary,
    applyStatus: applied.applyStatus,
    alreadyApplied: plan.alreadyApplied,
    notes: plan.notes,
  }));
  return {
    held: false,
    drift: { held: false, fields: drift.fields, approvedCall: drift.approvedCall, liveCall: drift.liveCall },
    plan,
    writes,
    proposal: applied,
    liveBefore: snapshot(live),
  };
}

function verifyApplied(stepName, result, after, expected) {
  const plan = result.plan;
  check(`${stepName} plan was not already applied`, plan && !plan.alreadyApplied,
    `alreadyApplied=${plan?.alreadyApplied}`);
  check(`${stepName} writes executed`, result.writes.length > 0 && result.writes.every((w) => w.status >= 200 && w.status < 300),
    JSON.stringify(result.writes.map((w) => `${w.method} ${w.status}`)));
  check(`${stepName} labels landed`, expected.labels.every((l) => after.labels.includes(l)),
    `after labels ${JSON.stringify(after.labels)}`);
  check(`${stepName} priority landed`, after.priority === expected.jiraPriority,
    `after priority ${after.priority}, expected ${expected.jiraPriority}`);
  if (plan.setComponent) {
    check(`${stepName} component landed`, after.components.includes(plan.setComponent),
      `after components ${JSON.stringify(after.components)}`);
  } else if (plan.skippedComponent) {
    check(`${stepName} component skipped with note`, plan.notes.some((n) => n.includes(plan.skippedComponent)),
      plan.notes.join(" "));
  }
  const marker = receiptMarker(plan.proposalId);
  const receipt = after.comments.find((c) => c.includes(marker));
  check(`${stepName} receipt comment landed`, Boolean(receipt), `marker ${marker}`);
  check(`${stepName} comment count grew by one`,
    after.commentCount === result.liveBefore.commentCount + 1,
    `before ${result.liveBefore.commentCount}, after ${after.commentCount}`);
  return receipt ?? null;
}

async function main() {
  const runStamp = evidence.startedAt.replace(/[^0-9]/g, "").slice(0, 14);

  // 1. Auth check. Display name only in the auth record; the account id is
  // recorded later where core names the approver, as the task requires.
  const me = await api("GET", "/myself");
  if (!me.ok) throw new Error(`Authentication check failed. ${describeError(me)}`);
  const approverId = me.body.accountId;
  evidence.auth = {
    checkedAt: now(),
    endpoint: "GET /rest/api/3/myself",
    status: me.status,
    displayName: me.body.displayName ?? null,
    note: "Display name only. No credential, email or token is recorded anywhere in this evidence.",
  };
  check("auth check via myself", Boolean(me.body.displayName), `displayName ${me.body.displayName}`);
  console.log(`Authenticated as ${me.body.displayName}.`);

  const projectResult = await api("GET", `/project/${PROJECT_KEY}`);
  if (!projectResult.ok) throw new Error(`Reading project ${PROJECT_KEY} failed. ${describeError(projectResult)}`);
  const issueType = pickIssueType(projectResult.body);

  const componentsResult = await fetchProjectComponents(PROJECT_KEY);
  evidence.projectComponents = {
    checkedAt: now(),
    endpoint: `GET /rest/api/3/project/${PROJECT_KEY}/components`,
    status: componentsResult.status,
    components: componentsResult.components,
    note: componentsResult.components && componentsResult.components.length
      ? "Project components as read live. The planner only writes a component that exists here."
      : "The project exposes no components, or the list could not be read, so the planner skips the component write with a note, exactly as the adapter does, and nothing else is blocked.",
  };
  console.log(`Project components: ${JSON.stringify(componentsResult.components)}`);

  // 2. Dedicated live run issues, idempotent by exact summary match.
  const existing = await existingIssuesBySummary();
  const byRole = {};
  for (const spec of LIVE_ISSUES) {
    let key = existing.get(spec.summary);
    let createdThisRun = false;
    if (!key) {
      const created = await api("POST", "/issue", {
        fields: {
          project: { key: PROJECT_KEY },
          summary: spec.summary,
          issuetype: { id: issueType.id },
          labels: ["tidyliverun"],
          description: adf([spec.description]),
        },
      });
      if (!created.ok) throw new Error(`Creating live run issue (${spec.summary}) failed. ${describeError(created)}`);
      key = created.body.key;
      createdThisRun = true;
    }
    byRole[spec.role] = key;
    evidence.issues.push({
      role: spec.role,
      key,
      url: issueUrl(key),
      summary: spec.summary,
      label: "tidyliverun",
      createdThisRun,
      reused: !createdThisRun,
      proves: spec.proves,
    });
    console.log(`${spec.role}: ${key} (${createdThisRun ? "created" : "reused"})`);
  }

  // Seed decision memory with one prior decided example so the approve
  // step carries a precedent citation. Synthetic and disclosed as such.
  const seedRecord = {
    issueKey: "SEED-PRIOR-1",
    proposalId: "proposal:SEED-PRIOR-1:seeded-in-script",
    title: "Payment crash on billing checkout",
    summary: "Payment crash on billing checkout",
    description: "Crash error blocked payment.",
    category: "bug",
    priority: "high",
    component: "billing",
    labels: ["bug"],
    decision: "approved",
    status: "approved",
    overridden: false,
    overrideFields: [],
    requestedBy: "rovo",
    decidedBy: approverId,
    decidedAt: evidence.startedAt,
    appliedAt: evidence.startedAt,
    deltaSummary: "seeded in script memory for this run",
  };
  evidence.seedMemory = {
    seededAt: now(),
    note: "One synthetic prior decided example seeded into script memory so precedent citation appears. It is not a Jira issue and not a decision stored by the deployed app.",
    record: seedRecord,
  };

  const state = {
    memory: [seedRecord],
    log: [],
    settings: defaultSettings(),
    projectComponents: componentsResult.components,
  };

  // Scan and classify the four dedicated issues as fetched live.
  const liveIssues = [];
  for (const spec of LIVE_ISSUES) liveIssues.push(await fetchIssue(byRole[spec.role]));
  const scanResult = scan(liveIssues, state.memory);
  const classificationByKey = new Map(scanResult.proposals.map((c) => [c.issueKey, c]));
  evidence.scan = {
    at: now(),
    scope: "The four dedicated live run issues fetched live from Jira, classified with seeded memory. The forty seeded experiment issues were not scanned.",
    fetchedCount: scanResult.fetchedCount,
    newKeys: scanResult.newKeys,
    alreadyTriagedKeys: scanResult.alreadyTriagedKeys,
    classifications: scanResult.proposals,
  };
  check("scan fetched four dedicated issues", scanResult.fetchedCount === 4,
    `fetchedCount ${scanResult.fetchedCount}`);
  check("scan found all four as new work", scanResult.newKeys.length === 4,
    JSON.stringify(scanResult.newKeys));

  // 3. Approve run on the clear bug.
  {
    const key = byRole.approve;
    const classification = classificationByKey.get(key);
    check("approve classification is a high priority billing bug",
      classification.category === "bug" && classification.priority === "high" && classification.component === "billing",
      `${classification.category}/${classification.priority}/${classification.component}`);
    check("approve classification cites the seeded precedent",
      classification.precedent?.issueKey === "SEED-PRIOR-1",
      JSON.stringify(classification.precedent));
    const proposal = makeProposal(classification, "rovo", {
      id: `proposal:${key}:liverun:${runStamp}`,
      at: now(),
    });
    const before = snapshot(await fetchIssue(key));
    const decided = decide(proposal, "approved", approverId, { settings: state.settings, at: now() });
    check("approve decision recorded for named approver",
      decided.status === "approved" && decided.decision === "approved" && decided.decidedBy === approverId && decided.requestedBy === "rovo",
      `status ${decided.status}, decision ${decided.decision}`);
    const result = await applyDecided(decided, state);
    check("approve executor drift check held nothing", result.held === false, result.reason ?? "not held");
    const after = snapshot(await fetchIssue(key));
    const receipt = verifyApplied("approve", result, after, { labels: ["tidyliverun", "bug"], jiraPriority: "High" });
    evidence.steps.approve = {
      at: now(),
      issueKey: key,
      url: issueUrl(key),
      classification,
      proposalBeforeDecision: proposal,
      decidedProposal: result.proposal ?? decided,
      drift: result.drift,
      plan: result.plan,
      writes: result.writes,
      before,
      after,
      receiptComment: receipt,
    };
    evidence.steps.approveDecidedProposal = result.proposal ?? decided;
  }

  // 4. Second apply of the same proposal must write nothing.
  {
    const key = byRole.approve;
    const proposal = evidence.steps.approveDecidedProposal;
    const before = snapshot(await fetchIssue(key));
    const result = await applyDecided(proposal, state);
    const after = snapshot(await fetchIssue(key));
    check("second apply plan is already applied and empty",
      result.plan?.alreadyApplied === true && result.plan?.isEmpty === true && result.plan?.comment === null,
      JSON.stringify(result.plan?.notes ?? []));
    check("second apply executed no writes", result.writes.length === 0,
      `writes ${result.writes.length}`);
    check("second apply left issue unchanged",
      sameList(before.labels, after.labels) && before.priority === after.priority &&
      sameList(before.components, after.components) && before.commentCount === after.commentCount,
      `comments before ${before.commentCount}, after ${after.commentCount}`);
    evidence.steps.secondApply = {
      at: now(),
      issueKey: key,
      url: issueUrl(key),
      proposalId: proposal.id,
      drift: result.drift,
      plan: result.plan,
      writes: result.writes,
      before,
      after,
    };
    delete evidence.steps.approveDecidedProposal;
  }

  // 5. Override run, then the similar follow up learns from it.
  {
    const key = byRole.override;
    const classification = classificationByKey.get(key);
    check("override proposal starts as a low priority other call",
      classification.category === "other" && classification.priority === "low",
      `${classification.category}/${classification.priority}/${classification.component}`);
    const proposal = makeProposal(classification, "rovo", {
      id: `proposal:${key}:liverun:${runStamp}`,
      at: now(),
    });
    const before = snapshot(await fetchIssue(key));
    const decided = decide(proposal, "override", approverId, {
      settings: state.settings,
      at: now(),
      override: { category: "bug", priority: "high", labels: ["bug"] },
    });
    check("override decision differs from proposal",
      decided.decision === "override" && decided.overridden === true &&
      decided.proposedCall.category === "other" && decided.finalCall.category === "bug" &&
      decided.proposedCall.priority === "low" && decided.finalCall.priority === "high",
      `overrideFields ${JSON.stringify(decided.overrideFields)}`);
    const result = await applyDecided(decided, state);
    check("override executor drift check held nothing", result.held === false, result.reason ?? "not held");
    const after = snapshot(await fetchIssue(key));
    const receipt = verifyApplied("override", result, after, { labels: ["tidyliverun", "bug"], jiraPriority: "High" });
    check("override receipt says approved with an override",
      Boolean(receipt && receipt.includes("approved with an override")), receipt ?? "no receipt");
    evidence.steps.override = {
      at: now(),
      issueKey: key,
      url: issueUrl(key),
      classification,
      proposalBeforeDecision: proposal,
      decidedProposal: result.proposal ?? decided,
      drift: result.drift,
      plan: result.plan,
      writes: result.writes,
      before,
      after,
      receiptComment: receipt,
    };

    const followKey = byRole.followUp;
    const followBefore = snapshot(await fetchIssue(followKey));
    const followLive = await fetchIssue(followKey);
    const learned = classify(followLive, state.memory, { queue: liveIssues });
    const followProposal = makeProposal(learned, "rovo", {
      id: `proposal:${followKey}:liverun:${runStamp}`,
      at: now(),
    });
    const followAfter = snapshot(await fetchIssue(followKey));
    check("follow up precedent points at the overridden decision",
      learned.precedent?.issueKey === key && learned.precedent?.overridden === true,
      JSON.stringify(learned.precedent));
    check("follow up proposed call follows the override",
      learned.category === "bug" && learned.priority === "high" && learned.component === "reporting" &&
      learned.suggestedLabels.includes("bug"),
      `${learned.category}/${learned.priority}/${learned.component} ${JSON.stringify(learned.suggestedLabels)}`);
    check("follow up rubric alone still reads other and low, contradiction flagged",
      learned.rubricCall.category === "other" && learned.rubricCall.priority === "low" &&
      learned.contradiction.flagged === true,
      JSON.stringify(learned.contradiction.fields));
    check("follow up classification wrote nothing to Jira",
      sameList(followBefore.labels, followAfter.labels) &&
      followBefore.priority === followAfter.priority &&
      followBefore.commentCount === followAfter.commentCount,
      `comments before ${followBefore.commentCount}, after ${followAfter.commentCount}`);
    evidence.steps.followUp = {
      at: now(),
      issueKey: followKey,
      url: issueUrl(followKey),
      classificationBeforeOverrideDecision: classificationByKey.get(followKey),
      classificationAfterOverrideDecision: learned,
      pendingProposal: followProposal,
      note: "Classified and left pending. Nothing was written to this issue.",
      before: followBefore,
      after: followAfter,
    };
  }

  // 6. Freeze blocks decide and apply, issue unchanged, then unfreeze.
  {
    const key = byRole.freeze;
    const classification = classificationByKey.get(key);
    const proposal = makeProposal(classification, "rovo", {
      id: `proposal:${key}:liverun:${runStamp}`,
      at: now(),
    });
    const before = snapshot(await fetchIssue(key));

    const frozenSettings = setFreeze(state.settings, {
      frozen: true,
      by: approverId,
      at: now(),
      reason: "Live run freeze test",
    });
    let decideError = null;
    try {
      decide(proposal, "approved", approverId, { settings: frozenSettings, at: now() });
    } catch (error) {
      decideError = { name: error.name, code: error.code ?? null, message: error.message };
    }
    check("freeze blocks decide with the named error",
      decideError?.name === "TidyFrozenError" && decideError?.code === "TIDY_FROZEN",
      JSON.stringify(decideError));

    // Unfreeze only long enough to approve in core, so the apply block can
    // be attempted against an approved proposal. Nothing is applied.
    const unfrozenSettings = setFreeze(frozenSettings, { frozen: false, by: approverId, at: now() });
    const approvedInCore = decide(proposal, "approved", approverId, { settings: unfrozenSettings, at: now() });
    const refrozenSettings = setFreeze(unfrozenSettings, {
      frozen: true,
      by: approverId,
      at: now(),
      reason: "Live run freeze test, apply attempt",
    });
    let applyError = null;
    try {
      const live = await fetchIssue(key);
      planApply(live, approvedInCore, {
        settings: refrozenSettings,
        projectComponents: state.projectComponents,
        requireKnownComponent: true,
      });
    } catch (error) {
      applyError = { name: error.name, code: error.code ?? null, message: error.message };
    }
    check("freeze blocks apply planning with the named error",
      applyError?.name === "TidyFrozenError" && applyError?.code === "TIDY_FROZEN",
      JSON.stringify(applyError));

    const finalSettings = setFreeze(refrozenSettings, { frozen: false, by: approverId, at: now() });
    state.settings = finalSettings;
    const after = snapshot(await fetchIssue(key));
    check("freeze left the Jira issue unchanged",
      sameList(before.labels, after.labels) && before.priority === after.priority &&
      sameList(before.components, after.components) && before.commentCount === after.commentCount,
      `labels ${JSON.stringify(after.labels)}, priority ${after.priority}, comments ${after.commentCount}`);
    check("freeze switch is off again at the end", finalSettings.frozen === false,
      JSON.stringify(finalSettings));
    evidence.steps.freeze = {
      at: now(),
      issueKey: key,
      url: issueUrl(key),
      classification,
      proposal,
      frozenSettings,
      decideAttempt: { decision: "approved", decidedBy: approverId, error: decideError },
      approvedInCoreAfterUnfreeze: approvedInCore,
      refrozenSettings,
      applyAttempt: { error: applyError, note: "planApply threw before any write was executed, so the executor never ran." },
      finalSettings,
      before,
      after,
      note: "The approved proposal was left unapplied and exists only in this evidence. It was never stored by the deployed app.",
    };
  }

  // 7. Self approval blocked at core level.
  {
    const key = byRole.freeze;
    const classification = classificationByKey.get(key);
    const proposal = makeProposal(classification, approverId, {
      id: `proposal:${key}:liverun-self:${runStamp}`,
      at: now(),
    });
    let selfError = null;
    try {
      decide(proposal, "approved", approverId, { settings: state.settings, at: now() });
    } catch (error) {
      selfError = { name: error.name, code: error.code ?? null, message: error.message };
    }
    check("self approval is blocked in core",
      Boolean(selfError && selfError.message.includes("Self approval is blocked")),
      JSON.stringify(selfError));
    evidence.steps.selfApproval = {
      at: now(),
      issueKey: key,
      url: issueUrl(key),
      proposal,
      attemptedDecidedBy: approverId,
      error: selfError,
      note: "Core level only. A second account is still needed to prove the same block in the interface, where the requester and approver are both signed in humans.",
    };
  }

  evidence.decisionLog = state.log;
  evidence.agreementStats = agreementStats(state.log);
  evidence.memoryAtEnd = state.memory;
  check("decision log recorded approve, second apply and override",
    state.log.length === 3, `entries ${state.log.length}`);
}

function fmtList(values) {
  return values && values.length ? values.join(", ") : "none";
}

function snapshotLine(label, snap) {
  if (!snap) return `${label}: not recorded`;
  return `${label} at ${snap.at}: labels ${fmtList(snap.labels)}; priority ${snap.priority ?? "none"}; ` +
    `components ${fmtList(snap.components)}; status ${snap.status}; comments ${snap.commentCount}`;
}

function renderMarkdown(ev) {
  const lines = [];
  lines.push("# Tidy live approval run, 11 December 2026");
  lines.push("");
  lines.push(ev.honestFraming);
  lines.push("");
  lines.push(`Run started ${ev.startedAt} and finished ${ev.finishedAt ?? "not recorded"}.`);
  lines.push(`Site ${ev.site}, project ${ev.projectKey}.`);
  if (ev.auth) {
    lines.push(`Auth check ${ev.auth.endpoint} at ${ev.auth.checkedAt} returned HTTP ${ev.auth.status} for ${ev.auth.displayName}. Display name only is recorded; no credential appears in this evidence.`);
  }
  if (ev.projectComponents) {
    lines.push(`Project components read live at ${ev.projectComponents.checkedAt}: ${fmtList(ev.projectComponents.components)}. ${ev.projectComponents.note}`);
  }
  lines.push("");
  lines.push("## Dedicated live run issues");
  lines.push("");
  for (const issue of ev.issues) {
    lines.push(`- ${issue.role}: ${issue.key} ${issue.url} (${issue.createdThisRun ? "created this run" : "reused by exact summary match"}), labelled tidyliverun. ${issue.proves}`);
  }
  lines.push("");
  if (ev.seedMemory) {
    lines.push("## Seeded precedent");
    lines.push("");
    lines.push(`${ev.seedMemory.note} Record ${ev.seedMemory.record.issueKey}: ${ev.seedMemory.record.summary}, recorded as a ${ev.seedMemory.record.priority} priority ${ev.seedMemory.record.category} for ${ev.seedMemory.record.component}, decided at ${ev.seedMemory.record.decidedAt}.`);
    lines.push("");
  }
  if (ev.scan) {
    lines.push("## Scan");
    lines.push("");
    lines.push(`${ev.scan.scope} Fetched ${ev.scan.fetchedCount} at ${ev.scan.at}; new keys ${fmtList(ev.scan.newKeys)}; already triaged ${fmtList(ev.scan.alreadyTriagedKeys)}.`);
    for (const c of ev.scan.classifications) {
      lines.push(`- ${c.issueKey}: ${c.priority} priority ${c.category} for ${c.component}, labels ${fmtList(c.suggestedLabels)}, precedent ${c.precedent ? c.precedent.issueKey : "none"}, rubric ${c.rubricCall.priority} ${c.rubricCall.category}.`);
    }
    lines.push("");
  }

  const approve = ev.steps.approve;
  if (approve) {
    lines.push("## Approve run");
    lines.push("");
    lines.push(`${approve.issueKey} ${approve.url}. Proposal ${approve.decidedProposal.id} requested by rovo, approved by the named approver account ${approve.decidedProposal.decidedBy} at ${approve.decidedProposal.decidedAt}.`);
    lines.push(`Classification: ${approve.classification.summary} Precedent quote: ${approve.classification.precedent?.quote ?? "none"}`);
    lines.push(snapshotLine("Before", approve.before));
    lines.push(`Plan: already applied ${approve.plan.alreadyApplied}; labels added ${fmtList(approve.plan.addLabels)}; priority set ${approve.plan.setPriority ?? "unchanged"}; component set ${approve.plan.setComponent ?? "none"}; component skipped ${approve.plan.skippedComponent ?? "none"}; notes ${fmtList(approve.plan.notes)}; delta ${approve.plan.deltaSummary || "none"}.`);
    lines.push(`Writes: ${approve.writes.map((w) => `${w.method} ${w.path} HTTP ${w.status} at ${w.at}`).join("; ")}.`);
    lines.push(snapshotLine("After", approve.after));
    lines.push(`Receipt comment read back: ${approve.receiptComment ?? "not found"}`);
    lines.push("");
  }

  const second = ev.steps.secondApply;
  if (second) {
    lines.push("## Second apply of the same proposal");
    lines.push("");
    lines.push(`${second.issueKey} ${second.url}, proposal ${second.proposalId} at ${second.at}. Plan already applied ${second.plan.alreadyApplied}, empty ${second.plan.isEmpty}, comment ${second.plan.comment ?? "none"}, notes ${fmtList(second.plan.notes)}. Writes executed: ${second.writes.length}.`);
    lines.push(snapshotLine("Before", second.before));
    lines.push(snapshotLine("After", second.after));
    lines.push("");
  }

  const override = ev.steps.override;
  if (override) {
    lines.push("## Override run");
    lines.push("");
    lines.push(`${override.issueKey} ${override.url}. Proposed call ${override.decidedProposal.proposedCall.priority} priority ${override.decidedProposal.proposedCall.category} for ${override.decidedProposal.proposedCall.component}, labels ${fmtList(override.decidedProposal.proposedCall.labels)}. Override call ${override.decidedProposal.finalCall.priority} priority ${override.decidedProposal.finalCall.category} for ${override.decidedProposal.finalCall.component}, labels ${fmtList(override.decidedProposal.finalCall.labels)}. Changed fields ${fmtList(override.decidedProposal.overrideFields)}, decided by ${override.decidedProposal.decidedBy} at ${override.decidedProposal.decidedAt}.`);
    lines.push(snapshotLine("Before", override.before));
    lines.push(`Plan: labels added ${fmtList(override.plan.addLabels)}; priority set ${override.plan.setPriority ?? "unchanged"}; component set ${override.plan.setComponent ?? "none"}; component skipped ${override.plan.skippedComponent ?? "none"}; notes ${fmtList(override.plan.notes)}; delta ${override.plan.deltaSummary || "none"}.`);
    lines.push(`Writes: ${override.writes.map((w) => `${w.method} ${w.path} HTTP ${w.status} at ${w.at}`).join("; ")}.`);
    lines.push(snapshotLine("After", override.after));
    lines.push(`Receipt comment read back: ${override.receiptComment ?? "not found"}`);
    lines.push("");
  }

  const follow = ev.steps.followUp;
  if (follow) {
    const learned = follow.classificationAfterOverrideDecision;
    lines.push("## Follow up issue learns the override");
    lines.push("");
    lines.push(`${follow.issueKey} ${follow.url}. Before the override decision it classified as ${follow.classificationBeforeOverrideDecision.priority} priority ${follow.classificationBeforeOverrideDecision.category}. After, it classifies as ${learned.priority} priority ${learned.category} for ${learned.component}, labels ${fmtList(learned.suggestedLabels)}, while the rubric alone still reads ${learned.rubricCall.priority} ${learned.rubricCall.category} and the contradiction flag is ${learned.contradiction.flagged} on ${fmtList(learned.contradiction.fields)}.`);
    lines.push(`Precedent cited: ${learned.precedent?.quote ?? "none"} Match score ${learned.precedent?.matchScore ?? "none"}, overridden ${learned.precedent?.overridden ?? "none"}.`);
    lines.push(`${follow.note} Pending proposal ${follow.pendingProposal.id} requested by ${follow.pendingProposal.requestedBy}.`);
    lines.push(snapshotLine("Before", follow.before));
    lines.push(snapshotLine("After", follow.after));
    lines.push("");
  }

  const freeze = ev.steps.freeze;
  if (freeze) {
    lines.push("## Freeze test");
    lines.push("");
    lines.push(`${freeze.issueKey} ${freeze.url}. Freeze set by ${freeze.frozenSettings.frozenBy} at ${freeze.frozenSettings.frozenAt}, reason ${freeze.frozenSettings.reason}.`);
    lines.push(`Decide attempt while frozen: ${freeze.decideAttempt.error ? `${freeze.decideAttempt.error.name} ${freeze.decideAttempt.error.code}: ${freeze.decideAttempt.error.message}` : "not blocked"}`);
    lines.push(`Apply attempt while frozen again: ${freeze.applyAttempt.error ? `${freeze.applyAttempt.error.name} ${freeze.applyAttempt.error.code}: ${freeze.applyAttempt.error.message}` : "not blocked"} ${freeze.applyAttempt.note}`);
    lines.push(snapshotLine("Before", freeze.before));
    lines.push(snapshotLine("After", freeze.after));
    lines.push(`Final settings frozen ${freeze.finalSettings.frozen}, unfrozen by ${freeze.finalSettings.unfrozenBy} at ${freeze.finalSettings.unfrozenAt}. ${freeze.note}`);
    lines.push("");
  }

  const self = ev.steps.selfApproval;
  if (self) {
    lines.push("## Self approval test");
    lines.push("");
    lines.push(`${self.issueKey} ${self.url}. Proposal ${self.proposal.id} requested by ${self.proposal.requestedBy}, approval attempted by the same account. Result: ${self.error ? self.error.message : "not blocked"}. ${self.note}`);
    lines.push("");
  }

  lines.push("## Decision log and rates");
  lines.push("");
  lines.push(`Script local append only log holds ${ev.decisionLog.length} entries: ${ev.decisionLog.map((e) => `${e.issueKey} ${e.decision} ${e.applyStatus}`).join("; ") || "none"}. The second apply attempt is logged as its own entry, as the adapter does.`);
  if (ev.agreementStats) {
    lines.push(`Agreement stats over that log: total ${ev.agreementStats.total}, approved ${ev.agreementStats.approved}, overridden ${ev.agreementStats.overridden}, rejected ${ev.agreementStats.rejected}, agreement rate ${ev.agreementStats.agreementRate}, override rate ${ev.agreementStats.overrideRate}.`);
  }
  lines.push("");
  lines.push("## Checks");
  lines.push("");
  for (const c of ev.checks) {
    lines.push(`- ${c.passed ? "Pass" : "Fail"}: ${c.name}. ${c.detail}`);
  }
  if (ev.failures.length) {
    lines.push("");
    lines.push("## Failures");
    lines.push("");
    for (const failure of ev.failures) lines.push(`- ${failure}`);
  }
  lines.push("");
  lines.push("## Honest limits");
  lines.push("");
  for (const limit of ev.limits) lines.push(`- ${limit}`);
  lines.push("");
  lines.push("## Remaining second account items");
  lines.push("");
  for (const item of ev.remainingSecondAccountItems) lines.push(`- ${item}`);
  lines.push("");
  lines.push("Full machine readable evidence, including every classification, proposal, plan, write, timestamp and before and after snapshot, is in tidy/experiment/live-run-evidence.json. The script is tidy/experiment/live-run.mjs and is safe to rerun: live run issues are reused by exact summary match.");
  lines.push("");
  return lines.join("\n");
}

let fatal = null;
try {
  await main();
} catch (error) {
  fatal = error;
  evidence.failures.push(`Fatal: ${error.message}`);
  console.error(`Live run failed: ${error.message}`);
}
evidence.finishedAt = now();
writeFileSync(EVIDENCE_JSON, `${JSON.stringify(evidence, null, 2)}\n`);
mkdirSync(dirname(EVIDENCE_MD), { recursive: true });
writeFileSync(EVIDENCE_MD, renderMarkdown(evidence));
const passed = evidence.checks.filter((c) => c.passed).length;
console.log(`Evidence written: ${passed} of ${evidence.checks.length} checks passed.`);
console.log(`JSON ${EVIDENCE_JSON}`);
console.log(`Markdown ${EVIDENCE_MD}`);
if (fatal || evidence.failures.length) process.exit(1);
