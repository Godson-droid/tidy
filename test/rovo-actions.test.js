import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  scanQueue,
  explainIssue,
  proposeTriage,
  checkPrecedent,
  dryRunTriage,
  readTriageLog,
  validProjectKey,
  validIssueKey,
  normaliseLogLimit,
} from "../src/index.js";

// The handlers import in plain Node. Their validation paths run for real
// here because a missing or malformed key returns before any Forge service
// is touched. Happy paths need the Forge runtime, so the core functions
// they wrap carry their own tests in the other files.

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../manifest.yml");
const prompt = read("../resource/agent/tidy.md");
const skill = read("../skills/tidy-triage/SKILL.md");

const ACTIONS = [
  "scan-queue",
  "explain-issue",
  "propose-triage",
  "check-precedent",
  "dry-run-triage",
  "read-triage-log",
];

test("every Rovo action handler is exported as a function", () => {
  for (const handler of [scanQueue, explainIssue, proposeTriage, checkPrecedent, dryRunTriage, readTriageLog]) {
    assert.equal(typeof handler, "function");
  }
  assert.notEqual(dryRunTriage, explainIssue);
});

for (const payload of [{}, { projectKey: "" }, { projectKey: "a" }, { projectKey: "1APP" }, { projectKey: "APP KEY" }, null]) {
  test(`scan refuses a missing or malformed project key: ${JSON.stringify(payload)}`, async () => {
    const result = await scanQueue(payload);
    assert.match(result.error, /valid Jira project key/);
  });
}

for (const [name, handler] of [
  ["explain", explainIssue],
  ["propose", proposeTriage],
  ["precedent check", checkPrecedent],
  ["dry run", dryRunTriage],
]) {
  for (const payload of [{}, { issueKey: "" }, { issueKey: "APP" }, { issueKey: "APP-" }, { issueKey: "123" }, null]) {
    test(`${name} refuses a missing or malformed issue key: ${JSON.stringify(payload)}`, async () => {
      const result = await handler(payload);
      assert.match(result.error, /valid Jira issue key/);
    });
  }
}

test("precedent check refuses a bad key even when precedent is switched off", async () => {
  const result = await checkPrecedent({ issueKey: "nope", precedent: false });
  assert.match(result.error, /valid Jira issue key/);
});

test("project keys are trimmed, uppercased and shape checked", () => {
  assert.equal(validProjectKey({ projectKey: " app " }), "APP");
  assert.equal(validProjectKey({ projectKey: "tidydemo" }), "TIDYDEMO");
  assert.equal(validProjectKey({ projectKey: "A1" }), "A1");
  assert.equal(validProjectKey({ projectKey: "A" }), null);
  assert.equal(validProjectKey({}), null);
  assert.equal(validProjectKey(null), null);
});

test("issue keys are trimmed, uppercased and shape checked", () => {
  assert.equal(validIssueKey({ issueKey: " app-123 " }), "APP-123");
  assert.equal(validIssueKey({ issueKey: "APP-123" }), "APP-123");
  assert.equal(validIssueKey({ issueKey: "APP123" }), null);
  assert.equal(validIssueKey({ issueKey: "APP-12a" }), null);
  assert.equal(validIssueKey({}), null);
});

test("issue key falls back to the panel context when the payload has none", () => {
  assert.equal(validIssueKey({}, { extension: { issue: { key: "app-7" } } }), "APP-7");
  assert.equal(validIssueKey({ issueKey: "APP-9" }, { extension: { issue: { key: "APP-7" } } }), "APP-9");
});

for (const [input, expected] of [
  [undefined, 100],
  [null, 100],
  ["abc", 100],
  [0, 100],
  [-5, 100],
  [1, 1],
  [25, 25],
  [25.9, 25],
  [500, 500],
  [9999, 500],
]) {
  test(`log limit ${String(input)} normalises to ${expected}`, () => {
    assert.equal(normaliseLogLimit(input), expected);
  });
}

test("manifest declares exactly the six typed actions", () => {
  for (const key of ACTIONS) {
    assert.ok(manifest.includes(`- key: ${key}`), key);
    assert.ok(manifest.includes(`        - ${key}`), `agent lists ${key}`);
  }
});

