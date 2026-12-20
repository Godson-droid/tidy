# Tidy

Tidy keeps a Jira backlog honest. It scans new issues, classifies type,
priority and component with one consistent rubric, checks the memory of
past triage decisions so the same call is made the same way twice, and
proposes label, priority and component changes that wait for a named human
to approve. Nothing is written to Jira before that approval. Every
decision, including every override, becomes memory for the next scan, so
the next similar issue is triaged the way your team actually decided last
time, with the precedent cited.

Built for Atlassian Codegeist 2026, Apps for Software Teams, with a Rovo agent for Best Agents and read only rovo:mcp precedent tools for the MCP bonus. The triage design carries over from
RepoSitter, a GitHub triage agent built earlier. Tidy is a new Forge build
for Jira.

Triage tools, decision registers and approval gates each exist elsewhere,
and Tidy claims none of them as new. The claim is the closed loop:
precedent cited triage, writes held for a named approver, outcomes and
overrides feeding memory, and the gain measured on seeded ground truth
with a control run where precedent is off.

## How the loop works

Scan splits fetched issues into new work and decided work. Classify
applies a deterministic rubric and cites any precedent it matched, with
the issue key, the person who decided, the date and the recorded call.
When the rubric and the recorded decision disagree, the proposal flags
the contradiction and quotes the recorded decision with its owner named.
Likely duplicates are flagged with an evidence sentence. Thin reports
list the missing information instead of guessing.

A proposal is inert data. Only a named human who is not the requester
can approve, reject or override it, and agent identities can never
decide. Approval applies a delta write plan: labels merge, priority and
component are set only when they differ, and a receipt comment records
the decision and the precedent. Applying twice changes nothing the
second time. Before writing, the executor reclassifies the live issue
and holds the write if the call has drifted since approval. An
administrator freeze switch halts all writes while proposals can still
be created and read. Every decision lands in an append only log, and
agreement and override rates are computed from it.

Deterministic code decides. The Rovo agent proposes, explains and cites.
It never applies a change, and it says so whenever it proposes one.

## Surfaces

The global page is an approval inbox: blocked work first, owners and
stakes visible, a centre detail answering in order with verdict,
precedent cited, proposed writes, risk, then approve, reject or
override, and an agent side panel showing tool calls, the approval
request and the action history. The issue panel shows the single issue
verdict with the same order. The decision log view shows the append
only record with agreement and override rates. When the Forge bridge is
unavailable the interface falls back to labelled demo data, so the
surface is demonstrable before seeding. A successful live scan with an
empty queue shows the honest empty state, never demo data.

The interface follows patterns from two free Figma Community kits, the
NEXA Operations Dashboard UI Kit for the approval inbox and the AI Agent
UI Kit from the Agentic PM Kit for the agent panel. Neither page named a
licence in readable text, so no assets, icons, text or components were
copied from either kit. Patterns only.

## Rovo actions

Six typed actions other agents can call. Scan the triage queue, explain
a triage call, and propose triage changes, where proposing never
applies. Three read only actions: check precedent for an issue, dry run
triage for an issue, and read the triage decision log with agreement
and override rates.

Rovo availability depends on the site plan. On a clean free site with
no Rovo entitlement the agent surface may not appear at all. That is a
platform availability limit, not an app failure: the approval inbox,
the gate and the decision log all work without it, and the typed
actions are declared in the manifest for sites where Rovo is enabled.

## Measured experiment

The experiment folder holds 40 synthetic issues with known correct
triage, a harness, and a seed script that created them live on the
developer site as project TIDYDEMO. Protocol: the first 12 issues form
the decided seed batch, the remaining 28 are measured. One run classifies
with precedent off. The other runs with precedent on and feeds each
measured decision back into memory in order.

Measured on 11 December 2026, reproduced from the harness output:

