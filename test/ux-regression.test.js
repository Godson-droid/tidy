import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../static/main/src/app.js", import.meta.url), "utf8");
const index = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
test("queue load is one bootstrap call with honest loading counts", () => {
  assert.match(app, /callResolver\('getBootstrap'/);
  assert.match(app, /state\.loading \? '—'/);
  assert.match(index, /resolver\.define\("getBootstrap"/);
  assert.ok(!index.includes("pendingProposals: waiting"));
});
test("seed timeout polls stored queue to completion", () => {
  assert.match(app, /Judge demo is still running on the server/);
  assert.match(app, /recovered: true/);
});
test("view switch and project key persistence", () => {
  assert.match(app, /data-view="queue"/);
  assert.match(app, /localStorage\.setItem\('tidy:projectKey'/);
  assert.match(app, /restoreProjectKey\(\)/);
});
test("bootstrap cache timeout pagination and tab render guard", () => {
  assert.match(app, /timeoutMs: 12000/);
  assert.match(app, /tidy:bootstrap-cache/);
  assert.match(app, /state\.view !== 'log'/);
  assert.match(index, /KVS_TIMEOUT_MS = 8000/);
  assert.match(index, /allWaiting\.slice\(0, 25\)/);
  assert.match(index, /tidy:last-project-key/);
});

test("log to inbox renders queue with escalation flag proposals", async () => {
  // Regression: cap() was local to normalize(), but queueRow/detailPanel
  // call it for escalation flags. Switching log -> inbox threw
  // ReferenceError before innerHTML was replaced, so the log stayed on
  // screen while state.view already said queue.
  const src = app
    .replace("import './styles.css';", "")
    .replace("import('@forge/bridge')", "Promise.resolve(globalThis.__bridge)")
    + "\nglobalThis.__state = state;";
  let clickHandler;
  const root = {
    innerHTML: "",
    addEventListener: (type, fn) => { if (type === "click") clickHandler = fn; },
  };
  const storage = new Map();
  const ctx = {
    console, setTimeout, clearTimeout, structuredClone, performance,
    requestAnimationFrame: () => {},
    CSS: { escape: (s) => s },
    localStorage: {
      getItem: (k) => storage.get(k) || null,
      setItem: (k, v) => storage.set(k, v),
    },
    document: {
      getElementById: (id) => (id === "root" ? root : null),
      querySelectorAll: () => [],
      createElement: () => ({ classList: { add() {}, remove() {} }, setAttribute() {} }),
      body: { appendChild() {} },
    },
    window: { location: { search: "" } },
    URLSearchParams,
  };
  ctx.window.parent = ctx.window;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  await new Promise((r) => setTimeout(r, 30));
  ctx.__state.proposals = [{
    issueKey: "KAN-1", summary: "Checkout fails", category: "Bug",
    priority: "Medium", component: "None", suggestedLabels: [],
    confidence: 0.8, reasons: ["r"], missingInfo: [], current: {},
    owner: "A", stakes: "s", age: "Waiting", blocked: "Waiting on approval",
    precedentNote: "n",
    escalationFlag: { level: "high", message: "Approver raise" },
  }];
  ctx.__state.selectedKey = "KAN-1";
  ctx.__state.loading = false;
  const click = (view) => clickHandler({
    target: { closest: () => ({ dataset: { action: "view", view } }) },
  });
  click("log");
  assert.match(root.innerHTML, /Decision log/);
  click("queue");
  assert.equal(ctx.__state.view, "queue");
  assert.match(root.innerHTML, /aria-label="Approval inbox"/);
  assert.match(root.innerHTML, /High signal, approver raise/);
});

test("issue panel loads decision log and demo stats have no hardcoded base", () => {
  assert.match(app, /callResolver\('getDecisionLog', \{\}, demoLog, \{ quiet: true \}\)/);
  assert.match(app, /applyStats\(panel\?\.stats\)/);
  assert.match(index, /stats: agreementStats\(log\.length \? log : memory\),\n    log: \{ entries: log\.slice\(-25\)/);
  assert.ok(!app.includes("agreementRate: 0.84"));
  assert.match(app, /deduped by issue \(newest first\)/);
});
