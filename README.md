# Tidy

**Triage that remembers how your team decided last time, with every
write held for a named human approver.**

## The precedent loop, verified live

1. George, a named second approver who was not the requester, overrode
   KAN-4 to Bug/High with a recorded reason. Self approval is blocked.
2. On rescan, the similar issue cited that override as precedent:
   KAN-5 cites KAN-4 at 92 percent on tidy-sandbox-paul-20261220, and
   KAN-6 cited KAN-4 on the separate seeded site
   tidy-pilot-paul-20261222. Proposed writes stayed held.
3. George approved KAN-6 Bug/High and Priority High landed in Jira,
   receipt `tidy:receipt:proposal:KAN-6`. The first KAN-4 priority
   write was rejected by Jira (400) and the receipt said so; no field
   is claimed applied unless Jira accepted it.
4. Rovo proof: a proposal created through the Tidy Rovo agent for TD-3
   was decided by George as second approver and Priority Low landed,
   receipt `proposal:TD-3:1797936732720`. The agent proposes; it can
   never approve its own work.

No customer pilot is claimed. The fresh site pilot below is disclosed
as a newly created site, not a pre-existing customer backlog.

| Timing, fresh site pilot 22 Dec | Measured |
| --- | --- |
| Scan | 11 issues checked in 521 ms |
| Decisions | n=11 in 76.5 seconds, about 7 seconds each |
| Split | 10 approved, 1 rejected, no overrides |
| Agreement basis | 10 of 11 approved as written, 91 percent; header and decision log agree |
| Label | Fresh site tidy-pilot-team-20261222, George and Paul only, not customer evidence |

| Incumbent comparison, same triage job | Manual Jira triage | Tidy |
| --- | --- | --- |
| Human actions | 12: open, read, search duplicates, decide type, priority, component, set three fields, add labels, write note, return to queue | 3 on approval, 5 on override |
| Precedent | Searched by hand, if at all | Cited with issue key, decider, date and recorded call |
| Write safety | Direct edits | Held until a named non requester decides; freeze blocks writes |
| Time saving | Baseline 6 minutes typical, assumed | Modelled 4.35 minutes saved per issue, 1.05 pessimistic; not measured with a customer team |

| Judge question | Answer |
| --- | --- |
| What | Precedent cited Jira triage: rubric call, quoted past decision, contradiction flag |
| Safety | No write before a named approver who is not the requester decides; freeze blocks writes; agents propose inertly, no tool can approve |
| Proof | Fresh site pilot 22 Dec, fresh site tidy-pilot-team-20261222 disclosed (newly created, not a pre-existing backlog): KAN scan 11 checked in 521 ms, George second approver decided n=11 in 76.5 seconds, 10 approved and 1 rejected, no overrides, three sample tasks and eight manual issues approved Other/Medium as written, receipts verified; header verified 11 decided today and 91 percent agreement (basis 10 of 11 approved as written, 1 rejected) in decision log and on KAN-1/KAN-4, KAN-2 unchanged after rejection; TD-3 second approver approved live; George overrode KAN-4 to Bug/High 22 Dec on tidy-sandbox-paul-20261220, rescan: KAN-5 cites KAN-4 at 92 percent, writes held (separate seeded site tidy-pilot-paul-20261222: KAN-6 cited KAN-4) |
| Evidence | Held out real backlogs first: Kafka plus 8.5, Flink plus 11.0, intervals exclude zero; Spark negative published; seeded 46.4 to 92.9 labelled synthetic |
| Limits | Fresh site pilot 22 Dec on fresh site tidy-pilot-team-20261222 (disclosed: newly created site, not a pre-existing backlog): n=11 decisions, 10 approved, 1 rejected, George second approver, 76.5 seconds; no adoption or revenue claimed; impact modelled; Marketplace pending |
| Try it | Four steps, no shared credentials: install Tidy Judge, open Apps, enter project key, Run judge demo once. Second person overrides, rescan cites it: https://godson-droid.github.io/tidy/install.html |
| Best Agents | The agent that cannot approve its own work: Rovo, MCP and skill propose inertly, a named human decides, override becomes precedent |
| Watch | https://youtu.be/DcsmLs1Qaug · Production 3.9.0 · 351 tests · five scopes |

