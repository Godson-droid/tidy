import test from "node:test";
import assert from "node:assert/strict";
import { collectPersonalDataAccounts, eraseStoredNames } from "../src/core/privacy.js";

const state = () => ({
  proposals: { p1: { decidedBy: "acc:1", decidedByName: "Ada", decidedAt: "2026-12-20T10:00:00Z" },
               p2: { decidedBy: "rovo", decidedByName: "Bot" } },
  memory: [{ decidedBy: "acc:1", decidedByName: "Ada", actorName: "Ada", decidedAt: "2026-12-19T10:00:00Z" },
           { decidedBy: "acc:2", decidedByName: null }],
  log: [{ decidedBy: "acc:3", actorName: "Grace", decidedAt: "2026-12-21T10:00:00Z" }],
});

test("collects only accounts with stored display names, oldest first per account", () => {
  assert.deepEqual(collectPersonalDataAccounts(state()), [
    { accountId: "acc:1", updatedAt: "2026-12-19T10:00:00.000Z" },
    { accountId: "acc:3", updatedAt: "2026-12-21T10:00:00.000Z" },
  ]);
});

test("erases stored names for closed or updated accounts everywhere", () => {
  const next = eraseStoredNames(state(), ["acc:1", "acc:3"]);
  assert.equal(next.proposals.p1.decidedByName, null);
  assert.equal(next.memory[0].actorName, null);
  assert.equal(next.log[0].actorName, null);
  assert.equal(next.erased, 3);
  assert.deepEqual(collectPersonalDataAccounts(next), []);
});
