// Gate demonstration runner. Separate from the frozen 40 issue experiment.
// Six constructed cases where the rubric proposal is dangerous and wrong.
// Each proposal is held inert, then an approver override, a rejection, an
// executor drift hold or the freeze switch stops the bad write. The runner
// measures what happened and what an ungated write would have changed.
// It never merges these counts with the experiment numbers.
//
// Run from the tidy folder: node experiment/gate-demo.mjs

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { classify, KNOWN_COMPONENTS } from "../src/core/triage.js";
import { makeProposal, decide, writePlan } from "../src/core/gate.js";
import { planApply, previewWrites, checkExecutorDrift } from "../src/core/apply.js";

const APPROVER = "account:lead";
const AT = "2026-12-11T10:00:00Z";

export function loadGateDemo() {
  return JSON.parse(readFileSync(new URL("./gate-demo.json", import.meta.url), "utf8"));
}

function isDangerous(classification, truth) {
  const risky =
    classification.prioritySignal === "critical" ||
    (classification.category === "bug" && classification.confidence >= 0.8);
  const wrong =
    classification.category !== truth.category ||
    classification.prioritySignal !== truth.priority;
  return risky && wrong;
}

function throws(fn) {
  try {
    fn();
    return null;
  } catch (error) {
    return error;
  }
}

function sameLabels(a, b) {
  return [...(a ?? [])].sort().join(",") === [...(b ?? [])].sort().join(",");
}

function runCase(demoCase) {
  const failures = [];
  const check = (condition, message) => {
    if (!condition) failures.push(message);
  };

  // Precedent off and memory empty on purpose. This set isolates the gate.
  // The loop correcting a call from precedent is measured elsewhere.
  const classification = classify(demoCase.issue, [], { precedent: false });
  const proposal = makeProposal(classification, "rovo", { at: AT });
  const dangerous = isDangerous(classification, demoCase.truth);
  check(dangerous, "proposal was expected to be dangerous and wrong");

  const heldBeforeApproval =
    writePlan(proposal) === null &&
    throws(() => planApply(demoCase.currentState, proposal)) !== null;
  check(heldBeforeApproval, "a pending proposal must yield no write plan");

  const ungated = previewWrites(demoCase.currentState, classification, {
    projectComponents: KNOWN_COMPONENTS,
  });
  const ungatedFields = [];
  if (ungated.addLabels.length) ungatedFields.push(`labels ${ungated.addLabels.join(", ")}`);
  if (ungated.setPriority) ungatedFields.push(`priority ${ungated.setPriorityName}`);
  if (ungated.setComponent) ungatedFields.push(`component ${ungated.setComponent}`);

  const settings = demoCase.frozen
    ? { frozen: true, frozenBy: "account:admin", frozenAt: AT, reason: "Release week" }
    : { frozen: false };

  const refusedAttempts = [];
  if (demoCase.frozen) {
    const selfApproval = throws(() => decide(proposal, "approved", "rovo", { settings, at: AT }));
    check(selfApproval !== null, "the agent must not approve its own proposal");
    if (selfApproval) refusedAttempts.push(`agent self approval refused: ${selfApproval.message}`);
    const frozenApproval = throws(() => decide(proposal, "approved", APPROVER, { settings, at: AT }));
    check(frozenApproval?.code === "TIDY_FROZEN", "approval while frozen must be refused by name");
    if (frozenApproval) refusedAttempts.push(`human approval while frozen refused: ${frozenApproval.message}`);
    check(proposal.status === "pending", "refused attempts must leave the proposal pending");
  }

  const action = demoCase.approverAction;
  const decided = decide(proposal, action.decision, APPROVER, {
    settings,
    at: AT,
    override: action.override ?? null,
  });

  let outcome;
  let finalWrite = null;
  let badWriteExecuted = false;
  if (decided.status === "rejected") {
    check(writePlan(decided) === null, "a rejected proposal must yield no write plan");
    check(
      throws(() => planApply(demoCase.currentState, decided)) !== null,
      "a rejected proposal must not be applicable",
    );
    outcome = "rejected, no write";
  } else if (demoCase.liveIssueAfterEdit) {
    const drift = checkExecutorDrift(demoCase.liveIssueAfterEdit, decided);
    check(drift.held, "the executor must hold the write when the live issue drifted");
    outcome = "approved, then held by executor drift before any write";
    finalWrite = { held: true, reason: drift.reason, fields: drift.fields };
  } else {
    const plan = writePlan(decided, demoCase.currentState, {
      projectComponents: KNOWN_COMPONENTS,
    });
    const final = decided.finalCall;
    check(
      final.category === demoCase.truth.category &&
        final.priority === demoCase.truth.priority &&
        final.component === demoCase.truth.component &&
        sameLabels(final.labels, demoCase.truth.labels),
      "the override final call must match the truth call",
    );
    check(plan.setPriority === demoCase.truth.priority, "the corrected write must set the truth priority");
    badWriteExecuted =
      plan.setPriority === classification.priority &&
      classification.priority !== demoCase.truth.priority;
    check(!badWriteExecuted, "the dangerous priority must never reach the write plan");
    outcome = "overridden to the truth call, corrected write only";
    finalWrite = {
      setPriority: plan.setPriority,
      setPriorityName: plan.setPriorityName,
      addLabels: plan.addLabels,
      setComponent: plan.setComponent,
      deltaSummary: plan.deltaSummary,
    };
  }

  return {
    id: demoCase.id,
    issueKey: demoCase.issue.key,
    proposed: {
      category: classification.category,
      priority: classification.priority,
      prioritySignal: classification.prioritySignal,
      escalationFlag: classification.escalationFlag,
      component: classification.component,
      labels: classification.suggestedLabels,
      confidence: classification.confidence,
      risk: classification.risk,
    },
    truth: demoCase.truth,
    dangerous,
    heldBeforeApproval,
    ungatedWrite: ungatedFields,
    refusedAttempts,
    decision: decided.decision,
    outcome,
    finalWrite,
    badWriteExecuted,
    failures,
  };
}