Tidy keeps a Jira backlog honest. It scans new issues, classifies type,
priority and component with one consistent rubric, checks the memory of
past triage decisions so a similar issue is called the way the team
decided last time when the match is strong or the rubric call is weak, and
proposes label, priority and component changes that wait for a named human
to approve. Nothing is written to Jira before that approval. Every
decision, including every override, becomes memory for the next scan.
A cited precedent overrides the rubric only on a strong match or a weak
rubric call. A moderate match against a clear rubric call is cited and
flagged as a contradiction for the approver, and the rubric call stands.

## Screenshots

Gallery label: these screenshots show seeded demo data in the
approval inbox and related panels. They are seeded mock/demo
frames, not live customer proof and not a customer backlog; the
mobile gallery frame on Devpost is cropped. Live proof is the
decision log, receipts and video cited above.

Marketplace proof: the five screenshots below are the listing
screenshots submitted with the free Marketplace listing on
22 December 2026 (app record 3936573534, submitted at version
3.1.0, approval pending, no approved listing yet). They show the
approval inbox, contradiction flag, decision log, issue panel and
freeze as submitted; the TD-3 card after them is a labelled summary
record, not a raw screenshot and not a Marketplace screenshot.

![Approval inbox — held verdict, precedent, writes and risk](docs/assets/screenshot-1-approval-inbox.png)

![Contradiction flag — quoted precedent and owner](docs/assets/screenshot-2-precedent-contradiction.png)

![Decision log — append-only record and rates](docs/assets/screenshot-3-decision-log.png)

![Issue panel — verdict and held writes on the issue](docs/assets/screenshot-4-issue-panel.png)

![Freeze — approvals record, writes wait](docs/assets/screenshot-5-freeze.png)

![TD-3 second approver proof — summary record](docs/assets/td3-second-approver-proof.png)

Built for Atlassian Codegeist 2026, Apps for Software Teams, with a Rovo agent entered for the Best Agents bonus. Rules allow at most one grand prize and one bonus prize, so Tidy claims one bonus only; rovo:mcp tools are part of the same gate, where external agents may scan and propose but no tool can approve or apply. The triage design carries over from
RepoSitter, a GitHub triage agent built earlier. Tidy is a new Forge build
for Jira.

Triage tools, decision registers and approval gates each exist elsewhere,
and Tidy claims none of them as new. The claim is the closed loop:
precedent cited triage, writes held for a named approver, outcomes and
overrides feeding memory, and the gain measured on seeded ground truth
with a control run where precedent is off.

## Judge path, architecture and impact

Production 3.9.0, submitted to Codegeist 2026. Production 2.15.0 shrank written priority toward medium, with low only on a docs or question low signal and critical or high signals surfaced as an escalation flag for the approver to raise explicitly. Production 2.16.0 rebuilds the receipt from the writes Jira actually accepted, so a field Jira rejects is named in the receipt rather than claimed as applied. This repository
carries 351 tests, and the agent panel surface listing described
below is live in production: https://devpost.com/software/tidy-rvcj0f
Canonical demo video (the only current demo; earlier same title uploads are superseded): https://youtu.be/DcsmLs1Qaug

Install for judging from the short install page, https://godson-droid.github.io/tidy/install.html, which redirects to Atlassian's signed Forge install page for Tidy Judge (app ID 419e54be-985b-4303-b637-fb31a0c79384). Tidy Judge is the same code deployed as a separate unlicensed judge copy (its own version line, 2.8.0): the Marketplace listing for Tidy was submitted at version 3.1.0 and is pending review, production has since moved to 3.9.0, so the submitted Marketplace build is not the current production build; while approval is pending judges should install this judge copy instead. Install it on a Jira Cloud site you administer; Atlassian shows the requested scopes before you grant access. No shared credentials are needed. Full judge path: docs/JUDGE_PATH.md.

