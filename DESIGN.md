# Tidy design, opening phase 11 December 2026

Category: Apps for Software Teams. Bonus entered: Best Agents (one bonus only; rules allow at most one grand prize and one bonus prize, so Tidy does not claim both Rovo and MCP bonuses). MCP tools are
support only if time allows. Teamwork Graph only through named curated
queries if it truly drives routing, never as decoration.

## Why this shape wins

The rival sweep of 25 visible entries found triage, decision memory and
approval gates each already occupied, and nine entries claiming agent plus
MCP plus Teamwork Graph together. Novelty cannot be claimed for any single
ingredient. The open space is the closed loop with measurement: triage a
new issue against prior decisions with cited precedent, hold the write for
a named approver, record the outcome including overrides, and let the next
similar issue be triaged better because of it, proven on a seeded ground
truth set with a control run where precedent is off.

## Core loop

Scan new issues. Classify type, priority and component with a deterministic
rubric. Match precedent from decision memory and cite it. Propose labels,
priority and component as an inert proposal. A named human approves,
rejects, or overrides. Only approval yields a write plan, applied once,
idempotently, with a receipt comment on the issue. The decision, including
any override, becomes memory. Agreement and override rates are shown over
time, and accuracy is measured on seeded issues with known answers.

## Guardrails carried from RepoSitter

Judge only from evidence provided. Never suggest a label outside the
vocabulary. Thin reports ask for information instead of guessing. When in
doubt on priority, choose lower and say why. Self approval is blocked in
the full build, with a freeze switch for administrators.

## Surfaces, after the template pick

One issue panel answering in order: verdict, precedent cited, proposed
writes, risk, approve or reject. One project page for the queue, the
decision log, and measured accuracy. Project settings for policy,
approvers, protected labels and the freeze switch. No interface code is
written before Godson picks a template base.

## Judging map

Technology: real Forge app, production deploy, install link tested on a
clean site, minimal scopes, typed Rovo actions other agents can reuse,
deterministic engine with a test count that grows toward the hundreds.
Design: native and calm inside Jira, honest empty states, confidence with
reasons. Impact: seeded experiment with ground truth and a control.
Innovation: the outcome feedback loop, claimed as a loop and nothing else.
Presentation: video opens with a held bad write, then seed, triage,
approve, override, next issue learns.

## Build phase state, 11 December 2026

Template pairing approved by Godson and built: NEXA Operations
Dashboard patterns as the base, AI Agent UI Kit patterns in the side
panel. Neither Figma page named a licence in readable text, so the
interface follows patterns only and copies no assets. Verified in
headless Chromium at desktop and mobile widths with clicks; screenshots
in hidden_files/ui-shots.

Core loop complete: precedent cited proposals with reasons, missing
information and completeness; contradiction flagging quoting the
recorded decision and naming its owner; duplicate flagging with
evidence; self approval blocked and agent identities barred from
deciding; idempotent delta apply with a receipt marker, second apply
empty; executor re-derives the verdict and holds on drift; freeze
switch halts writes while proposals stay readable; overrides recorded
distinctly and learned by precedent matching; append only decision log
with agreement and override rates. 257 unit tests pass (20 December 2026 QA rerun).

Six Rovo actions: scan queue, explain issue, propose triage, plus read
only check precedent, dry run triage and read triage log. Scopes
unchanged. Manifest licence free. Lint clean.

Seeded experiment measured: 40 synthetic issues, 12 seed and 28
measured. Exact match 46.4 percent precedent off, 92.9 percent
precedent on. Caveats in README honest limits. Project TIDYDEMO seeded
live on tidydev with all 40 issues, truth kept outside Jira.

Deployed development version 2.1.0, installed on tidydev Jira,
install list Up-to-date. Still ahead: two account approval run on the
live site, Rovo conversation polish, production deploy, Sharing
installation link tested on a clean site, QA gate and resweep on
20 December, video and Devpost page on 21 December, submit midday
22 December with Godson approval.

## Next phase state, 11 December 2026