test("manifest action verbs match their side effects", () => {
  const verbFor = (key) => {
    const block = manifest.split(`- key: ${key}`)[1].split("- key:")[0];
    return block.match(/actionVerb: (\w+)/)[1];
  };
  assert.equal(verbFor("scan-queue"), "CREATE");
  assert.equal(verbFor("propose-triage"), "CREATE");
  assert.equal(verbFor("explain-issue"), "GET");
  assert.equal(verbFor("check-precedent"), "GET");
  assert.equal(verbFor("dry-run-triage"), "GET");
  assert.equal(verbFor("read-triage-log"), "GET");
});

test("scan description discloses stored pending proposals and no Jira write", () => {
  assert.match(manifest, /Stores one pending proposal per new issue/);
  assert.match(manifest, /writes nothing to Jira/);
});

test("required inputs are the keys and optional inputs stay optional", () => {
  assert.equal((manifest.match(/required: true/g) ?? []).length, 5);
  assert.equal((manifest.match(/required: false/g) ?? []).length, 4);
  assert.equal((manifest.match(/type: boolean/g) ?? []).length, 3);
  assert.match(manifest, /limit:[\s\S]*?type: integer[\s\S]*?required: false/);
});

test("every conversation starter maps to a real action and asks for its key", () => {
  const starters = manifest
    .split("conversationStarters:")[1]
    .split("actions:")[0]
    .split("\n")
    .filter((line) => line.trim().startsWith("- "))
    .map((line) => line.trim().slice(2));
  assert.equal(starters.length, 6);
  const expected = [/Scan a project queue/, /Dry run triage/, /Check precedent/, /Explain one triage call/, /Propose triage/, /recent triage decisions/];
  starters.forEach((starter, i) => assert.match(starter, expected[i]));
  for (const starter of starters.slice(0, 5)) {
    assert.match(starter, /Ask me for the (project|issue) key\./);
    assert.ok(starter.length <= 85, starter);
  }
  assert.match(starters[4], /held for approval/);
});

test("manifest scopes are unchanged and no licence is declared", () => {
  const scopes = manifest.split("scopes:")[1].split("\n").filter((l) => l.trim().startsWith("- ")).map((l) => l.trim().slice(2));
  assert.deepEqual(scopes, ["read:jira-work", "write:jira-work", "read:jira-user", "storage:app", "report:personal-data"]);
  assert.ok(!/^licen[cs]e:/m.test(manifest));
  assert.ok(!manifest.includes("licensing:"));
});

test("app rovo metadata stays intact for the Best Agents bonus", () => {
  assert.match(manifest, /rovo:\n    tag: tidy/);
  assert.match(manifest, /description: Triage Jira issues against past decisions/);
  for (const keyword of ["triage", "backlog", "approval", "precedent"]) {
    assert.ok(manifest.includes(`      - ${keyword}`), keyword);
  }
});

test("agent prompt covers keys, freeze, contradiction, learning and applied claims", () => {
  for (const phrase of [
    /ask for it and wait/,
    /Never invent a project key/,
    /freeze switch is\s+on/,
    /approval and override are\s+refused/,
    /conflicts with the recorded decision/,
    /owner/,
    /next similar issue follows it/,
    /never claim one was applied/,
    /applied receipt/,
    /Thin reports get questions/,
    /missing information/,
    /cannot approve your own proposal/,
    /null rate means nothing has been decided yet/,
  ]) {
    assert.match(prompt, phrase);
  }
});

test("skill covers action choice, keys, freeze, learning and applied claims", () => {
  for (const phrase of [
    /allowed-tools: scan-queue explain-issue propose-triage check-precedent dry-run-triage read-triage-log/,
    /Ask the user for the key/,
    /Never invent a key/,
    /dry-run-triage when the user only wants to see the call/,
    /precedent input on scan, explain and dry run defaults to true/,
    /Never claim a change was applied/,
    /becomes the precedent/,
    /freeze switch is on/,
    /Thin reports get questions/,
    /null rate means nothing has been decided yet/,
  ]) {
    assert.match(skill, phrase);
  }
});

test("prompt and skill concede the common parts and claim only the loop", () => {
  assert.match(prompt, /Triage, memory and approval each exist\s+elsewhere/);
  assert.match(skill, /common parts on\s+their own/);
  assert.match(prompt, /closed loop/);
  assert.match(skill, /loop between them is the claim/);
});

test("prompt, skill and starters carry no asterisks", () => {
  assert.ok(!prompt.includes("*"));
  assert.ok(!skill.includes("*"));
});
