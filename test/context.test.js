import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildLinkedContext,
  classifyContextUrl,
  extractAdfLinks,
  safeHttpsUrl,
} from "../src/core/context.js";

// Linked context is the safe fallback for graph context. These tests
// pin the scope story: context comes only from links stored on the
// Jira issue, Confluence content is never read, unsafe links never
// render, and the manifest keeps exactly five scopes with no graph
// scope anywhere.

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("a Confluence remote link surfaces with its stored title", () => {
  const ctx = buildLinkedContext({
    issueKey: "APP-482",
    remoteLinks: [{
      relationship: "mentioned in",
      application: { type: "com.atlassian.confluence", name: "Confluence" },
      object: {
        url: "https://example.atlassian.net/wiki/spaces/APP/pages/123/Checkout+rounding",
        title: "Checkout rounding decision",
        summary: "Rounding faults never wait in the general queue.",
      },
    }],
  });
  assert.equal(ctx.items.length, 1);
  assert.equal(ctx.items[0].kind, "confluence");
  assert.equal(ctx.items[0].title, "Checkout rounding decision");
  assert.equal(ctx.items[0].source, "Confluence link on the issue");
  assert.equal(ctx.counts.confluence, 1);
  assert.equal(ctx.scopeBasis, "read:jira-work");
  assert.match(ctx.note, /Confluence page content is not read/);
  assert.match(ctx.note, /no Teamwork Graph scope/);
});

test("issue links carry relationship, summary and status, blockers first", () => {
  const ctx = buildLinkedContext({
    issueKey: "APP-482",
    issueLinks: [
      { type: { name: "Relates", inward: "relates to", outward: "relates to" },
        outwardIssue: { key: "APP-500", fields: { summary: "Tax display", status: { name: "Open" } } } },
      { type: { name: "Blocks", inward: "is blocked by", outward: "blocks" },
        inwardIssue: { key: "APP-391", fields: { summary: "Rounding fix", status: { name: "In Progress" } } } },
    ],
    remoteLinks: [{
      application: { name: "Confluence" },
      object: { url: "https://example.atlassian.net/wiki/spaces/APP/pages/9/Notes", title: "Notes" },
    }],
  });
  assert.equal(ctx.items[0].issueKey, "APP-391");
  assert.equal(ctx.items[0].relationship, "is blocked by");
  assert.equal(ctx.items[0].status, "In Progress");
  assert.equal(ctx.items[1].kind, "confluence");
  assert.equal(ctx.counts.jira, 2);
});

test("parent and subtasks appear as hierarchy context", () => {
  const ctx = buildLinkedContext({
    issueKey: "APP-482",
    parent: { key: "APP-400", fields: { summary: "Checkout epic", status: { name: "Open" } } },
    subtasks: [{ key: "APP-483", fields: { summary: "Write the test", status: { name: "To Do" } } }],
  });
  assert.deepEqual(ctx.items.map((i) => [i.issueKey, i.relationship]),
    [["APP-400", "Parent"], ["APP-483", "Subtask"]]);
});

test("description and comment links are extracted and classified", () => {
  const description = { type: "doc", content: [{ type: "paragraph", content: [
    { type: "text", text: "Spec", marks: [{ type: "link",
      attrs: { href: "https://example.atlassian.net/wiki/spaces/APP/pages/7/Tax+rules" } }] },
    { type: "inlineCard", attrs: { url: "https://example.atlassian.net/browse/APP-391" } },
    { type: "text", text: "see https://status.example.com/incidents/4." },
  ] }] };
  const comment = { type: "doc", content: [{ type: "paragraph", content: [
    { type: "text", text: "runbook", marks: [{ type: "link",
      attrs: { href: "https://wiki.example.com/runbook" } }] },
  ] }] };
  const ctx = buildLinkedContext({ issueKey: "APP-482", description, comments: [comment] });
  const byKind = Object.fromEntries(ctx.items.map((i) => [i.kind + i.title, i]));
  assert.equal(ctx.counts.confluence, 1);
  assert.equal(ctx.counts.jira, 1);
  assert.equal(ctx.counts.external, 2);
  assert.ok(ctx.items.some((i) => i.title === "Spec" && i.source === "Description"));
  assert.ok(ctx.items.some((i) => i.issueKey === "APP-391"));
  assert.ok(ctx.items.some((i) => i.source === "Comment"));
  assert.ok(byKind);
});

test("unsafe and credential bearing URLs are dropped, never rendered", () => {
  assert.equal(safeHttpsUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpsUrl("http://example.com/page"), null);
  assert.equal(safeHttpsUrl("https://user:pass@example.com/page"), null);
  assert.equal(safeHttpsUrl("not a url"), null);
  assert.ok(safeHttpsUrl("https://example.com/page"));
  const ctx = buildLinkedContext({
    issueKey: "APP-482",
    remoteLinks: [
      { object: { url: "javascript:alert(1)", title: "evil" } },
      { object: { url: "https://example.com/ok", title: "fine" } },
    ],
    description: { type: "doc", content: [{ type: "paragraph", content: [
      { type: "text", text: "x", marks: [{ type: "link", attrs: { href: "data:text/html;base64,AAAA" } }] },
    ] }] },
  });
  assert.deepEqual(ctx.items.map((i) => i.title), ["fine"]);
});

