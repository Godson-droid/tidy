import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Presentation and Best Agents surfaces guards. The submission claims one bonus
// surfaces plus a skill on one gate, five scopes, and no Teamwork
// Graph. These tests keep the manifest, the interface source, the
// built bundle and the docs telling the same story, so a late edit
// cannot quietly break the scope story or strand the panel listing in
// source that never reached the build.

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = read("../manifest.yml");
const uiSource = read("../static/main/src/app.js");
const uiStyles = read("../static/main/src/styles.css");
const uiBundle = read("../static/main/build/app.js");
const uiCssBundle = read("../static/main/build/app.css");
const bonusDoc = read("../docs/BEST_AGENTS_SURFACES.md");
const readme = read("../README.md");
const diagram = read("../docs/assets/best-agents-surfaces.svg");

const ACTIONS = [
  "scan-queue",
  "explain-issue",
  "propose-triage",
  "check-precedent",
  "dry-run-triage",
  "read-triage-log",
];

test("manifest keeps exactly five scopes and no graph scopes", () => {
  const scopes = manifest
    .split("scopes:")[1]
    .split("\n")
    .filter((line) => line.trim().startsWith("- "))
    .map((line) => line.trim().slice(2));
  assert.deepEqual(scopes, [
    "read:jira-work",
    "write:jira-work",
    "read:jira-user",
    "storage:app",
    "report:personal-data",
  ]);
  assert.ok(!manifest.includes("read:graph"), "no Teamwork Graph scopes");
  assert.ok(!/teamwork/i.test(manifest), "no Teamwork Graph module claim");
});

test("agent, MCP and skill surfaces share the same six actions", () => {
  for (const moduleKey of ["rovo:agent:", "rovo:mcp:", "rovo:skill:"]) {
    assert.ok(manifest.includes(moduleKey), moduleKey);
  }
  const mcp = manifest.split("rovo:mcp:")[1];
  const skill = manifest.split("rovo:skill:")[1].split("rovo:mcp:")[0];
  for (const action of ACTIONS) {
    assert.ok(mcp.includes(`- ${action}`), `mcp lists ${action}`);
    assert.ok(skill.includes(`- ${action}`), `skill lists ${action}`);
  }
  assert.ok(
    !/approve|apply|decide/.test(
      mcp.replace(/#.*$/gm, "").replace(/name:.*/, ""),
    ),
    "no deciding tool over MCP",
  );
});

test("agent panel lists the Best Agents surfaces and the gate line", () => {
  assert.match(uiSource, /How agents reach Tidy/);
  for (const surface of ["Rovo agent", "MCP tools", "Rovo skill"]) {
    assert.ok(uiSource.includes(surface), surface);
  }
  assert.match(uiSource, /No tool can approve, reject, override or apply/);
  assert.match(
    uiSource,
    /One gate on every surface\. Five scopes, no graph scopes/,
  );
  assert.match(uiStyles, /\.surfaces\{/);
});

test("built interface bundle carries the panel listing", () => {
  assert.ok(
    uiBundle.includes("How agents reach Tidy"),
    "rebuild the interface with npm run build:ui",
  );
  assert.ok(uiCssBundle.includes("surfaces-note"), "built css has the stack");
});

test("view and filter controls expose pressed state", () => {
  assert.ok(!uiSource.includes('role="tablist"'), "no orphan tablist role");
  assert.match(uiSource, /data-view="queue" aria-pressed=/);
  assert.match(uiSource, /data-view="log" aria-pressed=/);
  assert.match(uiSource, /data-filter="\$\{key\}" aria-pressed=/);
});

test("bonus doc states the Teamwork Graph verdict and its scope cost", () => {
  assert.match(bonusDoc, /Teamwork Graph verdict/);
  assert.match(bonusDoc, /read:graph:<object>:<product>/);
  assert.match(bonusDoc, /organisation admin must grant/);
  assert.match(bonusDoc, /panel listing is live in production\s+3\.2\.0/);
  assert.ok(readme.includes("docs/BEST_AGENTS_SURFACES.md"), "README links the doc");
  assert.match(diagram, /One gate on every surface/);
  assert.match(diagram, /No agent tool can approve or apply/);
});