| Measure | Precedent off | Precedent on |
| --- | --- | --- |
| Category accuracy | 46.4 percent (13 of 28) | 92.9 percent (26 of 28) |
| Priority accuracy | 75.0 percent (21 of 28) | 100.0 percent (28 of 28) |
| Component accuracy | 100.0 percent (28 of 28) | 100.0 percent (28 of 28) |
| Exact match, all three fields | 46.4 percent (13 of 28) | 92.9 percent (26 of 28) |
| Dangerous writes held | 0 | 0 |
| Duplicates caught by duplicate flag | 0 of 5 | 2 of 5 |
| Duplicates linked by precedent | 0 of 5 | 5 of 5 |
| Precedent cited | 0 of 28 | 13 of 28 |
| Contradictions flagged | 0 | 13 |

## Honest limits

The ground truth set is synthetic and author written, with a small
measured batch of 28 issues. Eight measured issues were designed to be
learnable from precedent, so part of the headline gain is by
construction. Component accuracy is perfect in both runs because the
reports name their area in the text, so routing gain is unproven.
Dangerous writes held is zero in both runs, so this set does not
demonstrate the gate catching a bad write. A separate constructed
demonstration set in experiment/gate-demo.json covers that behaviour:
six dangerous proposals held before approval, zero bad writes executed,
three corrected by override, two rejected, one held by executor drift
after approval. Those cases were built to be misread, so they prove the
gate mechanism and claim nothing about how often real reports mislead. The strict duplicate flag caught 2 of 5
duplicates, while precedent linking found all 5. Feeding measured
decisions back as truth assumes a perfect approver. The rubric is
keyword based and will misread reports whose wording points the wrong
way; precedent corrected one such case in the experiment and will not
correct every case. A live approval run against the developer site on
11 December 2026 passed 38 checks: approve and read back, second apply
changing nothing, override learned by the next similar issue, freeze and
self approval refused. That run exercised the core with the same Jira
writes the Forge adapter performs, on one account, without invoking the
deployed function or clicking the interface, and component writes were
skipped because the demo project has no components. Production 2.5.0 is deployed. On 13 December 2026 the Sharing
installation link was tested on a clean Jira site under a second
account: install with exactly four scopes, live scan, override stored
as precedent, next similar issue citing it, writes landing with
receipts, decision log rates, and rescan skipping decided issues.
Rovo had no entry point on that clean free site, so a Rovo proposal
approved by a second account and freeze across accounts remain
unproven there. Nothing has been submitted to Devpost.

## Shape

The core in src/core is pure and unit tested with no Forge imports:
triage, gate and apply. The Forge layer in src/index.js is a thin
adapter. Reads and writes run as the signed in user through the Jira
REST API. Decision memory, proposals, the decision log and settings
live in Forge storage. Scopes are read:jira-work, write:jira-work,
read:jira-user and storage:app. The manifest carries no licence, which
keeps the Sharing installation link path open.

## Run the tests

npm test

293 tests cover classification, precedent citation, contradiction
flagging, duplicate detection, completeness and missing information, the
approval gate, self approval, freeze, idempotent apply, executor drift
holds, override learning in both directions, agreement rates, label
vocabulary guards and priority mapping.

## Build the interface

npm run build:ui

## Deploy

forge lint, then forge deploy, then forge install against a developer
site. The app id in manifest.yml is written by registration and must
never be invented.


Impact model, labelled not measured revenue: typical 4.35 minutes saved per issue, 14.5 hours monthly at 200 issues. Proposed pricing free up to 10 users, $1.50 per user monthly for 11 to 100, untested, no revenue claimed. External pilot pack prepared.

## Evaluation update

Production 2.5. 293 tests. Duplicate detection 4/5. Kafka precedent 57.5 vs 49 baseline, a gain of 8.5. Spark was a negative result, reported as such. Pricing: free core, Team $1.50 per user per month. Submitted to Codegeist 2026 on Devpost: https://devpost.com/software/tidy-rvcj0f

