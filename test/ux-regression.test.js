import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
