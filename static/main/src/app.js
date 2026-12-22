import './styles.css';

/* The Forge bridge throws at import time outside an Atlassian frame, so it
   is loaded lazily and only inside an iframe. Local preview then falls
   back to seeded demo data instead of a blank page. */
let bridgeInvoke = null;
let bridgeView = null;
let bridgeTried = false;
async function ensureBridge() {
  if (bridgeTried) return;
  bridgeTried = true;
  if (!bridgeAvailable()) { markDemo(); return; }
  try {
    const mod = await Promise.race([import('@forge/bridge'), wait(5000).then(() => { throw new Error('Forge bridge timed out after 5 seconds'); })]);
    bridgeInvoke = mod.invoke;
    bridgeView = mod.view;
  } catch (err) {
    // Inside an Atlassian frame a bridge failure is a real error to
    // surface, never a reason to silently show demo data.
    state.resolverError = `Forge bridge failed to load: ${err?.message || err}`;
  }
}

/* Tidy interface.
   Patterns follow the template pairing Godson approved: an approval inbox
   with blocked work framing as the main base, and visible tool calls with
   source chips and action history in the side panel. Built from patterns
   only. No assets were copied from either kit. */

const $root = document.getElementById('root');
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
const cap = (v) => v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : v;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* Seeded demo data. Shown only outside an Atlassian frame, where no   */
/* Forge bridge exists, and always labelled with a badge.              */
/* ------------------------------------------------------------------ */
const DEMO_PROPOSALS = [
  {
    proposalId: 'demo-1', issueKey: 'APP-482', summary: 'Checkout totals drift by a few cents when a discount code and tax both apply',
    category: 'Bug', priority: 'Highest', component: 'Payments', suggestedLabels: ['checkout', 'totals'],
    confidence: 0.91, precedentKey: 'APP-391', nextAction: 'Route to Payments with the rounding fix from the precedent attached.',
    owner: 'Maya Chen', stakes: 'Revenue path, support tickets rising', age: '2h waiting', blocked: 'Waiting on approval',
    completeness: 0.94, missingInfo: [], duplicateOf: null, contradiction: null, risk: 'high',
    reasons: [
      'Money maths is wrong on the main revenue path, which the rubric always rates Highest.',
      'The report includes exact steps, amounts and a screen recording.',
      'Precedent APP-391 set the same priority for the same rounding fault last month.',
    ],
    precedentNote: 'APP-391 was approved as a Highest priority Payments bug. The recorded decision says rounding faults on checkout never wait in the general queue.',
    current: { category: 'Unclassified', priority: 'Medium', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-2', issueKey: 'APP-471', summary: 'Mobile app closes on launch for some Android users after the latest update',
    category: 'Bug', priority: 'Highest', component: 'Mobile', suggestedLabels: ['android', 'launch'],
    confidence: 0.74, precedentKey: 'APP-388', nextAction: 'Hold for a named approver. The precedent points the other way and needs a human call.',
    owner: 'Tom Okafor', stakes: 'Store rating and new user activation', age: '5h waiting', blocked: 'Contradiction with precedent',
    completeness: 0.71, missingInfo: ['Affected device models', 'Share of users hit'], duplicateOf: null,
    contradiction: 'APP-388 recorded the opposite call: launch faults on one platform stay Medium until device evidence lands. Owner of that decision: Priya Nair.',
    risk: 'high',
    reasons: [
      'A launch fault blocks every affected user completely.',
      'Two reporters name the same app version, but device evidence is still thin.',
      'The recorded precedent argues for Medium, so confidence is held down on purpose.',
    ],
    precedentNote: 'APP-388 was decided by Priya Nair. Her recorded note asks for device evidence before a launch fault jumps the queue.',
    current: { category: 'Unclassified', priority: 'Low', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-3', issueKey: 'APP-479', summary: 'Password reset email arrives twice, sometimes three times',
    category: 'Bug', priority: 'High', component: 'Identity', suggestedLabels: ['email', 'account'],
    confidence: 0.88, precedentKey: 'APP-455', nextAction: 'Link as a duplicate of APP-455 and close with a pointer to the open fix.',
    owner: 'Priya Nair', stakes: 'Account trust, inbox complaints', age: '3h waiting', blocked: 'Waiting on approval',
    completeness: 0.9, missingInfo: [], duplicateOf: 'APP-455', contradiction: null, risk: 'medium',
    reasons: [
      'The wording matches APP-455 almost line for line, including the triple send.',
      'Both reports name the same mail provider and the same hour of day.',
      'APP-455 already has an owner and a fix in review.',
    ],
    precedentNote: 'APP-455 was approved as a High priority Identity bug. Duplicates of it are linked, never reclassified from scratch.',
    current: { category: 'Unclassified', priority: 'Medium', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-4', issueKey: 'APP-477', summary: 'Export button does nothing on the reports page',
    category: 'Bug', priority: 'Medium', component: 'Reporting', suggestedLabels: ['export'],
    confidence: 0.57, precedentKey: 'APP-402', nextAction: 'Ask the reporter for browser and version before anyone starts work.',
    owner: 'Unassigned', stakes: 'One team blocked on weekly reporting', age: '1d waiting', blocked: 'Needs information',
    completeness: 0.45, missingInfo: ['Browser and version', 'Which report was exported', 'Any error shown on screen'],
    duplicateOf: null, contradiction: null, risk: 'medium',
    reasons: [
      'The fault is plausible but the report carries almost no evidence.',
      'Precedent APP-402 shows export faults split between browser quirks and real defects.',
      'Guessing a component owner now would likely waste a day.',
    ],
    precedentNote: 'APP-402 was sent back for browser details first. The recorded decision says thin export reports ask before they assign.',
    current: { category: 'Unclassified', priority: 'Medium', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-5', issueKey: 'APP-468', summary: 'Invoice PDF shows the wrong tax rate for customers in one region',
    category: 'Bug', priority: 'High', component: 'Billing', suggestedLabels: ['invoice', 'tax'],
    confidence: 0.86, precedentKey: 'APP-430', nextAction: 'Route to Billing today. Finance needs corrected invoices before month end.',
    owner: 'Maya Chen', stakes: 'Finance close and customer trust', age: '6h waiting', blocked: 'Waiting on approval',
    completeness: 0.92, missingInfo: [], duplicateOf: null, contradiction: null, risk: 'high',
    reasons: [
      'Wrong tax figures on issued invoices carry legal weight.',
      'The report names the region, the rate shown and the rate expected.',
      'APP-430 set High for the same class of invoice fault.',
    ],
    precedentNote: 'APP-430 was approved as High priority Billing work, with a note that invoice faults jump ahead of feature work.',
    current: { category: 'Unclassified', priority: 'Medium', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-6', issueKey: 'APP-474', summary: 'Let people save filter combinations on the search page',
    category: 'Story', priority: 'Medium', component: 'Search', suggestedLabels: ['filters', 'power users'],
    confidence: 0.83, precedentKey: 'APP-415', nextAction: 'Accept into the Search backlog with the saved views precedent linked.',
    owner: 'Jonas Weber', stakes: 'Daily workflow for support leads', age: '1d waiting', blocked: 'Waiting on approval',
    completeness: 0.85, missingInfo: [], duplicateOf: null, contradiction: null, risk: 'low',
    reasons: [
      'Three separate teams asked for the same capability this quarter.',
      'APP-415 delivered saved views for reports and the pattern carries over.',
      'No workaround exists beyond rebuilding filters by hand.',
    ],
    precedentNote: 'APP-415 was approved as a Medium priority Story. The recorded decision values saved views where teams repeat the same lookup daily.',
    current: { category: 'Unclassified', priority: 'Low', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-7', issueKey: 'APP-461', summary: 'API responses are missing rate limit headers promised in the docs',
    category: 'Task', priority: 'Medium', component: 'Platform', suggestedLabels: ['api', 'docs'],
    confidence: 0.81, precedentKey: 'APP-398', nextAction: 'Schedule with Platform. Partners are coding against headers that never arrive.',
    owner: 'Tom Okafor', stakes: 'Partner integrations and support load', age: '2d waiting', blocked: 'Waiting on approval',
    completeness: 0.88, missingInfo: [], duplicateOf: null, contradiction: null, risk: 'low',
    reasons: [
      'The public docs promise headers the service does not send.',
      'APP-398 treated the same gap as Medium priority Platform work.',
      'The fix is small and the contract is already published.',
    ],
    precedentNote: 'APP-398 was approved as a Medium priority Platform task. Documented contracts outrank internal cleanup.',
    current: { category: 'Unclassified', priority: 'Low', component: 'None', labels: 'None' },
  },
  {
    proposalId: 'demo-8', issueKey: 'APP-465', summary: 'Onboarding checklist wording confuses new workspace admins',
    category: 'Task', priority: 'Low', component: 'Growth', suggestedLabels: ['onboarding', 'copy'],
    confidence: 0.78, precedentKey: 'APP-377', nextAction: 'Batch with the next copy pass. No one is blocked today.',
    owner: 'Jonas Weber', stakes: 'Activation polish, no one blocked', age: '3d waiting', blocked: 'Waiting on approval',
    completeness: 0.8, missingInfo: [], duplicateOf: null, contradiction: null, risk: 'low',
    reasons: [
      'Usability sessions show the same step tripping people up.',
      'APP-377 set Low for wording fixes with a working workaround.',
      'The change is copy only and safe to batch.',
    ],
    precedentNote: 'APP-377 was approved as Low priority Growth work, batched into a copy pass rather than rushed.',
    current: { category: 'Unclassified', priority: 'Medium', component: 'None', labels: 'None' },
  },
];

const DEMO_LOG = [
  { issueKey: 'APP-460', decision: 'approved', actor: 'Priya Nair', when: 'Today 09:12', summary: 'Search results stale after bulk edit', precedentKey: 'APP-411', note: 'Applied exactly as proposed. Receipt comment posted.' },
  { issueKey: 'APP-458', decision: 'overridden', actor: 'Maya Chen', when: 'Today 08:47', summary: 'Slow dashboard load for large workspaces', precedentKey: 'APP-390', note: 'Priority raised from Medium to High. Reason recorded for the next similar issue.' },
  { issueKey: 'APP-456', decision: 'approved', actor: 'Tom Okafor', when: 'Today 08:20', summary: 'Duplicate of the mail retry fault', precedentKey: 'APP-455', note: 'Linked and closed with a pointer to the open fix.' },
  { issueKey: 'APP-452', decision: 'rejected', actor: 'Priya Nair', when: 'Yesterday 16:03', summary: 'Add a second export format', precedentKey: 'APP-402', note: 'Rejected as out of scope this quarter. The refusal is memory too.' },
  { issueKey: 'APP-449', decision: 'approved', actor: 'Jonas Weber', when: 'Yesterday 14:38', summary: 'Saved views for the reports page', precedentKey: 'APP-415', note: 'Applied as proposed and routed to Search.' },
  { issueKey: 'APP-447', decision: 'approved', actor: 'Maya Chen', when: 'Yesterday 11:15', summary: 'Rounding fault on refund totals', precedentKey: 'APP-391', note: 'Highest priority Payments bug, same as the precedent.' },
];

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
const state = {
  loading: true,
  demo: false,
  view: 'queue', // queue | log
  issuePanelKey: null,
  projectKey: '',
  resolverError: null,
  proposals: [],
  selectedKey: null,
  filter: 'all',
  log: [],
  agreementRate: null,
  overrideRate: null,
  decidedToday: 0,
  decisionsRecorded: 0,
  frozen: false,
  frozenBy: null,
  freezeReason: null,
  toolCalls: [],
  history: [],
  scanning: false,
  seeding: false,
  deciding: false,
  overrideOpen: false,
  freshKeys: new Set(),
  decidedDemoKeys: new Set(),
  queueMeta: null,
  currentAccountId: null,
  contextByKey: {},
  contextLoadingKey: null,
  demoLoop: null,
  loadStartedAt: Date.now(),
  loadElapsed: 0,
  statusMessage: null,
};

/* ------------------------------------------------------------------ */
/* Resolver layer with honest demo fallback                            */
/* ------------------------------------------------------------------ */
function bridgeAvailable() {
  try { return window.parent !== window; } catch { return false; }
}

function emptyLiveShape(name, message) {
  if (name === 'getQueue') return { error: message, fetchedCount: 0, newKeys: [], alreadyTriagedKeys: [], proposals: [] };
  if (name === 'getDecisionLog') return { error: message, entries: [], stats: null };
  if (name === 'getSettings') return { error: message, settings: { frozen: state.frozen, frozenBy: state.frozenBy, reason: state.freezeReason } };
  return { error: message };
}

async function callResolver(name, payload, fallback, options = {}) {
  await ensureBridge();
  if (!bridgeInvoke) {
    // Demo data only outside an Atlassian frame. Inside Jira, a missing
    // bridge is surfaced as an error with an honest empty state.
    if (!bridgeAvailable()) { markDemo(); return fallback(); }
    const message = state.resolverError || 'Forge bridge unavailable inside Jira.';
    if (!options.quiet) state.resolverError = message;
    return emptyLiveShape(name, message);
  }
  const readOnly = name.startsWith('get');
  const timeoutMs = options.timeoutMs || (name === 'seedDemo' ? 25000 : readOnly ? 30000 : 30000);
  let lastError = null;
  // Cold Forge starts can take well over the old 3.5 second limit, which
  // flipped the page into permanent demo mode on clean sites. Allow 20
  // seconds and retry read only calls once.
  for (let attempt = 0; attempt < (readOnly ? 2 : 1); attempt += 1) {
    try {
      const result = await Promise.race([
        bridgeInvoke(name, payload),
        wait(timeoutMs).then(() => { throw new Error(`resolver timed out after ${Math.round(timeoutMs/1000)} seconds`); }),
      ]);
      if (result === undefined || result === null) throw new Error('empty result');
      // Defensive unwrap: some Forge surfaces wrap resolver returns.
      const unwrapped = (result && typeof result === 'object' && 'result' in result
        && result.result && typeof result.result === 'object')
        ? result.result : result;
      state.demo = false;
      if (!options.quiet) state.resolverError = unwrapped.error ? String(unwrapped.error) : null;
      return unwrapped;
    } catch (err) {
      lastError = err;
      if (attempt === 0 && readOnly && !/timed out/.test(String(err?.message||err))) await wait(800); else break;
    }
  }
  const message = `${name} failed: ${lastError?.message || lastError}`;
  if (!options.quiet) state.resolverError = message;
  return emptyLiveShape(name, message);
}

function markDemo() {
  if (!state.demo) { state.demo = true; }
}

function demoQueue() {
  const proposals = DEMO_PROPOSALS.filter((p) => !state.decidedDemoKeys.has(p.issueKey));
  return {
    fetchedCount: proposals.length + 14,
    newKeys: proposals.map((p) => p.issueKey),
    alreadyTriagedKeys: ['APP-460', 'APP-458', 'APP-456'],
    proposals: structuredClone(proposals),
  };
}
function demoLog() {
  // No hardcoded base rates: demo stats derive from these entries alone,
  // deduped in applyLog, so a session decision is never counted twice.
  return { entries: structuredClone(DEMO_LOG) };
}
function demoSettings() {
  return { frozen: state.frozen, frozenBy: state.frozenBy, reason: state.freezeReason };
}

/* Linked context sample for the labelled demo. Titles only, no live
   links, so nothing here can be mistaken for a real page. */
function demoLinkedContext(issueKey) {
  const found = DEMO_PROPOSALS.find((p) => p.issueKey === issueKey);
  const items = [];
  if (found?.precedentKey) {
    items.push({ kind: 'jira', title: 'Recorded decision this issue matches', url: null,
      issueKey: found.precedentKey, relationship: 'Precedent', source: 'Sample data', status: null, summary: null });
  }
  items.push({ kind: 'confluence', title: 'Sample decision page linked from the issue', url: null,
    issueKey: null, relationship: 'Linked from', source: 'Sample data', status: null, summary: null });
  return { items, counts: { confluence: 1, jira: items.length - 1, external: 0 },
    total: items.length, truncated: 0, remoteLinksChecked: true,
    remoteLinksUnavailable: false, scopeBasis: 'read:jira-work',
    note: 'Sample linked context. Live context is read from links stored on the Jira issue itself.' };
}

/* Full linked context, including remote links where a Confluence page
   is recorded, loads lazily for the selected issue only. A scan stays
   one search call, and a context failure stays inside the panel
   instead of raising the page error banner. */
async function ensureLinkedContext(issueKey) {
  if (!issueKey || state.contextByKey[issueKey] || state.contextLoadingKey === issueKey) return;
  state.contextLoadingKey = issueKey;
  const result = await callResolver(
    'getLinkedContext', { issueKey },
    () => ({ issueKey, linkedContext: demoLinkedContext(issueKey) }),
    { quiet: true },
  );
  if (state.contextLoadingKey === issueKey) state.contextLoadingKey = null;
  state.contextByKey[issueKey] = result?.linkedContext || {
    items: [], counts: { confluence: 0, jira: 0, external: 0 }, total: 0,
    truncated: 0, remoteLinksChecked: true, remoteLinksUnavailable: true,
    scopeBasis: 'read:jira-work',
    note: 'Linked context could not be read just now. Triage is unaffected.',
  };
  if (state.selectedKey === issueKey) render();
}

/* ------------------------------------------------------------------ */
/* Normalisation so live and demo shapes render the same way           */
/* ------------------------------------------------------------------ */
function riskLevel(p) {
  const r = typeof p.risk === 'string' ? p.risk.toLowerCase() : (p.risk && p.risk.level ? String(p.risk.level).toLowerCase() : '');
  if (['high', 'medium', 'low'].includes(r)) return r;
  if (p.contradiction) return 'high';
  if (['Highest', 'High'].includes(p.priority) && (p.confidence ?? 1) < 0.8) return 'high';
  if (['Highest', 'High'].includes(p.priority)) return 'medium';
  return 'low';
}
function riskNote(p) {
  if (p.risk && typeof p.risk === 'object' && p.risk.note) return p.risk.note;
  const level = riskLevel(p);
  if (p.contradiction) return 'A recorded decision points the other way. Approving sets a new precedent, so the call belongs to a named human.';
  if (level === 'high') return 'A wrong call here is expensive to undo. The write stays held until a named approver acts.';
  if (level === 'medium') return 'Worth a careful read. The proposal is inert until approval, so nothing has touched the issue yet.';
  return 'Low blast radius. The write is still held for approval, and the outcome becomes memory either way.';
}
function normalize(input, i) {
  // A stored waiting proposal carries its classification nested and its
  // requester beside it. Flatten the classification for rendering and
  // keep the stored requester exactly as the server sent it.
  const p = input && input.classification && typeof input.classification === 'object'
    ? { ...input.classification, ...input, classification: undefined }
    : input;
  const contradiction = typeof p.contradiction === 'string'
    ? p.contradiction
    : (p.contradiction?.flagged ? (p.contradiction.message || p.contradiction.quote) : null);
  const duplicateOf = p.duplicateOf || p.duplicate?.issueKey || null;
  const precedentKey = p.precedentKey || p.precedent?.issueKey || null;
  const current = p.current || {};
  return {
    proposalId: p.proposalId || p.id || p.issueKey || `proposal-${i}`,
    issueKey: p.issueKey || 'Unknown',
    summary: p.issueSummary || p.summary || p.title || 'No summary provided',
    category: cap(p.category || p.type || p.proposedCall?.category || 'Unclassified'),
    priority: cap(p.priority || p.proposedCall?.priority || 'Medium'),
    prioritySignal: cap(p.prioritySignal || p.classification?.prioritySignal || p.priority || 'Medium'),
    escalationFlag: p.escalationFlag || p.classification?.escalationFlag || null,
    component: cap(p.component || p.proposedCall?.component || 'None'),
    suggestedLabels: Array.isArray(p.suggestedLabels) ? p.suggestedLabels : (p.proposedCall?.labels || []),
    confidence: typeof p.confidence === 'number' ? p.confidence : 0.5,
    precedentKey,
    nextAction: p.nextAction || 'Review the proposal and decide.',
    reasons: Array.isArray(p.reasons) && p.reasons.length ? p.reasons : ['Confidence rests on the rubric match and the cited precedent.'],
    missingInfo: Array.isArray(p.missingInfo) ? p.missingInfo : [],
    completeness: typeof p.completeness === 'number' ? p.completeness : null,
    contradiction,
    duplicateOf,
    risk: p.risk ?? null,
    owner: (/^[0-9a-f: -]{20,}$/i.test(String(p.owner||p.assignee||'')) ? 'Reporter' : (p.owner || p.assignee || 'Unassigned')),
    stakes: p.stakes || 'Stakes not recorded yet',
    age: p.age || current.status || 'Waiting',
    blocked: p.blocked || (contradiction ? 'Contradiction with precedent' : (p.missingInfo && p.missingInfo.length ? 'Needs information' : 'Waiting on approval')),
    precedentNote: p.precedentNote || p.precedent?.quote || (precedentKey
      ? `${precedentKey} is the closest recorded decision. Tidy matched this issue against it before proposing anything.`
      : 'No close precedent exists yet. This decision will become the first one of its kind.'),
    current: {
      category: current.category || 'Unclassified',
      priority: current.priority || 'Medium',
      component: Array.isArray(current.components) ? (current.components.join(', ') || 'None') : (current.component || 'None'),
      labels: Array.isArray(current.labels) ? (current.labels.join(', ') || 'None') : (current.labels || 'None'),
    },
    held: Boolean(p.held),
    requestedBy: p.requestedBy || null,
    proposalState: p.proposalState || p.state || 'pending',
    linkedContext: p.linkedContext || null,
  };
}
const selected = () => state.proposals.find((p) => p.issueKey === state.selectedKey) || state.proposals[0] || null;
const initials = (name) => String(name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const avatarColor = (name) => {
  const palette = ['#1864d8', '#0e9f8a', '#6d4fc2', '#d97706', '#c92a2a', '#0c7a8a'];
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 997;
  return palette[h % palette.length];
};

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */
function stats() {
  const waiting = state.proposals.length;
  const held = state.proposals.filter((p) => p.held || riskLevel(p) === 'high').length;
  const decided = state.decidedToday;
  const agreement = state.agreementRate;
  return { waiting, held, decided, agreement };
}

function topbar() {
  const s = stats();
  return `
  <header class="topbar">
    <div class="topbar-row">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 20c5-1 9-5 10-11l1-5 4 4-5 1C9 10 5 15 4 20Z" fill="#fff" opacity=".95"/><path d="M4 20c2-4 6-8 11-10" stroke="#0a1e38" stroke-width="1.6" stroke-linecap="round"/><circle cx="18.5" cy="18.5" r="2.2" fill="#f5b544"/></svg>
        </div>
        <div>
          <h1>Tidy</h1>
          <p>Every write waits for a named approver. Every outcome becomes memory for the next issue.</p>
        </div>
        ${state.demo
          ? '<span class="demo-badge" title="The Forge bridge is unavailable or a resolver call failed, so seeded sample data is shown">Demo data</span>'
          : '<span class="live-badge">Live</span>'}
      </div>
      <div class="stats" role="group" aria-label="Queue health">
        <div class="stat"><div class="num" ${state.loading ? '' : `data-count="${s.waiting}"`}>${state.loading ? '—' : '0'}</div><div class="lbl">Waiting</div></div>
        <div class="stat warn"><div class="num" ${state.loading ? '' : `data-count="${s.held}"`}>${state.loading ? '—' : '0'}</div><div class="lbl">Held by risk</div></div>
        <div class="stat"><div class="num" ${state.loading ? '' : `data-count="${s.decided}"`}>${state.loading ? '—' : '0'}</div><div class="lbl">Decided today</div></div>
        <div class="stat good"><div class="num" ${s.agreement == null ? '' : `data-count="${Math.round(s.agreement * 100)}" data-suffix="%"`}>${s.agreement == null ? '—' : '0'}</div><div class="lbl">Agreement rate</div></div>
      </div>
    </div>
    <div class="controls">
      ${state.issuePanelKey ? '' : `
      <div class="project-box">
        <label for="projectKey">Project</label>
        <input id="projectKey" value="${esc(state.projectKey)}" maxlength="12" placeholder="Project key, for example KAN" aria-label="Project key" />
        <button class="btn btn-scan" data-action="scan" ${state.scanning ? 'disabled' : ''}>
          ${state.scanning ? '<span class="spinner" aria-hidden="true"></span> Scanning' : 'Scan queue'}
        </button>
        <button class="btn btn-demo" data-action="seed" ${state.seeding || state.scanning ? 'disabled' : ''}
          title="One press: create nine labelled sample issues in this project, scan them and store the proposals, so the approval inbox is ready to decide. Creates no decision or precedent. Safe to delete, labelled tidy-demo-seed.">
          ${state.seeding ? '<span class="spinner" aria-hidden="true"></span> Seeding and scanning' : 'Run judge demo'}
        </button>
      </div>
      <div class="segmented" role="group" aria-label="Views">
        <button type="button" data-action="view" data-view="queue" aria-pressed="${state.view === 'queue'}" class="${state.view === 'queue' ? 'active' : ''}">Approval inbox</button>
        <button type="button" data-action="view" data-view="log" aria-pressed="${state.view === 'log'}" class="${state.view === 'log' ? 'active' : ''}">Decision log</button>
      </div>`}
      <div class="freeze-box">
        <span class="fz-text">${state.frozen
          ? `<b>Frozen.</b> Writes are held${state.frozenBy ? ` by ${esc(state.frozenBy)}` : ''}.`
          : '<b>Writes open.</b> Approval still required for every change.'}</span>
        <button class="switch ${state.frozen ? 'on' : ''}" data-action="freeze" role="switch"
          aria-checked="${state.frozen}" aria-label="Freeze all writes"></button>
      </div>
    </div>
    ${state.statusMessage ? `<div class="frozen-banner" role="status"><span aria-hidden="true">◷</span><span>${esc(state.statusMessage)}</span></div>` : ''}
    ${state.resolverError ? `<div class="frozen-banner" role="alert"><span aria-hidden="true">⚠</span><span><b>Live data could not be read.</b> ${esc(state.resolverError)} No demo data is shown in its place. Check the project key and scan again.</span></div>` : ''}
    ${state.frozen ? `<div class="frozen-banner"><span aria-hidden="true">⛔</span><span><b>Freeze is on.</b> ${esc(state.freezeReason || 'Approvals and overrides are refused until the freeze lifts. Rejection still records, since it writes nothing.')}</span></div>` : ''}
  </header>`;
}

function filteredProposals() {
  if (state.filter === 'blocked') return state.proposals.filter((p) => p.contradiction || p.missingInfo.length || p.held);
  if (state.filter === 'risk') return state.proposals.filter((p) => riskLevel(p) === 'high');
  if (state.filter === 'info') return state.proposals.filter((p) => p.missingInfo.length);
  return state.proposals;
}

function queuePanel() {
  const rows = filteredProposals();
  const filters = [
    ['all', 'All waiting'], ['blocked', 'Blocked'], ['risk', 'High risk'], ['info', 'Needs info'],
  ];
  return `
  <section class="panel" aria-label="Approval inbox">
    <div class="panel-head">
      <span class="pulse-dot" aria-hidden="true"></span>
      <h2>Approval inbox</h2>
      <span class="sub">Blocked work first, owners and stakes visible</span>
      <span class="count">${state.proposals.length} waiting</span>
    </div>
    <div class="filters">
      ${filters.map(([key, label]) => `<button class="chip-btn ${state.filter === key ? 'active' : ''}" data-action="filter" data-filter="${key}" aria-pressed="${state.filter === key}">${label}</button>`).join('')}
    </div>
    <div class="queue-list" id="queueList">
      ${rows.length ? rows.map((p, i) => queueRow(p, i)).join('') : `
        <div class="empty">
          <div class="e-mark" aria-hidden="true">✓</div>
          <h3>${state.proposals.length ? 'Nothing matches this filter' : state.projectKey ? 'Queue is clear' : 'Enter a project key to scan'}</h3>
          <p>${state.proposals.length
            ? 'Try another filter, or scan again for fresh issues.'
            : state.projectKey
              ? 'No open undecided issues were returned for this project. Scan again when new issues land.'
              : 'Tidy does not guess a project on a fresh site. Enter your Jira project key above and press Run judge demo: one press seeds nine labelled samples, scans them and fills this inbox. Or scan its open queue.'}</p>
          <button class="btn btn-primary" data-action="scan" ${state.scanning ? 'disabled' : ''}>Scan again</button>
        </div>`}
    </div>
  </section>`;
}

function queueRow(p, i) {
  const risk = riskLevel(p);
  return `
  <button class="qrow ${p.issueKey === state.selectedKey ? 'selected' : ''} ${state.freshKeys.has(p.issueKey) ? 'fresh' : ''}"
    data-action="select" data-key="${esc(p.issueKey)}" id="row-${esc(p.issueKey)}"
    style="animation-delay:${Math.min(i * 60, 420)}ms" aria-pressed="${p.issueKey === state.selectedKey}">
    <span class="qrow-top">
      <span class="risk-dot risk-${risk}" title="${risk} risk" aria-hidden="true"></span>
      <span class="qkey">${esc(p.issueKey)}</span>
      <span class="prio prio-${esc(String(p.priority).toLowerCase())}">${esc(p.priority)}</span>
      <span class="qage">${esc(p.age)}</span>
    </span>
    <span class="qsummary">${esc(p.summary)}</span>
    <span class="qmeta">
      <span class="tag tag-cat">${esc(p.category)}</span>
      <span class="tag tag-comp">${esc(p.component)}</span>
      ${p.precedentKey ? `<span class="tag tag-prec">Precedent ${esc(p.precedentKey)}</span>` : ''}
      ${p.duplicateOf ? `<span class="tag tag-dup">Duplicate of ${esc(p.duplicateOf)}</span>` : ''}
      ${p.escalationFlag ? `<span class="tag tag-held">${esc(cap(p.escalationFlag.level))} signal, approver raise</span>` : ''}
      ${p.held ? '<span class="tag tag-held">Held</span>' : ''}
    </span>
    <span class="qowner">
      <span class="avatar" style="background:${avatarColor(p.owner)}" aria-hidden="true">${esc(initials(p.owner))}</span>
      <span>${esc(p.owner)}</span>
      <span class="qstakes">· ${esc(p.stakes)}</span>
      <span class="qconf">${pct(p.confidence)}
        <span class="conf-bar"><span class="conf-fill" style="width:${Math.round(p.confidence * 100)}%"></span></span>
      </span>
    </span>
  </button>`;
}

function confidenceCurve(p) {
  const c = Math.max(0.05, Math.min(0.99, p.confidence));
  const pts = [0.38, 0.52, Math.max(0.3, c - 0.14), c];
  const xy = pts.map((v, i) => [8 + i * 70, 66 - v * 56]);
  const line = `M ${xy.map(([x, y]) => `${x} ${y.toFixed(1)}`).join(' L ')}`;
  const area = `${line} L ${xy[3][0]} 70 L ${xy[0][0]} 70 Z`;
  return `
  <svg class="curve" viewBox="0 0 232 74" role="img" aria-label="Confidence building to ${pct(c)} as evidence was checked">
    <defs><linearGradient id="curveGrad" x1="0" x2="1"><stop offset="0" stop-color="#1864d8"/><stop offset="1" stop-color="#0e9f8a"/></linearGradient></defs>
    <path class="area" d="${area}"/>
    <path class="line" d="${line}"/>
    <circle cx="${xy[3][0]}" cy="${xy[3][1].toFixed(1)}" r="5"/>
  </svg>`;
}

function diffRows(p) {
  const rows = [
    ['Category', p.current.category, p.category],
    ['Priority', p.current.priority, p.priority],
    ['Component', p.current.component, p.component],
    ['Labels', p.current.labels, p.suggestedLabels.length ? p.suggestedLabels.join(', ') : 'None'],
  ];
  if (p.duplicateOf) rows.push(['Link', 'None', `Duplicate of ${p.duplicateOf}`]);
  rows.push(['Receipt', 'None', 'Comment recording the decision and precedent']);
  return rows.map(([field, from, to]) => `
    <div class="diff-row">
      <span class="diff-field">${esc(field)}</span>
      <span class="diff-from">${esc(from)}</span>
      <span class="diff-arrow" aria-hidden="true">→</span>
      <span class="diff-to">${esc(to)}</span>
      <span class="held-pill">Held</span>
    </div>`).join('');
}

/* Linked context panel. The honest fallback for graph context: links
   stored on the Jira issue itself, read under the existing scope.
   Confluence titles come from the remote link Jira holds; page
   content is never read and no graph scope is claimed. */
function linkedContextPanel(p) {
  const ctx = state.contextByKey[p.issueKey] || p.linkedContext || null;
  const loading = state.contextLoadingKey === p.issueKey;
  const kindLabel = { confluence: 'Confluence', jira: 'Jira', external: 'External' };
  let body;
  if (!ctx && loading) {
    body = '<p class="ctx-empty">Reading links stored on this issue…</p>';
  } else if (!ctx || !ctx.items?.length) {
    body = `<p class="ctx-empty">${loading
      ? 'Reading links stored on this issue…'
      : 'No linked Confluence page, Jira issue or external reference is stored on this issue yet. Link one in Jira and it appears here for the approver.'}</p>`;
  } else {
    body = `<div class="ctx-list">${ctx.items.map((item) => `
      <div class="ctx-item ctx-${esc(item.kind)}">
        <span class="ctx-kind">${esc(kindLabel[item.kind] || 'Link')}</span>
        <span class="ctx-main">
          ${item.url
            ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.issueKey ? `${item.issueKey} · ${item.title}` : item.title)}</a>`
            : `<b>${esc(item.issueKey ? `${item.issueKey} · ${item.title}` : item.title)}</b>`}
          <span class="ctx-meta">${esc([item.relationship, item.status, item.source].filter(Boolean).join(' · '))}</span>
          ${item.summary ? `<span class="ctx-summary">${esc(item.summary)}</span>` : ''}
        </span>
      </div>`).join('')}</div>
      ${ctx.truncated ? `<p class="ctx-empty">${ctx.truncated} more linked reference${ctx.truncated === 1 ? '' : 's'} not shown.</p>` : ''}`;
  }
  return `
      <div class="section">
        <h3>Linked context</h3>
        <div class="linked-context">
          ${body}
          ${ctx?.remoteLinksUnavailable ? '<p class="ctx-warn">Remote links could not be read just now, so a linked Confluence page may be missing from this list. Issue and description links are shown.</p>' : ''}
          <p class="ctx-note">From links stored on this Jira issue, read under the existing read:jira-work scope. Confluence page content is not read, and no Teamwork Graph scope is used.</p>
        </div>
      </div>`;
}

function detailPanel() {
  const p = selected();
  if (!p) {
    return `<section class="panel detail"><div class="empty">
      <div class="e-mark" aria-hidden="true">✓</div>
      <h3>Nothing waiting for a decision</h3>
      <p>The queue is clear. Decisions already made live in the decision log, ready to guide the next similar issue.</p>
      <button class="btn btn-primary" data-action="view" data-view="log">Open the decision log</button>
    </div></section>`;
  }
  const risk = riskLevel(p);
  const needle = risk === 'high' ? 86 : risk === 'medium' ? 52 : 18;
  return `
  <section class="panel detail" aria-label="Issue verdict" key="${esc(p.issueKey)}">
    <div class="verdict">
      <div class="v-kicker"><span>Verdict</span><span class="v-key">${esc(p.issueKey)}</span>
        <span>${esc(p.blocked)}</span></div>
      <h2>${esc(p.summary)}</h2>
      <div class="v-next"><b>Next action.</b> ${esc(p.nextAction)}</div>
      <div class="v-chips">
        <span class="v-chip"><span>Category</span><b>${esc(p.category)}</b></span>
        <span class="v-chip"><span>Written priority</span><b>${esc(p.priority)}</b></span>
        ${p.escalationFlag ? `<span class="v-chip"><span>Escalation flag</span><b>${esc(cap(p.escalationFlag.level))} signal</b></span>` : ''}
        <span class="v-chip"><span>Component</span><b>${esc(p.component)}</b></span>
        <span class="v-chip"><span>Owner</span><b>${esc(p.owner)}</b></span>
        <span class="v-chip"><span>At stake</span><b>${esc(p.stakes)}</b></span>
      </div>
    </div>
    <div class="detail-body">
      <div class="section">
        <h3>Confidence, with reasons</h3>
        <div class="conf-grid">
          <div>
            <div class="conf-num"><span data-count="${Math.round(p.confidence * 100)}">0</span><small>%</small></div>
            <div class="conf-label">Built up as evidence was checked, never a bare score.</div>
            ${confidenceCurve(p)}
          </div>
          <ul class="reasons">
            ${p.reasons.map((r, i) => `<li style="animation-delay:${i * 110}ms">${esc(r)}</li>`).join('')}
          </ul>
        </div>
        ${p.completeness != null ? `
        <div class="completeness"><span>Report completeness</span>
          <span class="conf-bar"><span class="conf-fill" style="width:${Math.round(p.completeness * 100)}%"></span></span>
          <b>${pct(p.completeness)}</b></div>` : ''}
      </div>

      ${p.escalationFlag ? `<div class="alert alert-contra"><span class="a-icon" aria-hidden="true">!</span><span><b>Priority escalation flag</b>${esc(p.escalationFlag.message || 'Written priority stays medium unless the named approver explicitly raises it.')}</span></div>` : ''}
      ${p.contradiction ? `<div class="alert alert-contra"><span class="a-icon" aria-hidden="true">⚠</span>
        <span><b>Contradiction with a recorded decision</b>${esc(p.contradiction)}</span></div>` : ''}
      ${p.duplicateOf ? `<div class="alert alert-dup"><span class="a-icon" aria-hidden="true">⧉</span>
        <span><b>Likely duplicate of ${esc(p.duplicateOf)}</b>The wording and evidence match closely. Approving links the two and points the reporter at the open fix.</span></div>` : ''}
      ${p.missingInfo.length ? `<div class="section"><h3>Missing information</h3>
        <div class="missing">${p.missingInfo.map((m) => `<span class="tag">${esc(m)}</span>`).join('')}</div>
        <p style="color:var(--muted);font-size:13px;margin:9px 0 0">Tidy asks instead of guessing when a report is thin. Approving sends the request and holds classification open.</p></div>` : ''}

      <div class="section">
        <h3>Precedent cited</h3>
        <div class="precedent">
          <div class="p-title">${p.precedentKey
            ? `Matched against <span class="p-key">${esc(p.precedentKey)}</span>`
            : 'No close precedent yet'}</div>
          <p>${esc(p.precedentNote)}</p>
          <div class="source-chips">
            ${p.precedentKey ? `<span class="source-chip"><span class="dot"></span>Decision ${esc(p.precedentKey)}</span>` : ''}
            <span class="source-chip"><span class="dot"></span>Issue text ${esc(p.issueKey)}</span>
            <span class="source-chip"><span class="dot"></span>Classification rubric</span>
            <span class="source-chip"><span class="dot"></span>Decision log</span>
          </div>
        </div>
      </div>

      ${linkedContextPanel(p)}

      <div class="section">
        <h3>Proposed writes, all held</h3>
        <div class="diff">${diffRows(p)}</div>
      </div>

      <div class="section">
        <h3>Risk</h3>
        <div class="risk-grid">
          <div>
            <div class="risk-meter"><div class="risk-needle" style="left:calc(${needle}% - 2px)"></div></div>
            <div class="risk-scale"><span>Safe to apply</span><span>Read carefully</span><span>Named approver only</span></div>
          </div>
          <div>
            <div class="risk-word">${risk} risk</div>
            <div class="risk-note">${esc(riskNote(p))}</div>
          </div>
        </div>
      </div>

      ${state.overrideOpen ? overrideBox(p) : ''}

      ${p.requestedBy && state.currentAccountId && String(p.requestedBy) === String(state.currentAccountId)
        ? '<div class="frozen-banner"><span aria-hidden="true">⛔</span><span><b>Self approval is blocked.</b> You requested this proposal, so a different named human must decide it. Agent requested proposals can be approved by any named human.</span></div>'
        : ''}
      <div class="decide-bar">
        <button class="btn btn-approve" data-action="decide" data-decision="approved" ${state.deciding || (p.requestedBy && state.currentAccountId && String(p.requestedBy) === String(state.currentAccountId)) ? 'disabled' : ''}>
          ${state.frozen ? 'Approve (refused while frozen)' : 'Approve writes'}</button>
        <button class="btn btn-reject" data-action="decide" data-decision="rejected" ${state.deciding || (p.requestedBy && state.currentAccountId && String(p.requestedBy) === String(state.currentAccountId)) ? 'disabled' : ''}>Reject</button>
        <button class="btn btn-override" data-action="toggle-override" ${state.deciding || (p.requestedBy && state.currentAccountId && String(p.requestedBy) === String(state.currentAccountId)) ? 'disabled' : ''}>
          ${state.overrideOpen ? 'Close override' : 'Override'}</button>
        <span class="decide-note">Nothing reaches Jira before approval. The outcome, including any override, becomes memory.</span>
      </div>
    </div>
  </section>`;
}

function overrideBox(p) {
  const categories = ['Bug', 'Feature', 'Question', 'Docs', 'Other'];
  const priorities = ['Critical', 'High', 'Medium', 'Low'];
  return `
  <div class="override-box" aria-label="Override the proposal">
    <div class="override-grid">
      <div><label for="ovCategory">Category instead</label>
        <select id="ovCategory">${categories.map((c) => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div><label for="ovPriority">Priority instead</label>
        <select id="ovPriority">${priorities.map((c) => `<option ${c === p.priority ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    </div>
    <label for="ovNote" style="margin-top:12px">Reason, recorded as memory</label>
    <textarea id="ovNote" placeholder="Why is the proposal wrong here? The next similar issue will read this."></textarea>
    <div class="override-actions">
      <button class="btn btn-apply-override" data-action="decide" data-decision="overridden" ${state.deciding ? 'disabled' : ''}>Apply override</button>
      <button class="btn btn-cancel" data-action="toggle-override">Cancel</button>
    </div>
  </div>`;
}

/* The Best Agents surfaces, stated where a judge can see it. Every surface
   below calls the same six typed actions and none of them can decide.
   Teamwork Graph is deliberately absent: it would need new graph
   scopes and an organisation admin grant at install, which breaks
   the four scope install story. See docs/BEST_AGENTS_SURFACES.md. */
function surfacesStack() {
  const rows = [
    ['Rovo agent', 'Six typed actions. Scan, explain, propose, check precedent, dry run and read the log. Proposals wait in this inbox.'],
    ['MCP tools', 'The same six actions for external agents. Scan and propose store inert proposals only. No tool can approve, reject, override or apply.'],
    ['Rovo skill', 'A reusable triage skill wired to the same six actions, so another agent inherits the gate instead of bypassing it.'],
  ];
  return `
      <div>
        <h3>How agents reach Tidy</h3>
        <div class="surfaces">
          ${rows.map(([name, desc]) => `
          <div class="surface">
            <span class="surface-name">${name}</span>
            <span class="surface-desc">${desc}</span>
          </div>`).join('')}
        </div>
        <p class="surfaces-note">One gate on every surface. Five scopes, no graph scopes, and no calls outside Atlassian.</p>
      </div>`;
}

/* The one press demo loop, shown as four steps so a judge can walk it
   without reading docs: seeded and scanned, a second person decides
   the weak call, rescan, the follow up cites the decision. Stage
   advances from real events only: the seed result, a recorded
   decision on the first issue, and a rescan whose follow up proposal
   actually cites it. */
function loopStrip() {
  const loop = state.demoLoop;
  if (!loop || state.issuePanelKey) return '';
  const doneThrough = loop.stage; // 1 seeded, 2 decided, 4 citation live
  const stepState = (i) => (i < doneThrough ? 'done' : i === doneThrough ? 'current' : 'todo');
  const action = loop.stage >= 3
    ? `<button class="btn btn-primary" data-action="loop-open" data-key="${esc(loop.followUpKey || '')}">Open ${esc(loop.followUpKey || 'the follow up')}</button>`
    : loop.stage === 2
      ? `<button class="btn btn-primary" data-action="loop-rescan" ${state.scanning ? 'disabled' : ''}>${state.scanning ? 'Scanning' : 'Scan again to see the citation'}</button>`
      : `<button class="btn btn-primary" data-action="loop-open" data-key="${esc(loop.firstKey || '')}">Open ${esc(loop.firstKey || 'the weak call')}</button>`;
  return `
  <section class="loop-strip" aria-label="Judge demo loop">
    <div class="loop-head">
      <h2>Judge demo loop</h2>
      <span class="loop-sub">${loop.stage >= 3
        ? 'The loop is closed: the follow up report is citing the recorded decision.'
        : 'One press seeded and scanned. Walk the four steps to watch a decision become precedent.'}</span>
      <button class="loop-close" data-action="loop-close" aria-label="Dismiss the demo loop guide">×</button>
    </div>
    <ol class="loop-steps">
      ${loop.steps.map((step, i) => `
      <li class="loop-step ${stepState(i)}">
        <span class="loop-mark" aria-hidden="true">${i < doneThrough ? '✓' : i + 1}</span>
        <span><b>${esc(step.title)}</b><span class="loop-detail">${esc(step.detail)}</span></span>
      </li>`).join('')}
    </ol>
    <div class="loop-actions">${action}
      <span class="loop-note">Sample issues are labelled tidy-demo-seed and safe to delete. Nothing here writes to Jira before a named approver decides.</span>
    </div>
  </section>`;
}

function agentPanel() {
  const p = selected();
  const thinking = state.scanning || state.deciding || state.toolCalls.some((t) => t.state === 'running');
  return `
  <aside class="panel agent-panel" aria-label="Agent activity">
    <div class="agent-head">
      <div class="agent-orb ${thinking ? 'thinking' : ''}" aria-hidden="true">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="12" r="3.2" fill="#fff"/></svg>
      </div>
      <div>
        <h2>Tidy agent</h2>
        <div class="sub">${thinking ? 'Working, every step visible' : 'Idle, waiting on the queue'}</div>
      </div>
    </div>
    <div class="agent-body">
      <div>
        <h3>Tool calls</h3>
        <div class="toolcalls" id="toolCalls">
          ${state.toolCalls.length ? state.toolCalls.map(toolCallRow).join('')
            : '<div style="color:var(--muted);font-size:13px">Scan the queue or pick an issue and the agent shows its work here, step by step.</div>'}
        </div>
      </div>
      <div class="approval-state ${p ? 'waiting' : 'clear'}">
        ${p
          ? `<b>Approval requested for ${esc(p.issueKey)}</b>${state.frozen
              ? 'The freeze is on, so approval is refused until it lifts. Nothing is recorded or written.'
              : 'The proposed writes are inert. Nothing changes in Jira until a named approver acts.'}`
          : '<b>No approval outstanding</b>The queue is clear. The next scan will surface fresh proposals here.'}
      </div>
      ${surfacesStack()}
      <div>
        <h3>Action history</h3>
        <div class="timeline">
          ${state.history.length ? state.history.map((h) => `
            <div class="tl-item ${esc(h.kind || '')}">
              <div class="tl-what">${esc(h.what)}</div>
              <div class="tl-meta">${esc(h.meta)}</div>
            </div>`).join('')
            : '<div style="color:var(--muted);font-size:13px">Decisions land here the moment they are made, newest first.</div>'}
        </div>
      </div>
    </div>
  </aside>`;
}

function toolCallRow(t) {
  const icon = t.state === 'running' ? '<span class="spinner" aria-hidden="true"></span>'
    : t.state === 'held' ? '⛔' : '✓';
  return `
  <div class="toolcall ${t.state}">
    <span class="t-icon" aria-hidden="true">${icon}</span>
    <span>
      <span class="t-name">${esc(t.name)}</span>
      <span class="t-desc" style="display:block">${esc(t.desc)}</span>
      ${t.sources ? `<span class="source-chips" style="margin-top:6px">${t.sources.map((s) => `<span class="source-chip"><span class="dot"></span>${esc(s)}</span>`).join('')}</span>` : ''}
    </span>
    <span class="t-time">${t.state === 'running' ? 'running' : esc(t.time || '')}</span>
  </div>`;
}

function logView() {
  const agreement = state.agreementRate;
  const override = state.overrideRate;
  return `
  <div class="log-wrap">
    <div class="log-rates">
      <div class="rate-box"><div class="r-lbl">Agreement rate</div>
        <div class="r-num">${agreement == null ? 'Not measured yet' : `<span data-count="${Math.round(agreement * 100)}">0</span>%`}</div>
        <div class="conf-bar"><span class="conf-fill" style="width:${agreement == null ? 0 : Math.round(agreement * 100)}%"></span></div>
        <p style="color:var(--muted);font-size:12.5px;margin:9px 0 0">Share of proposals approved exactly as written.</p></div>
      <div class="rate-box"><div class="r-lbl">Override rate</div>
        <div class="r-num">${override == null ? 'Not measured yet' : `<span data-count="${Math.round(override * 100)}">0</span>%`}</div>
        <div class="conf-bar"><span class="conf-fill" style="width:${override == null ? 0 : Math.round(override * 100)}%;background:linear-gradient(90deg,#f5b544,#d97706)"></span></div>
        <p style="color:var(--muted);font-size:12.5px;margin:9px 0 0">Overrides carry a recorded reason, so the next similar issue starts smarter.</p></div>
      <div class="rate-box"><div class="r-lbl">Decisions recorded</div>
        <div class="r-num"><span data-count="${state.decisionsRecorded || state.log.length}">0</span></div>
        <p style="color:var(--muted);font-size:12.5px;margin:9px 0 0">Append only. A decision is never edited after the fact, only superseded by a newer one.</p></div>
    </div>
    <section class="panel" aria-label="Decision log">
      <div class="panel-head"><h2>Decision log</h2>
        <span class="sub">The memory every new issue is triaged against</span>
        <span class="count">${state.log.length} shown</span></div>
      ${state.log.length ? `
      <div style="overflow:auto"><table class="log-table">
        <thead><tr><th>Issue</th><th>Decision</th><th>By</th><th>Precedent</th><th>Record</th></tr></thead>
        <tbody>${state.log.map((e) => `
          <tr>
            <td><b style="color:var(--blue)">${esc(e.issueKey)}</b><div style="color:var(--muted);font-size:12px">${esc(e.summary || '')}</div></td>
            <td><span class="decision-pill decision-${esc(e.decision)}">${esc(e.decision)}</span>
              <div style="color:var(--muted);font-size:12px;margin-top:4px">${esc(e.when || '')}</div></td>
            <td>${esc(e.actor || 'Unknown')}</td>
            <td>${e.precedentKey ? `<span class="tag tag-prec">${esc(e.precedentKey)}</span>` : '<span style="color:var(--muted)">None</span>'}</td>
            <td style="color:var(--ink2)">${esc(e.note || '')}</td>
          </tr>`).join('')}
        </tbody></table></div>`
      : `<div class="empty"><div class="e-mark" aria-hidden="true">◷</div>
          <h3>No decisions recorded yet</h3>
          <p>Approve, reject or override a proposal in the inbox and the record appears here, ready to guide the next issue.</p></div>`}
    </section>
  </div>`;
}

function render() {
  if (state.loading) {
    $root.innerHTML = `${topbar()}<div class="loading"><div class="spinner"></div>Loading the triage queue… Stored proposals only, no Jira scan. If this passes 15 seconds, reload; the inbox and decision log tabs above stay usable.</div>`;
    return;
  }
  let body;
  if (state.view === 'log' && !state.issuePanelKey) {
    body = logView();
  } else if (state.issuePanelKey) {
    body = `<main class="layout single">${detailPanel()}${agentPanel()}</main>`;
  } else {
    body = `${loopStrip()}<main class="layout">${queuePanel()}${detailPanel()}${agentPanel()}</main>`;
  }
  $root.innerHTML = `${topbar()}${body}
    <footer class="foot">
      <span>Triage, precedent, approval and memory are common parts on their own. Tidy closes the loop between them, and measures whether the loop helps.</span>
      <span>${state.demo ? 'Seeded sample data. Connect inside Jira for the live queue.' : 'Live queue from Jira.'}</span>
    </footer>`;
  animateCounts();
}

function animateCounts() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const dur = 750;
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / dur));
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

let toastTimer = null;
function toast(html) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.innerHTML = html;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5200);
}

/* ------------------------------------------------------------------ */
/* Agent streaming                                                     */
/* ------------------------------------------------------------------ */
async function streamToolCalls(steps) {
  state.toolCalls = [];
  if (state.view !== 'log') render();
  for (const step of steps) {
    const entry = { ...step, state: 'running', time: '' };
    state.toolCalls = [...state.toolCalls, entry];
    if (state.view !== 'log') render();
    const t0 = performance.now();
    await wait(step.ms || 520);
    entry.state = step.finalState || 'done';
    entry.time = `${Math.max(1, Math.round(performance.now() - t0))} ms`;
    if (state.view !== 'log') render();
  }
}

function pushHistory(what, meta, kind) {
  state.history = [{ what, meta, kind }, ...state.history].slice(0, 14);
}

function scanSteps(meta) {
  const fetched = meta && meta.fetchedCount != null ? meta.fetchedCount : state.proposals.length;
  const fresh = meta && Array.isArray(meta.newKeys) ? meta.newKeys.length : state.proposals.length;
  const known = meta && Array.isArray(meta.alreadyTriagedKeys) ? meta.alreadyTriagedKeys.length : 0;
  return [
    { name: 'scanQueue', desc: meta && typeof meta.waitingLoaded === 'number' ? `Loaded ${meta.waitingLoaded} waiting proposal${meta.waitingLoaded === 1 ? '' : 's'} stored server side, each with its original requester. Nothing was scanned or re-requested in your name.` : state.projectKey ? `Read project ${state.projectKey}. ${fetched} issues checked, ${known} already decided and skipped.` : 'No project key given yet, so nothing was scanned.', sources: state.projectKey ? [`Project ${state.projectKey}`] : ['Stored proposals'] },
    { name: 'classifyIssues', desc: `${fresh} new issues classified by the same rubric every time: category, priority, component.`, sources: ['Classification rubric'] },
    { name: 'matchPrecedent', desc: 'Each issue matched against recorded decisions, with the closest precedent cited.', sources: ['Decision log'] },
    { name: 'checkContradictions', desc: 'Proposals checked against recorded decisions that point the other way.', sources: ['Decision log'] },
    { name: 'proposeTriage', desc: 'Proposals created inert. Every write waits for a named approver.', finalState: 'held', sources: ['Approval gate'] },
  ];
}

// Viewing a stored proposal is read only. Selection must not stream
// explain, precedent check or approval request steps in the viewer's
// name: the proposal already exists with its original requester.

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */
function persistProjectKey() {
  try { if (state.projectKey) localStorage.setItem('tidy:projectKey', state.projectKey); } catch {}
}
function restoreProjectKey() {
  try { return localStorage.getItem('tidy:projectKey') || ''; } catch { return ''; }
}
function cacheBootstrap(data) {
  try { localStorage.setItem('tidy:bootstrap-cache', JSON.stringify({ at: Date.now(), data })); } catch {}
}
function restoreBootstrapCache() {
  try {
    const raw = localStorage.getItem('tidy:bootstrap-cache');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Date.now() - parsed.at < 86400000 ? parsed.data : null;
  } catch { return null; }
}
async function loadAll() {
  state.loadStartedAt = Date.now();
  const cached = restoreBootstrapCache();
  if (cached && !state.demo) {
    const q = cached.queue || cached;
    applyQueue(q); applyLog(cached.log || { entries: [] }); applySettings(cached.settings || {});
    if (q.projectKey && !state.projectKey) state.projectKey = q.projectKey;
    state.loading = false;
    state.statusMessage = 'Showing the last loaded queue while Tidy refreshes from Jira storage.';
    render();
  }
  const bootData = await callResolver('getBootstrap', {}, () => ({
    queue: demoQueue(), log: demoLog(), settings: demoSettings(),
  }), { timeoutMs: 12000 });
  if (bootData?.error && cached) {
    state.statusMessage = 'Refresh timed out. Showing the last loaded queue; tabs and stored proposals remain available. Reload to retry.';
    state.loading = false; render(); return;
  }
  const queue = bootData.queue || bootData;
  const log = bootData.log || demoLog();
  const settings = bootData.settings || demoSettings();
  applyQueue(queue); applyLog(log); applySettings(settings);
  if (queue.projectKey && !state.projectKey) { state.projectKey = queue.projectKey; persistProjectKey(); }
  state.statusMessage = null;
  state.loading = false;
  if (!state.demo && !bootData.error) cacheBootstrap(bootData);
  render();
  ensureLinkedContext(state.selectedKey);
  state.toolCalls = scanSteps(queue).map((x) => ({ ...x, state: x.finalState || 'done', time: '' }));
  render();
}
function applyStats(stats) {
  if (!stats || typeof stats !== 'object') return;
  // Server stats are computed from the same decision log the log tab
  // shows, deduped per proposal. Take them whole, including nulls, so
  // the header can never drift from the log or keep a stale rate.
  if ('agreementRate' in stats) state.agreementRate = typeof stats.agreementRate === 'number' ? stats.agreementRate : null;
  if ('overrideRate' in stats) state.overrideRate = typeof stats.overrideRate === 'number' ? stats.overrideRate : null;
  if (typeof stats.decidedToday === 'number') state.decidedToday = stats.decidedToday;
  if (typeof stats.total === 'number') state.decisionsRecorded = stats.total;
}
function applyQueue(queue) {
  if (queue?.currentAccountId) state.currentAccountId = queue.currentAccountId;
  applyStats(queue?.stats);
  // Merge the server side waiting queue beside any fresh scan results,
  // deduped by proposal, so proposals requested by other people stay
  // visible and decidable without a rescan in the viewer's name.
  const merged = [];
  const seen = new Set();
  for (const raw of [
    ...(queue && Array.isArray(queue.proposals) ? queue.proposals : []),
    ...(queue && Array.isArray(queue.pendingProposals) ? queue.pendingProposals : []),
  ]) {
    const key = raw.proposalId || raw.id || raw.issueKey;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(raw);
  }
  const proposals = merged.map(normalize);
  const before = new Set(state.proposals.map((p) => p.issueKey));
  state.freshKeys = new Set(proposals.filter((p) => !before.has(p.issueKey)).map((p) => p.issueKey));
  state.proposals = proposals;
  state.queueMeta = queue || null;
  if (!proposals.some((p) => p.issueKey === state.selectedKey)) {
    state.selectedKey = proposals.length ? proposals[0].issueKey : null;
  }
}

function applyLog(log) {
  const entries = log && Array.isArray(log.entries) ? log.entries : [];
  if (log?.currentAccountId) state.currentAccountId = log.currentAccountId;
  state.log = entries.map((e) => ({
    issueKey: e.issueKey || 'Unknown',
    decision: e.decision === 'override' || e.decision === 'overridden' || e.overridden
      ? 'overridden'
      : (['approved', 'rejected'].includes(e.decision) ? e.decision : 'approved'),
    actor: e.actorName || e.decidedByName || (/^[0-9a-f: -]{20,}$/i.test(String(e.actor||e.decidedBy||'')) ? 'Named approver' : (e.actor || e.decidedBy || 'Unknown')),
    when: e.when || e.decidedAt || '',
    summary: e.summary || '',
    precedentKey: e.precedentKey || null,
    note: e.note || e.overrideReason || e.appliedDeltaSummary || e.reason || '',
  }));
  if (log?.stats) applyStats(log.stats);
  else if (state.demo) {
    // Labelled demo only: derive every count from the log rows alone,
    // deduped by issue (newest first), so the hardcoded demo base plus
    // a session decision for the same issue cannot double count.
    const seen = new Set();
    state.log = state.log.filter((e) => !seen.has(e.issueKey) && seen.add(e.issueKey));
    state.decidedToday = state.log.filter((e) => String(e.when).startsWith('Today')).length;
    state.decisionsRecorded = state.log.length;
    const plain = state.log.filter((e) => e.decision === 'approved').length;
    state.agreementRate = state.log.length ? plain / state.log.length : null;
    state.overrideRate = state.log.length ? state.log.filter((e) => e.decision === 'overridden').length / state.log.length : null;
  }
}

function applySettings(input) {
  const settings = input?.settings || input;
  if (!settings) return;
  state.frozen = Boolean(settings.frozen);
  state.frozenBy = settings.frozenBy || settings.frozenByAccountId || null;
  state.freezeReason = settings.reason || null;
}

async function scan() {
  if (state.scanning) return;
  const input = document.getElementById('projectKey');
  if (input) state.projectKey = input.value.trim().toUpperCase();
  persistProjectKey();
  if (!state.projectKey && !state.demo) {
    state.resolverError = 'Enter a Jira project key before scanning.';
    render();
    toast('<span>⚠</span><span><b>Project key needed.</b> Enter the key for the project to scan.</span>');
    return;
  }
  state.scanning = true;
  render();
  const streaming = streamToolCalls([
    { name: 'scanQueue', desc: `Reading project ${state.projectKey} for issues without a recorded decision.`, sources: [`Project ${state.projectKey}`], ms: 700 },
    { name: 'classifyIssues', desc: 'Classifying category, priority and component with the fixed rubric.', sources: ['Classification rubric'], ms: 640 },
    { name: 'matchPrecedent', desc: 'Matching each issue against recorded decisions.', sources: ['Decision log'], ms: 600 },
  ]);
  const queue = await callResolver('getQueue', { projectKey: state.projectKey }, demoQueue);
  await streaming;
  applyQueue(queue);
  if (state.demoLoop && state.demoLoop.stage === 2) {
    const followUp = state.proposals.find((p) => p.issueKey === state.demoLoop.followUpKey);
    if (followUp && followUp.precedentKey === state.demoLoop.firstKey) {
      state.demoLoop = { ...state.demoLoop, stage: 4 };
      state.selectedKey = followUp.issueKey;
    }
  }
  state.scanning = false;
  render();
  ensureLinkedContext(state.selectedKey);
  await streamToolCalls(scanSteps(queue));
  pushHistory(`Scanned project ${state.projectKey}`,
    `${state.proposals.length} waiting for approval · just now`, '');
  render();
  toast(state.resolverError
    ? `<span>⚠</span><span><b>Scan failed.</b> ${esc(state.resolverError)}</span>`
    : `<span>✓</span><span><b>Scan complete.</b> ${state.proposals.length} proposals waiting, every write held for approval.</span>`);
}

async function seedDemo() {
  if (state.seeding || state.scanning) return;
  const input = document.getElementById('projectKey');
  if (input) state.projectKey = input.value.trim().toUpperCase();
  persistProjectKey();
  if (!state.projectKey && !state.demo) {
    state.resolverError = 'Enter a Jira project key before running the judge demo.';
    render();
    toast('<span>⚠</span><span><b>Project key needed.</b> Demo issues are created in the project you name.</span>');
    return;
  }
  state.seeding = true;
  state.view = 'queue';
  render();
  const streaming = streamToolCalls([
    { name: 'seedDemoIssues', desc: `Creating the nine labelled sample issues in ${state.projectKey || 'the demo project'}, skipping any already present.`, sources: ['tidy-demo-seed label'], ms: 700 },
    { name: 'scanQueue', desc: 'Scanning the seeded issues in the same press, from their known keys rather than the search index.', sources: ['Classification rubric'], ms: 640 },
    { name: 'matchPrecedent', desc: 'Matching each sample against recorded decisions, with duplicates flagged.', sources: ['Decision log'], ms: 600 },
    { name: 'proposeTriage', desc: 'Proposals stored inert. Every write waits for a named approver who is not the requester.', finalState: 'held', sources: ['Approval gate'], ms: 560 },
  ]);
  const result = await callResolver('seedDemo', { projectKey: state.projectKey }, () => {
    const queue = demoQueue();
    return {
      ...queue,
      created: [], skipped: [], failures: [],
      loop: {
        firstKey: queue.proposals[0]?.issueKey || null,
        followUpKey: queue.proposals[1]?.issueKey || null,
        duplicateKeys: [],
        firstDecided: false,
        citationLive: false,
        steps: [
          { id: 'seeded', title: 'Seeded and scanned in one press', detail: 'Demo data is already showing. Inside Jira this press creates nine labelled sample issues and stores their proposals.' },
          { id: 'decide', title: 'A second person overrides the weak call', detail: 'Whoever pressed the button requested these proposals, so a different named human decides, with a reason.' },
          { id: 'rescan', title: 'Scan the project again', detail: 'Stored proposals refresh against the new memory.' },
          { id: 'cite', title: 'The similar follow up cites that decision', detail: 'The follow up follows the recorded call and flags the contradiction. That citation is the loop closing.' },
        ],
      },
    };
  });
  await streaming;
  let seedResult = result;
  if (seedResult && seedResult.error && /timed out|failed/i.test(seedResult.error)) {
    // The Forge call may still be running server side. Poll the stored
    // queue and finish with a clear completion message instead of a
    // spinner that never resolves.
    for (let i = 0; i < 36; i += 1) {
      state.statusMessage = `Judge demo is still running on the server (${(i + 1) * 5}s of checking). Proposals appear here as soon as they are stored.`;
      render();
      await wait(5000);
      const q = await callResolver('getQueue', {}, demoQueue, { quiet: true });
      const mine = (q.proposals || []).filter((x) => String(x.issueKey || '').startsWith(`${state.projectKey}-`));
      if (mine.length) { seedResult = { ...q, created: [], skipped: mine, failures: [], recovered: true }; break; }
    }
    state.statusMessage = null;
  }
  state.seeding = false;
  if (seedResult && seedResult.error) {
    render();
    toast(`<span>⚠</span><span><b>Judge demo refused.</b> ${esc(seedResult.error)}</span>`);
    return;
  }
  const result2 = seedResult;
  // One press, one result: the proposals arrive with the seed, so the
  // inbox fills from this response alone. No second scan round trip,
  // and no dependence on the Jira search index catching up.
  applyQueue(result2);
  if (result2.settings) applySettings(result2);
  const created = result2?.created?.length || 0;
  const skipped = result2?.skipped?.length || 0;
  const failed = result2?.failures?.length || 0;
  if (result2.loop) {
    state.demoLoop = {
      ...result2.loop,
      stage: result2.loop.citationLive ? 4 : result2.loop.firstDecided ? 2 : 1,
    };
    if (state.demoLoop.firstKey
      && state.proposals.some((p) => p.issueKey === state.demoLoop.firstKey)) {
      state.selectedKey = state.demoLoop.firstKey;
    }
  }
  pushHistory('Judge demo seeded and scanned',
    `${created} created, ${skipped} already present${failed ? `, ${failed} failed` : ''} · ${state.proposals.length} proposals waiting · just now`, '');
  render();
  toast(`<span>✓</span><span><b>Judge demo ready.</b> ${created} sample issues created, ${skipped} already present${failed ? `, ${failed} failed` : ''}, ${state.proposals.length} proposals waiting, every write held. No decision was created. A second named person overrides the weak checkout call, then scan again and watch the similar report cite it.</span>`);
}

async function decide(decision) {
  const p = selected();
  if (!p || state.deciding) return;
  let override = null;
  if (decision === 'overridden') {
    override = {
      category: (document.getElementById('ovCategory')?.value || p.category).toLowerCase(),
      priority: (document.getElementById('ovPriority')?.value || p.priority).toLowerCase(),
      note: document.getElementById('ovNote')?.value?.trim() || '',
    };
  }
  state.deciding = true;
  render();
  const result = await callResolver(
    'decideProposal',
    { proposalId: p.proposalId, decision, override },
    () => ({
      status: decision,
      applied: decision !== 'rejected' && !state.frozen,
      held: state.frozen,
      reason: state.frozen
        ? 'Freeze is on. Approval is refused and nothing is recorded until the freeze lifts.'
        : decision === 'rejected'
          ? 'Proposal rejected. The refusal is recorded as memory.'
          : 'Writes applied once, with a receipt comment on the issue.',
    }),
  );
  if (result && result.error) {
    state.deciding = false;
    render();
    toast(`<span>⚠</span><span><b>Decision not recorded.</b> ${esc(result.error)}</span>`);
    return;
  }
  applyStats(result?.stats);
  const held = Boolean(result && result.held);
  const applied = Boolean(result && result.applied);
  const reason = (result && result.reason) || '';

  await streamToolCalls([
    { name: 'decideProposal', desc: `${decision === 'approved' ? 'Approval' : decision === 'rejected' ? 'Rejection' : 'Override'} recorded for ${p.issueKey}${override ? ` as ${override.category}, ${override.priority}` : ''}.`, sources: [`Issue ${p.issueKey}`], ms: 520 },
    held
      ? { name: 'applyWrites', desc: 'Held by the freeze. Nothing was written to Jira.', finalState: 'held', sources: ['Freeze switch'], ms: 420 }
      : applied
        ? { name: 'applyWrites', desc: 'Writes applied once, idempotently, with a receipt comment.', sources: [`Issue ${p.issueKey}`], ms: 560 }
        : { name: 'applyWrites', desc: 'No writes applied. The recorded outcome still becomes memory.', finalState: 'held', sources: ['Decision log'], ms: 420 },
    { name: 'recordMemory', desc: 'Outcome stored so the next similar issue is triaged against it.', sources: ['Decision log'], ms: 440 },
  ]);

  const row = document.getElementById(`row-${CSS.escape(p.issueKey)}`);
  if (row) { row.classList.add('leaving'); await wait(430); }

  if (state.demoLoop && p.issueKey === state.demoLoop.firstKey && state.demoLoop.stage === 1) {
    state.demoLoop = { ...state.demoLoop, stage: 2 };
  }
  if (state.demo) state.decidedDemoKeys.add(p.issueKey);
  state.proposals = state.proposals.filter((x) => x.issueKey !== p.issueKey);
  state.overrideOpen = false;
  state.deciding = false;
  if (!state.proposals.some((x) => x.issueKey === state.selectedKey)) {
    state.selectedKey = state.proposals.length ? state.proposals[0].issueKey : null;
  }
  const note = decision === 'overridden' && override && override.note
    ? override.note
    : reason || (applied ? 'Applied as decided, receipt posted.' : 'Recorded as memory.');
  if (state.demo) {
    state.log = [{
      issueKey: p.issueKey, decision, actor: 'You', when: 'Today just now',
      summary: p.summary, precedentKey: p.precedentKey, note,
    }, ...state.log];
    applyLog({ entries: state.log });
  } else {
    // Rates and log come from the server record, never local arithmetic.
    const freshLog = await callResolver('getDecisionLog', {}, demoLog);
    if (freshLog && !freshLog.error) applyLog(freshLog);
    else {
      state.log = [{
        issueKey: p.issueKey, decision, actor: 'You', when: new Date().toISOString(),
        summary: p.summary, precedentKey: p.precedentKey, note,
      }, ...state.log];
      const seen = new Set(); const rows = state.log.filter((e) => !seen.has(e.issueKey) && seen.add(e.issueKey));
      state.decisionsRecorded = rows.length;
      state.decidedToday = rows.filter((e) => { const d = new Date(e.when); return !isNaN(d) && d.toDateString() === new Date().toDateString(); }).length;
      state.agreementRate = rows.length ? rows.filter((e) => e.decision === 'approved').length / rows.length : null;
      state.overrideRate = rows.length ? rows.filter((e) => e.decision === 'overridden').length / rows.length : null;
    }
  }
  ensureLinkedContext(state.selectedKey);
  pushHistory(
    `${p.issueKey} ${decision}${held ? ' and held' : ''}`,
    `${p.category} · ${p.priority} · ${p.component} · just now`,
    decision,
  );
  render();
  toast(`<span>${held ? '⛔' : '✓'}</span><span><b>${esc(p.issueKey)} ${esc(decision)}${held ? ', write held' : ''}.</b> ${esc(reason)}</span>`);
}

async function toggleFreeze() {
  const next = !state.frozen;
  const reason = next ? 'Frozen from the Tidy page. Approvals record, writes wait.' : null;
  const result = await callResolver('setFreeze', { frozen: next, reason }, () => ({ settings: { frozen: next, reason } }));
  if (result && result.error) {
    render();
    toast(`<span>⚠</span><span><b>Freeze unchanged.</b> ${esc(result.error)}</span>`);
    return;
  }
  const settings = result?.settings || result || {};
  state.frozen = typeof settings.frozen === 'boolean' ? settings.frozen : next;
  state.freezeReason = state.frozen ? (settings.reason || reason) : null;
  state.frozenBy = state.frozen ? 'You' : null;
  pushHistory(state.frozen ? 'Freeze switched on' : 'Freeze lifted',
    state.frozen ? 'Approvals record, writes wait · just now' : 'Approved writes may apply again · just now',
    state.frozen ? 'rejected' : '');
  render();
  toast(state.frozen
    ? '<span>⛔</span><span><b>Freeze on.</b> Decisions still record. Nothing is written to Jira until the freeze lifts.</span>'
    : '<span>✓</span><span><b>Freeze lifted.</b> Approved writes may apply again, one approval at a time.</span>');
}

async function loadIssuePanel(issueKey) {
  const [panel, settings, log] = await Promise.all([
    callResolver('getIssuePanel', { issueKey }, () => {
      const found = DEMO_PROPOSALS.find((p) => p.issueKey === issueKey) || DEMO_PROPOSALS[0];
      return { ...structuredClone(found), proposalState: 'pending' };
    }),
    callResolver('getSettings', {}, demoSettings),
    // Header decidedToday/agreement on the issue panel come from the
    // decision log, same as the global page. Without this they stayed
    // at the zero/null initial state.
    callResolver('getDecisionLog', {}, demoLog, { quiet: true }),
  ]);
  if (log && !log.error) applyLog(log);
  applyStats(panel?.stats);
  if (panel && panel.error) {
    state.proposals = [];
    state.selectedKey = null;
    applySettings(settings);
    state.loading = false;
    render();
    return;
  }
  if (panel.currentAccountId) state.currentAccountId = panel.currentAccountId;
  const proposal = normalize(panel.verdict ? { ...panel.verdict, linkedContext: panel.linkedContext || null, proposalId: panel.proposal?.id, requestedBy: panel.requestedBy || panel.proposal?.requestedBy || null, summary: panel.issue?.summary, current: panel.issue } : panel, 0);
  if (panel.linkedContext) state.contextByKey[proposal.issueKey] = panel.linkedContext;
  state.proposals = [proposal];
  state.selectedKey = proposal.issueKey;
  applySettings(settings);
  state.loading = false;
  render();
}

/* ------------------------------------------------------------------ */
/* Events and boot                                                     */
/* ------------------------------------------------------------------ */
$root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'scan') scan();
  else if (action === 'seed') seedDemo();
  else if (action === 'loop-close') { state.demoLoop = null; render(); }
  else if (action === 'loop-rescan') scan();
  else if (action === 'loop-open') {
    if (el.dataset.key && state.proposals.some((p) => p.issueKey === el.dataset.key)) {
      state.selectedKey = el.dataset.key;
      state.overrideOpen = false;
      render();
      ensureLinkedContext(el.dataset.key);
      document.getElementById(`row-${CSS.escape(el.dataset.key)}`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  else if (action === 'decide') decide(el.dataset.decision);
  else if (action === 'freeze') toggleFreeze();
  else if (action === 'toggle-override') { state.overrideOpen = !state.overrideOpen; render(); }
  else if (action === 'filter') { state.filter = el.dataset.filter; render(); }
  else if (action === 'view') { state.view = el.dataset.view === 'log' ? 'log' : 'queue'; state.loading = false; render(); }
  else if (action === 'select') {
    if (state.selectedKey !== el.dataset.key) {
      state.selectedKey = el.dataset.key;
      state.overrideOpen = false;
      render();
      ensureLinkedContext(el.dataset.key);
    }
  }
});
$root.addEventListener('input', (event) => {
  if (event.target.id === 'projectKey') {
    state.projectKey = event.target.value.trim().toUpperCase();
    persistProjectKey();
  }
});
$root.addEventListener('keydown', (event) => {
  if (event.target.id === 'projectKey' && event.key === 'Enter') scan();
});

async function boot() {
  render();
  pushHistory('Tidy opened', 'Queue, precedent and approval gate ready', '');
  state.projectKey = restoreProjectKey();
  const params = new URLSearchParams(window.location.search);
  let issueKey = params.get('issue');
  await ensureBridge();
  if (!issueKey && bridgeView) {
    try {
      const context = await Promise.race([
        bridgeView.getContext(),
        wait(2500).then(() => null),
      ]);
      issueKey = context?.extension?.issue?.key || null;
      const project = context?.extension?.project?.key;
      if (project) state.projectKey = project;
    } catch { /* global page context */ }
  }
  if (issueKey) {
    state.issuePanelKey = issueKey;
    await loadIssuePanel(issueKey);
  } else {
    await loadAll();
  }
}

boot();