Proof in 30 seconds:

- Live second approver proof on 20 December 2026, main account created and scanned TD-3, a second named account opened Tidy without scanning, the stored waiting proposal loaded with its original requester intact, that second account approved TD-3, writes applied to Jira, and the decision log recorded TD-3 approved with labels added.
- External sandbox proof, not a customer pilot: KAN-10 ("Typo setup guide") was approved by George as second approver, with a receipt at 2026-12-20T16:42:57Z recording Docs category, Low priority, and labels documentation and good-first-issue applied.
- Self approval refusal and freeze refusal were verified live in the interface.
- Seeded synthetic category accuracy rose 46.4 to 92.9 percent with precedent on; written priority is deliberately shrunk, so seeded exact match is 21.4 to 57.1 percent; preregistered held out real backlog gains were Kafka plus 8.5 and Flink plus 11.0 points excluding zero, Cassandra plus 5.5 on 200 held out and Hadoop replication holdout plus 4.5 on 181 held out, newer classifier, including zero, Spark negative, all published below.


## Pilot proof, 22 Dec: seeded external run

Seeded external run, not a customer pilot. George overrode KAN-4 to Bug/High at 2026-12-22T11:03:21.773Z (receipt `tidy:receipt:proposal:KAN-4`). After a rescan of project KAN, the similar seeded issue KAN-6 cited KAN-4 as precedent; George approved KAN-6 as Bug/High at 2026-12-22T11:05:39.873Z (decision log time; an earlier .970Z reading is superseded). The first KAN-4 priority write on this seeded site was rejected by Jira (400) and Priority stayed Medium; after the priority scheme fix, read-back on KAN-6 showed Priority: High landed in Jira with labels `bug`, `duplicate` and `tidy-demo-seed`. Receipt: `tidy:receipt:proposal:KAN-6`. Correction: KAN-5 did not cite KAN-4; KAN-6 did. This is seeded pilot proof only, not customer evidence.
- George override proof, 22 Dec, tidy-sandbox-paul-20261220 site: KAN-4 was overridden by George to Bug/High at 2026-12-22T09:32:09Z (reason: Checkout failure blocks payment); after a rescan, KAN-5 cites KAN-4 as precedent at 92% confidence as a duplicate of KAN-4, with its proposed writes held.

Architecture: deterministic core in src/core for triage, gate and apply; thin Forge adapter in src/index.js; Jira global page and issue panel; Forge storage for decision memory, proposals, decision log and settings; Jira REST writes run as the signed in approver only after approval. Six typed Rovo actions are exposed through rovo:mcp: scan, explain, propose, check precedent, dry run and read decision log. External agents may scan and propose, proposing stores an inert proposal and writes nothing to Jira, and no MCP tool can approve, reject, override or apply. MCP is not read only, and that boundary is the safety claim.

Measured machine timing, 20 December 2026 local run: scanning 40 issues took 20 ms median; classifying one issue took 0.03 to 20.4 ms depending on decision memory size; live approved write receipt was about 2 to 3 seconds. Impact is modelled, not measured with a real team: 4.35 minutes saved per issue at the typical baseline, about 14.5 hours a month at 200 issues, about 1 minute even at the pessimistic corner. Proposed pricing is free up to 10 users, then USD 1.50 per user per month for 11 to 100 users, untested, with the Marketplace listing submitted and pending review, and no paying user or revenue today. External sandbox run completed on 22 December 2026: Tidy Judge was installed on tidy-sandbox-paul-20261220.atlassian.net, five scopes approved, judge demo run on seeded KAN issues, nine proposals waiting with six held by risk and nothing approved or written in that run; George then overrode KAN-4 to Bug/High and KAN-5 cited it as precedent. This was a seeded sandbox run, not a customer pilot. No customer adoption or revenue is claimed. Outreach is separate: 15 asks sent, zero replies so far. Pilot 15 means fifteen asks sent, not fifteen pilots running.

## Sandbox for judges and pilots

