// Personal data reporting helpers. Tidy stores approver display names
// beside accountIds in proposals, decision memory and the decision log.
// Atlassian requires those accounts to be reported weekly through the
// Personal Data Reporting API, and stored names erased when an account
// is reported closed or updated.

const NAME_FIELDS = ["decidedByName", "actorName"];

function recordsFrom({ proposals = {}, memory = [], log = [] } = {}) {
  return [
    ...Object.values(proposals ?? {}),
    ...(Array.isArray(memory) ? memory : []),
    ...(Array.isArray(log) ? log : []),
  ].filter((r) => r && typeof r === "object");
}

function hasStoredName(record) {
  return NAME_FIELDS.some((f) => typeof record[f] === "string" && record[f].trim());
}

export function collectPersonalDataAccounts(state, now = new Date()) {
  const byAccount = new Map();
  for (const record of recordsFrom(state)) {
    const accountId = String(record.decidedBy ?? "").trim();
    if (!accountId || accountId === "rovo" || accountId === "unknown") continue;
    if (!hasStoredName(record)) continue;
    const at = Date.parse(record.decidedAt ?? record.at ?? "");
    const updatedAt = Number.isFinite(at) ? new Date(at).toISOString() : now.toISOString();
    const existing = byAccount.get(accountId);
    if (!existing || updatedAt < existing.updatedAt) {
      byAccount.set(accountId, { accountId, updatedAt });
    }
  }
  return [...byAccount.values()].sort((a, b) => a.accountId.localeCompare(b.accountId));
}

export function eraseStoredNames(state, accountIds) {
  const targets = new Set((accountIds ?? []).map(String));
  let erased = 0;
  const clean = (record) => {
    if (!record || typeof record !== "object") return record;
    if (!targets.has(String(record.decidedBy ?? ""))) return record;
    let changed = false;
    const next = { ...record };
    for (const field of NAME_FIELDS) {
      if (next[field] != null) { next[field] = null; changed = true; }
    }
    if (changed) erased += 1;
    return next;
  };
  const proposals = {};
  for (const [key, value] of Object.entries(state?.proposals ?? {})) proposals[key] = clean(value);
  return {
    proposals,
    memory: (Array.isArray(state?.memory) ? state.memory : []).map(clean),
    log: (Array.isArray(state?.log) ? state.log : []).map(clean),
    erased,
  };
}