test("the same reference from several sources appears once, stored link wins", () => {
  const page = "https://example.atlassian.net/wiki/spaces/APP/pages/123/Checkout+rounding";
  const ctx = buildLinkedContext({
    issueKey: "APP-482",
    issueLinks: [{ type: { inward: "is blocked by", outward: "blocks" },
      inwardIssue: { key: "APP-391", fields: { summary: "Rounding fix" } } }],
    remoteLinks: [{ application: { name: "Confluence" },
      object: { url: page, title: "Stored title" } }],
    description: { type: "doc", content: [{ type: "paragraph", content: [
      { type: "inlineCard", attrs: { url: page } },
      { type: "inlineCard", attrs: { url: "https://example.atlassian.net/browse/APP-391" } },
      { type: "inlineCard", attrs: { url: "https://example.atlassian.net/browse/APP-482" } },
    ] }] },
  });
  // The self mention is kept as a description link, the duplicate page
  // and duplicate issue collapse into their stored forms.
  assert.equal(ctx.items.filter((i) => i.kind === "confluence").length, 1);
  assert.equal(ctx.items.find((i) => i.kind === "confluence").title, "Stored title");
  assert.equal(ctx.items.filter((i) => i.issueKey === "APP-391").length, 1);
  assert.equal(ctx.items.find((i) => i.issueKey === "APP-391").relationship, "is blocked by");
});

test("context is capped with the remainder counted, not hidden", () => {
  const remoteLinks = Array.from({ length: 20 }, (_, i) => ({
    object: { url: `https://example.com/ref/${i}`, title: `Ref ${i}` },
  }));
  const ctx = buildLinkedContext({ issueKey: "APP-1", remoteLinks });
  assert.equal(ctx.items.length, 12);
  assert.equal(ctx.total, 20);
  assert.equal(ctx.truncated, 8);
});

test("empty context is honest and remote link failure is flagged", () => {
  const empty = buildLinkedContext({ issueKey: "APP-1" });
  assert.deepEqual(empty.items, []);
  assert.equal(empty.total, 0);
  const degraded = buildLinkedContext({
    issueKey: "APP-1", remoteLinksChecked: true, remoteLinksUnavailable: true,
  });
  assert.equal(degraded.remoteLinksUnavailable, true);
  const scanOnly = buildLinkedContext({ issueKey: "APP-1", remoteLinksChecked: false });
  assert.equal(scanOnly.remoteLinksChecked, false);
});

test("url classification follows application then path", () => {
  assert.equal(classifyContextUrl("https://x.example.com/a", { name: "Confluence" }), "confluence");
  assert.equal(classifyContextUrl("https://example.atlassian.net/wiki/spaces/A/pages/1/X"), "confluence");
  assert.equal(classifyContextUrl("https://example.atlassian.net/browse/APP-9"), "jira");
  assert.equal(classifyContextUrl("https://example.com/APP-9"), "external");
  assert.deepEqual(extractAdfLinks(null), []);
});

test("backend reads remote links under the existing scope and degrades safely", () => {
  const index = read("../src/index.js");
  assert.match(index, /\/rest\/api\/3\/issue\/\$\{issueKey\}\/remotelink/);
  assert.match(index, /resolver\.define\("getLinkedContext"/);
  assert.match(index, /remoteLinksUnavailable/);
  assert.ok(!index.includes("requestTeamworkGraph"), "no graph call");
  assert.ok(!index.includes("requestConfluence"), "no Confluence content read");
});

test("interface panel states the scope basis and claims no graph", () => {
  const ui = read("../static/main/src/app.js");
  const bundle = read("../static/main/build/app.js");
  assert.match(ui, /Linked context/);
  assert.match(ui, /Confluence page content is not read, and no Teamwork Graph scope is used/);
  assert.match(ui, /getLinkedContext/);
  assert.ok(bundle.includes("Linked context"), "rebuild the interface with npm run build:ui");
});

test("manifest still carries exactly five scopes and no graph scope", () => {
  const manifest = read("../manifest.yml");
  const scopes = manifest.split("scopes:")[1].split("\n")
    .filter((line) => line.trim().startsWith("- "))
    .map((line) => line.trim().slice(2));
  assert.deepEqual(scopes, [
    "read:jira-work", "write:jira-work", "read:jira-user", "storage:app", "report:personal-data",
  ]);
  assert.ok(!manifest.includes("read:graph"));
  assert.match(manifest, /linked Confluence pages/);
});