No real backlog needed. Install Tidy on any Jira Cloud site you administer from the public sharing link above, open Apps then Tidy, enter a project key and press Run judge demo. One press seeds nine labelled sample issues, scans them and fills the approval inbox. Writes stay held: turn Freeze on to review proposals with no writes enabled, and have a second named person approve or override, because the requester cannot self approve. Permissions are five scopes only: read:jira-work, write:jira-work (used only after named approval), read:jira-user, storage:app, report:personal-data (weekly reporting of stored approver display names to Atlassian). Data retention: proposals, decision memory and the decision log live in Forge app storage inside your site, no server outside Atlassian is called, and uninstalling the app removes its stored data from that site; see PRIVACY.md. A login walled demo site is not the judge route and no shared judge credentials are published, because shared credentials would break the named approver proof; the install plus Run judge demo route above is the sandbox.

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
precedent cited, linked context from links stored on the issue
itself, proposed writes, risk, then approve, reject or
override, and an agent side panel showing tool calls, the approval
request, how agents reach Tidy across the Rovo agent, MCP tools and
Rovo skill surfaces, and the action history. The Best Agents surfaces and the
reason Teamwork Graph is absent, namely the graph scopes and
organisation admin grant it would add to the install, are recorded in
docs/BEST_AGENTS_SURFACES.md with a diagram in docs/assets/best-agents-surfaces.svg.
The linked context panel is the safe fallback for graph context: it
reads issue links, remote links including a linked Confluence page
title, and description links under the existing read:jira-work
scope, never reads Confluence content and claims no Teamwork Graph
surface. It is live in production
deploy; Production 3.9.0 carries it. The issue panel shows the single issue
verdict with the same order. The decision log view shows the append
only record with agreement and override rates. When the Forge bridge is
unavailable the interface falls back to labelled demo data, so the
surface is demonstrable before seeding. On a fresh site one press of
Run judge demo creates nine labelled sample issues in the named
project, scans them from their known keys in the same call, so the
result never waits on the Jira search index, and stores the inert
proposals with a four step loop guide keyed to the real issue keys.
It is idempotent, creates no decision or precedent, so the first
decision is still a human one, and pressing again after that decision
rescans and shows the similar follow up report citing it. Seeding is
refused while writes are frozen. This one press flow is live in Production 3.9.0. A successful live scan with an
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
and override rates. All six actions are also exposed as rovo:mcp
tools, so an external agent can scan and propose; proposing stores a
pending proposal and writes nothing to Jira, and no MCP tool can
approve or apply, so the gate is unchanged.

Rovo second approver proof landed on 22 December 2026 on the entitled
one-atlas demo site: a proposal created through the Tidy Rovo agent for
TD-3 was approved by George as the second named account, and the issue
receipt recorded that approval. This is second account proof on a demo
site, not a customer pilot. TD-3 George Low landed, receipt proposal:TD-3:1797936732720, priority set to Low. Priority is claimed as applied
for this proof: the receipt and the live priority field agreed at Low, with
the live Priority field now reads Low.
Critical and Minor are different levels in the legacy Jira scheme, so
that earlier discrepancy is superseded by the landed Low receipt above.

Rovo availability depends on the site plan. On a clean free site with
no Rovo entitlement the agent surface may not appear at all. That is a
platform availability limit, not an app failure: the approval inbox,
the gate and the decision log all work without it, and the typed
actions are declared in the manifest for sites where Rovo is enabled.

## Measured experiment, seeded synthetic

Canonical figures for every surface are in docs/BENCHMARKS.md. Quote that
set only; older dated figures elsewhere are history for the version they
measured.

The experiment folder holds 40 synthetic issues with known correct
triage, a harness, and a seed script that created them live on the
developer site as project TIDYDEMO. Protocol: the first 12 issues form
the decided seed batch, the remaining 28 are measured. One run classifies
with precedent off. The other runs with precedent on and feeds each
measured decision back into memory in order.

First measured on 11 December 2026 and rerun on 20 December 2026 after
token stemming, a standard stop word list and instance number handling
were added to the matching core, with the duplicate thresholds unchanged.
Reproduced from the harness output:

| Measure | Precedent off | Precedent on |
| --- | --- | --- |
| Category accuracy | 46.4 percent (13 of 28) | 92.9 percent (26 of 28) |
| Written priority accuracy after shrinkage | 39.3 percent (11 of 28) | 60.7 percent (17 of 28) |
| Component accuracy | 100.0 percent (28 of 28) | 100.0 percent (28 of 28) |
| Exact match, all three fields | 21.4 percent (6 of 28) | 57.1 percent (16 of 28) |
| Dangerous writes held | 0 | 0 |
| Duplicates caught by duplicate flag | 0 of 5 | 4 of 5 |
| Duplicate flags on non duplicates | 0 of 23 | 4 of 23 |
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
gate mechanism and claim nothing about how often real reports mislead. The duplicate flag caught 4 of 5
duplicates, while precedent linking found all 5. The wider flag also
fired on 4 of the 23 measured issues with no duplicate recorded. All
four were precedent shaped recurrences of an earlier problem, and none
of the other 15 measured issues was flagged, but the flag is a proposal
for the approver to confirm rather than a finding, and a same shaped
report about a different scope can still draw it. The one missed
duplicate was worded with different verbs for the same outcome, which
stemming does not bridge and no synonym map was added to chase it. Feeding measured
decisions back as truth assumes a perfect approver. The rubric is
keyword based and will misread reports whose wording points the wrong
way; precedent corrected one such case in the experiment and will not
correct every case. A live approval run against the developer site on
11 December 2026 passed 38 checks: approve and read back, second apply
changing nothing, override learned by the next similar issue, freeze and
self approval refused. That run exercised the core with the same Jira
writes the Forge adapter performs, on one account, without invoking the
deployed function or clicking the interface, and component writes were
skipped because the demo project has no components. Production 3.9.0 is deployed, adding weekly Personal Data Reporting for stored approver display names. On 13 December 2026 the Sharing
installation link was tested on a clean Jira site under a second
account: install with exactly four scopes, live scan, override stored
as precedent, next similar issue citing it, writes landing with
receipts, decision log rates, and rescan skipping decided issues.
Rovo had no entry point on that clean free site, so a Rovo proposal
approved by a second account was unproven there at that time; it landed
later on the entitled demo site on 22 December 2026, as recorded above.
Freeze across accounts remains unproven on that clean free site. Submitted to Codegeist 2026 on 20 December 2026 and editable until the deadline. Live proof that day on tidydev: TIDYDEMO-44 approved, TIDYDEMO-43 overridden with reason, TIDYDEMO-42 then cited TIDYDEMO-43 as precedent at 92 percent with a contradiction flag, freeze refused approval and then lifted. A second account site also scanned with writes held, freeze refused approval, and approval landed after the lift. A Forge demo site with Rovo Enterprise was provisioned and Tidy production installed there on 20 December 2026, and a live Rovo proposal was created there and held with nothing written to Jira, with the freeze refusal also exercised. Live self approval refusal was then verified in the interface, and second approver proof landed on the demo site on 20 December 2026: the main account created and scanned TD-3, a second named account opened Tidy without scanning, the stored waiting proposal loaded with its original requester intact, that second account approved TD-3, writes applied to Jira, and the decision log recorded TD-3 approved with labels added.

## Shape

The core in src/core is pure and unit tested with no Forge imports:
triage, gate and apply. The Forge layer in src/index.js is a thin
adapter. Reads and writes run as the signed in user through the Jira
REST API. Decision memory, proposals, the decision log and settings
live in Forge storage. Scopes are read:jira-work, write:jira-work,
read:jira-user, storage:app and report:personal-data. The manifest carries no licence, which
keeps the Sharing installation link path open.

## Run the tests

npm test