Live approval run on tidydev passed 38 checks across TIDYDEMO-41 to
TIDYDEMO-44: approve with read back, second apply empty, override
learned by the follow up issue with precedent cited, freeze and self
approval refused with named errors. Honest limit: core plus Jira REST
writes mirroring the adapter, one account, deployed function not invoked,
interface not clicked, component writes skipped because the demo project
has no components. Evidence in experiment/live-run-evidence.json.

Rovo polish done: six starters mapped to six actions, typed reusable
action descriptions, prompt and skill rewritten around asking for missing
keys, never claiming applied, freeze truth, and conceding common parts.
Handler hardening: requester always the agent, approver and freeze actor
from signed in context only. Gate demonstration set added separate from
the frozen experiment: six dangerous proposals held, zero bad writes.
Tests 247 pass. Lint clean. Interface freeze wording aligned with the
backend refusal behaviour.

Production deployed version 2.1.0, development 2.3.0, tidydev install
Up-to-date. Sharing installation link still to generate in the developer
console Distribution page and test on a clean site by a second account.
Devpost page and video script drafted in files for Godson approval.
Still ahead: Sharing link plus clean site test, two account interface
and Rovo run, QA gate and resweep 20 December, video and page final
21 December, submit midday 22 December with Godson approval.

## Current state, 20 December 2026 QA gate

Production 2.13.0 deployed 20 December 2026. Since 2.5.0: one press
demo seeding of nine labelled sample issues from the global page,
idempotent, creating no decision or precedent and refused while
frozen; rovo:mcp tools widened from read only to all six actions so
external agents can scan and propose, with no tool able to approve
or apply; a continuous integration workflow in .github/workflows/ci.yml running tests, lint and gate demo on push and pull request; a written trust
model in docs/SECURITY.md; the requester taken from the signed in
context, so the person who scans or proposes cannot approve their
own proposal and a second named human must decide, with field
writes sent separately so one rejected field cannot block the rest;
and a fourth preregistered real backlog
study on Apache Cassandra where the frozen gain of 5.5 points had an
interval including zero, reported as no measured frozen gain. Production
2.12.0 added question form and documentation artefact signals plus
a precedent priority guard and the agent panel surface listing, so
the first four studies measure the earlier core, not the 2.12.0
classifier. A fifth preregistered replication holdout study on
Apache Hadoop, 181 held out issues, not 200, then measured the
2.12.0 classifier itself: rubric
53.0 percent, precedent frozen 57.5, gain 4.5 points with interval
including zero, no measured frozen gain, bug precision 0.850 to
0.721 and feature precision 0.824 to 0.553, priority accuracy
falling below the rubric arm and far below always medium.
Clean site Sharing link run under a second account done 13 December 2026, three faults
found and fixed in 2.2.0 and 2.3.0, regression tests replay the
sequence. 338 tests pass, experiment rerun reproduces 46.4 to 92.9
percent exact match on 28 measured issues. Duplicate matching stems
tokens, uses a standard stop word list and ignores long instance
numbers, with its thresholds unchanged: the flag catches 4 of 5 seeded
duplicates and fires on 4 of 23 non duplicates, all precedent shaped
recurrences. Submitted to Codegeist 2026 on 20 December 2026 and
editable until 22 December 2026 21:00 WAT. Public page
https://devpost.com/software/tidy-rvcj0f and demo video
https://youtu.be/A9nC0hl8eAQ . The video spoken numbers still say two
of five duplicates and 253 tests and are superseded by the numbers
above. Since then a live Rovo proposal was created and held on the
provisioned Forge demo site with Rovo Enterprise, nothing written,
and the freeze refusal was exercised there, and a third preregistered
real backlog study replicated the precedent gain on Apache Flink at
11.0 points with interval 4.5 to 16.5 excluding zero. Unproven: a
Rovo proposal approved by a second account, freeze across accounts
on the clean site, and human self approval refusal in the interface
on the demo site. Proposed pricing is free
up to 10 users, then USD 1.50 per user per month for 11 to 100 users,
untested, with no Marketplace listing, no paying user and no revenue.


## Current state, 20 December 2026

Production 2.13.0 deployed, 338 tests pass, CI workflow in .github/workflows/ci.yml runs npm ci, npm test, npm run lint and npm run gate-demo on push and pull request. Package version 2.13.0 matches production. Bonus entered is Best Agents only.