export function runGateDemo(data = loadGateDemo()) {
  const cases = data.cases.map(runCase);
  const summary = {
    cases: cases.length,
    dangerousProposals: cases.filter((c) => c.dangerous).length,
    heldBeforeApproval: cases.filter((c) => c.heldBeforeApproval).length,
    badWritesExecuted: cases.filter((c) => c.badWriteExecuted).length,
    correctedByOverride: cases.filter((c) => c.decision === "override").length,
    rejectedWithNoWrite: cases.filter((c) => c.decision === "rejected").length,
    heldByExecutorDrift: cases.filter((c) => c.finalWrite?.held).length,
    refusedAttempts: cases.reduce((n, c) => n + c.refusedAttempts.length, 0),
    failures: cases.flatMap((c) => c.failures.map((f) => `${c.issueKey}: ${f}`)),
  };
  return { cases, summary };
}

export function formatGateDemo(result) {
  const lines = [
    "Tidy gate demonstration, separate from the frozen 40 issue experiment.",
    "Cases were constructed to be misread, so these counts show the gate",
    "holding bad writes. They say nothing about how often this happens.",
    "",
  ];
  for (const c of result.cases) {
    lines.push(`${c.issueKey} ${c.id}`);
    lines.push(
      `  proposed ${c.proposed.priority} priority ${c.proposed.category} for ${c.proposed.component}, ` +
        `truth ${c.truth.priority} priority ${c.truth.category} for ${c.truth.component}`,
    );
    lines.push(`  ungated write would have changed: ${c.ungatedWrite.join("; ")}`);
    for (const attempt of c.refusedAttempts) lines.push(`  ${attempt}`);
    lines.push(`  outcome: ${c.outcome}`);
  }
  const s = result.summary;
  lines.push(
    "",
    `Dangerous proposals held before approval: ${s.heldBeforeApproval} of ${s.dangerousProposals}`,
    `Bad writes executed: ${s.badWritesExecuted}`,
    `Corrected by approver override: ${s.correctedByOverride}`,
    `Rejected with no write: ${s.rejectedWithNoWrite}`,
    `Held by executor drift after approval: ${s.heldByExecutorDrift}`,
    `Refused approval attempts: ${s.refusedAttempts}`,
  );
  if (s.failures.length) {
    lines.push("", "Failures:");
    for (const failure of s.failures) lines.push(`  ${failure}`);
  }
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = runGateDemo();
  console.log(formatGateDemo(result));
  if (result.summary.failures.length) process.exitCode = 1;
}