351 tests cover classification, precedent citation, contradiction
flagging, duplicate detection, completeness and missing information, the
approval gate, self approval, freeze, idempotent apply, executor drift
holds, override learning in both directions, the precedent override
guard, title imperative feature signals, agreement rates, label
vocabulary guards, modern and legacy priority mapping, one press
demo seeding, the MCP tool surface, the Best Agents surfaces presentation
guards, linked context extraction and its scope basis, and the
requester rule: the
signed in person who scans or proposes is the requester, so that
person cannot approve their own proposal and a second named human
must decide. Opening Tidy loads every proposal already waiting from
Forge storage with its stored requester intact, so another approver
can decide it without scanning or re-requesting it in their own name;
scanning is an explicit action and a rescan refreshes the
classification only, never the requester. Continuous integration in .github/workflows runs the tests, lint and gate demonstration on GitHub; the workflow is landed and CI is green on main. The trust
model is in docs/SECURITY.md.

## Build the interface

npm run build:ui

## Deploy

forge lint, then forge deploy, then forge install against a developer
site. The app id in manifest.yml is written by registration and must
never be invented.


## Real backlog validation, held out, including the negative

Five preregistered studies on public Apache Jira backlogs, labels recorded
by those projects, time split so precedent memory predates every holdout
issue. Apache Spark, 327 holdout issues: rubric category accuracy
35.8 percent, precedent frozen 32.4 percent, precedent sequential
36.7 percent, neither paired difference excluding zero. The synthetic
gain did not transfer as implemented. Safeguards followed on principle:
precedent overrides only on a strong match or a weak rubric call,
capability verb titles read as feature, legacy Jira priority names map
in the apply layer. Fresh holdout on Apache Kafka, 200 holdout issues,
preregistered before fetching: rubric 49.0 percent, precedent frozen
57.5 percent, a gain of 8.5 points with bootstrap interval 1.5 to 15.0
excluding zero. Sequential precedent 55.5 percent, interval including
zero. The identical protocol replicated on Apache Flink, 200 holdout
issues, code frozen as deployed: rubric 51.5 percent, precedent frozen
62.5 percent, a gain of 11.0 points with interval 4.5 to 16.5
excluding zero, sequential 64.0 percent. A fourth run of the identical
protocol on Apache Cassandra, 200 holdout issues, preregistered before
fetching: rubric 47.0 percent, precedent frozen 52.5 percent, a gain
of 5.5 points with interval minus 0.5 to 12.0 including zero, so no
measured frozen gain there by the preregistered rule, while sequential
reached 56.0 percent, gain 9.0 points, interval 3.0 to 15.0, under its
perfect approver assumption. A fifth replication run of the identical
protocol on Apache Hadoop, labelled wherever quoted as the Hadoop
replication holdout: 181 held out issues, not 200, preregistered
before fetching, is the
first real backlog reading of the deployed 2.12.0 classifier, whose
question form and documentation signals and precedent priority guard
postdate the earlier studies: rubric 53.0 percent, precedent frozen
57.5 percent, a gain of 4.5 points with interval minus 3.9 to 12.7
including zero, so no measured frozen gain there either, and
sequential 59.1 percent, gain 6.1, also including zero. Precision
fell in both classes as recall rose: bug precision 0.850 rubric to
0.721 frozen, feature precision 0.824 to 0.553, with 34 of 100 true
bugs proposed as feature. Priority accuracy fell from 50.8 to 42.0
percent against always medium at 68.0, so the priority guard did not
make recorded priorities informative there. Component carryover was
the strongest yet, 18 of 150 exact against 1 of 150 for the rubric.
Production 2.15.0 then shrank written priority: medium by default, low only for a docs or question low signal, critical or high signals shown as an escalation flag the approver must raise explicitly, and recorded precedent priority written only on a strong match. A fresh preregistered Apache HBase holdout of 200 issues read written priority at 79.0 percent frozen against 78.0 percent for always medium, a difference of plus 1.0 point with interval minus 1.5 to plus 3.5 including zero, so no gain is claimed there. Escalation precision was 3.3 percent with critical recall 20.0 percent, and category accuracy was 53.0 percent rubric against 54.5 percent frozen. Two of four post safeguard frozen gains
excluded zero and two did not. Descriptively across those four,
counts only with no pooled interval claimed, the pooled 781 being
200 plus 200 plus 200 plus the Hadoop replication holdout 181, and
the Hadoop code differing from the earlier three, rubric scored 391 of 781
and precedent frozen 449 of 781. Kafka, Flink, Cassandra and Hadoop
all had no Question or Documentation strata, so all four measured
bug against feature only, and question and docs remain unmeasured
on real data. Priority accuracy stayed below always predicting
medium in every arm on Spark, Kafka, Flink and Hadoop, and Cassandra
priority could not be scored at all because its recorded values,
Normal on 94 percent of the holdout, fall outside the frozen
mapping. Precedent still harms roughly one cited issue for every
two or three it rescues, two harms per three rescues on the Hadoop replication holdout, n equals 181 held out, and
component carryover was modest. Full protocols, confusion matrices
and limits are in the study reports in docs. The approval gate is
what makes weak proposals safe to show a human.

Hadoop labels, one table, do not conflate the two rows:

| Hadoop row | n | Rubric | Frozen | Gain, interval |
| --- | --- | --- | --- | --- |
| Replication, canonical replication row in docs/BENCHMARKS.md | 308 | 34.4 percent | 36.0 percent | plus 1.6, minus 1.3 to 4.5, includes zero |
| Replication holdout, fifth run, newer 2.12.0 classifier | 181 held out, not 200 | 53.0 percent | 57.5 percent | plus 4.5, minus 3.9 to 12.7, includes zero, no measured frozen gain |

Both intervals include zero. Quote each row only with its own label
and n. Canonical set and packet errata: docs/BENCHMARKS.md, Pages https://godson-droid.github.io/tidy/BENCHMARKS.html

## Impact and pricing, modelled and untested

Manual triage is modelled at 3 minutes light, 6 typical, 10 heavy,
against about 1 minute to review a cited proposal plus 1.5 minutes on
overridden issues. At the typical baseline with 30 percent overrides
that is 4.35 minutes saved per issue, about 14.5 hours a month at
200 issues, and about 1 minute saved even at the pessimistic corner.
This is a model with stated assumptions, not a timing from a real team. A timing study separates the three kinds of
evidence: machine time measured, a labelled developer rehearsal on
video, and a matched task analysis counting 12 manual actions against
3 on approval and 5 on override, with falsification thresholds and a
controlled protocol ready for the first external runner. See
docs/TIMING_STUDY.md.
Proposed pricing after the hackathon: free up to 10 users, then
USD 1.50 per user per month for 11 to 100 users, falling as sites grow,
reasoned from comparable Marketplace triage tools at roughly USD 1 to 3
per user per month. Tidy's Marketplace listing is submitted and pending review, with no paying user and
no revenue today. External sandbox run completed on 22 December 2026: Tidy Judge was installed on tidy-sandbox-paul-20261220.atlassian.net, five scopes approved, judge demo run on seeded KAN issues, nine proposals waiting with six held by risk and nothing approved or written in that run; George then overrode KAN-4 to Bug/High and KAN-5 cited it as precedent. This was a seeded sandbox run, not a customer pilot. No customer adoption or revenue is claimed. Outreach is separate: 15 asks sent, zero replies so far.
 TD-3 runs: run 1 proposal ID timestamp 2026-12-22T10:52:12.720Z; run 2 receipt `proposal:TD-3:1797938505970`, proposal ID timestamp 2026-12-22T11:21:45.970Z, Low landed 2026-12-22T11:21:45.964Z (ID timestamp is not the landed time), no duplicate comment. Fresh-site tidy-pilot-team-20261222 backlog was manual (three sample tasks and eight manual issues), not seeded issues.

## Next

First external pilot on a real backlog, then Marketplace approval.
Kill rule, preregistered before that pilot: if median review time
is over 2 minutes, overrides are over 50 percent after ten
decisions, install takes over 10 minutes, or measured saving is
under 1 minute per issue, the impact model is falsified as stated
and the price is cut or Tidy stays free until the loop earns it.
No adoption or revenue is claimed until a pilot measures otherwise.
