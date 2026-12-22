# Tidy judge path, about three minutes

Tidy is a Forge app for Jira. The claim to test is one closed loop:
precedent cited triage, writes held for a named approver, outcomes and
overrides feeding memory, and a freeze switch that halts writes. This
page is the fastest honest route through it, with what each step
should show and what is not claimed.

## Sixty second verdict

1. Held out evidence: Kafka plus 8.5 and Flink plus 11.0 points,
   intervals exclude zero. Spark negative, published. docs/BENCHMARKS.md
2. Live loop: George overrode KAN-4 to Bug/High 22 Dec on
   tidy-sandbox-paul-20261220, rescan made KAN-5 cite KAN-4 at 92 percent,
   writes held. Separate seeded site tidy-pilot-paul-20261222: KAN-6 cited KAN-4.
3. Agent boundary: Rovo, MCP and skill can scan and propose. No tool
   can approve, reject, override or apply. A named human decides.
4. Fresh site pilot 22 Dec on fresh site tidy-pilot-team-20261222, disclosed as newly created and not a pre-existing backlog: n=11 decisions, 10 approved, 1 rejected, no overrides, three sample tasks and eight manual issues approved Other/Medium as written, George second approver, 76.5 seconds, receipts verified. Agreement percentage not claimed, denominator basis unclear. No adoption or revenue claimed.
   Human saving modelled, not measured.

## Fastest route, no install

Watch the canonical live demo video https://youtu.be/DcsmLs1Qaug , then read the
measured experiment table and the real backlog section in the README.
The five preregistered study reports in this folder carry the full
protocols: Spark negative, Kafka gain, Flink replication, Cassandra
200 held out and Hadoop replication holdout 181 held out, newer
classifier, frozen gain intervals including zero.

## Live route on the demo site

A Forge demo site with Rovo Enterprise has Tidy production 3.9.0, with written priority shrunk toward medium and critical or high signals surfaced as an escalation flag,
installed.

1. Open Rovo Chat and enable the Tidy agent under Browse Agents.
2. Run a starter, for example dry run triage on one issue. Expected:
   a classification with reasons, confidence, missing information and
   any cited precedent with its owner and date. Nothing is created.
3. Ask Tidy to propose triage for one issue. Expected: one pending
   proposal, held. The agent states that a named human who is not the
   requester must approve, and nothing is written to the issue.
4. Open the Tidy global page in Jira. Expected: the approval inbox,
   blocked work first, with verdict, precedent cited, proposed
   writes and risk in that order, then approve, reject or override.
5. Approve as a different person from the requester. Expected: a
   delta write only, labels merged, priority and component set only
   when they differ, and a receipt comment naming the decision and
   the precedent. Approving again changes nothing.
6. Override one proposal with a reason, then scan a similar new
   issue. Expected: the new proposal cites the override as precedent
   and flags any contradiction with the rubric call.
7. Turn on the administrator freeze and try to approve. Expected:
   approval is refused while frozen, proposals can still be created
   and read, and approval lands after the freeze is lifted.
8. Open the decision log. Expected: the append only record with
   agreement, override and rejection rates computed from it.

Self approval is refused by design: the requester cannot decide
their own proposal, and agent identities can never decide. A second
account approval has landed live: the main account scanned, the
second account opened Tidy without scanning, the stored proposal
loaded with the original requester intact, approval applied the
writes, and the decision log recorded the approval. Self refusal and
freeze refusal have also been exercised in the live interface. External sandbox proof, not a customer pilot: KAN-10 ("Typo setup guide") was approved by George as second approver, with a receipt at 2026-12-20T16:42:57Z recording Docs category, Low priority, and labels documentation and good-first-issue applied. External sandbox run completed on 22 December 2026: Tidy Judge was installed on tidy-sandbox-paul-20261220.atlassian.net, five scopes approved, judge demo run on seeded KAN issues, nine proposals waiting with six held by risk and nothing approved or written in that run; George then overrode KAN-4 to Bug/High and KAN-5 cited it as precedent. This was a seeded sandbox run, not a customer pilot. No customer adoption or revenue is claimed. Outreach is separate: 15 asks sent, zero replies so far.

## Install route on your own site

Use the short install page, https://godson-droid.github.io/tidy/install.html, which redirects to Atlassian's signed Forge install page for Tidy Judge (app ID 419e54be-985b-4303-b637-fb31a0c79384). Tidy Judge is the same code deployed as a separate unlicensed judge copy (its own version line, 2.8.0): the Marketplace listing for Tidy was submitted at version 3.1.0 and is pending review, production has since moved to 3.9.0, so the submitted Marketplace build is not the current production build; while approval is pending judges should install this judge copy instead.


## Judge access
Devpost's Try it out links include the short install page, https://godson-droid.github.io/tidy/install.html, which redirects to the signed Forge install link, plus the GitHub repo. The signed link itself is too long for Devpost's Try field (255 characters), so it is also in Devpost Additional info and in the README. To try Tidy, install it on a Jira Cloud site you administer, open Apps > Tidy Judge, enter a project key, and press Run judge demo once. That is the whole install friction: one signed link, five scopes shown before grant, no shared credentials, no server outside Atlassian. No shared credentials are needed. The one-atlas demo site above is invite-only, not public self-serve, so judges without an invite should use this install route. The app requests exactly five scopes: read:jira-work, write:jira-work,
read:jira-user, storage:app and report:personal-data. It makes no calls to servers outside Atlassian and stores proposals, decisions and the decision log in
Forge app storage inside your site. See PRIVACY.md.

On a clean free site with no Rovo entitlement the agent surface may
not appear. That is a platform availability limit, not an app
failure: the approval inbox, the gate and the decision log all work
without it.

Seeded demo data in one press: enter a project key on the Tidy
global page and press Run judge demo. One press creates nine labelled
sample issues in that project, scans them and stores the proposals,
so the approval inbox is filled with no second scan. It is
idempotent, the samples are safe to delete, and no decision or
precedent is created. The page then shows the four step loop with
the real issue keys: seeded and scanned, a second named person
overrides the weak checkout call, because the person who pressed is
the requester and cannot decide their own proposals, rescan, and the
similar follow up report cites that decision. Pressing Run judge
demo again after the override performs that rescan itself. This one press flow is live in production 3.9.0.
The bonus surfaces, and why Teamwork Graph is absent rather than
claimed, are recorded in BEST_AGENTS_SURFACES.md in this folder. The short
version: graph queries need new per object graph scopes and an
organisation admin grant at install, which would break the five
scope install above, so the stack stays at the Rovo agent, MCP tools
and Rovo skill on one gate. The safe fallback is a Linked context
panel reading links stored on the Jira issue itself, including a
linked Confluence page title from its remote link, under the
existing read:jira-work scope with Confluence content never read.
It is live in production 3.9.0.

The experiment folder also holds 40 synthetic issues with known
correct triage and a seed script. The measured protocol and its
honest limits are in the README. The trust model is in SECURITY.md
in this folder.

## Sandbox route, no real backlog, no shared credentials

Install on a Jira Cloud site you administer, press Run judge demo in a test project, review the nine seeded proposals with Freeze on so no writes are enabled, then lift freeze and have a second named person decide. Shared judge credentials are deliberately not published: a shared login cannot prove named approver or self approval refusal. Permissions, retention and uninstall deletion are stated in the README sandbox section and PRIVACY.md.

## Run the tests

npm test

351 tests cover classification, precedent citation, contradiction
flagging, duplicate detection, the approval gate, self approval,
freeze, idempotent apply, executor drift holds, override learning in
both directions, the precedent override guard and modern and legacy
priority mapping. npm run lint checks the core modules. The gate
demonstration, six dangerous proposals held with zero bad writes
executed, runs with npm run gate-demo.

## Numbers, with their limits beside them

Canonical set: docs/BENCHMARKS.md. Seeded written priority after
shrinkage is 39.3 to 60.7 percent and exact match 21.4 to 57.1 percent;
the older 75 to 100 priority signal figure is superseded and must not be
quoted as current.

Seeded synthetic set (not held out), 28 measured issues: category accuracy
46.4 percent with precedent off, 92.9 percent with precedent on.
Eight measured issues were designed to be learnable from precedent,
so part of that gain is by construction.

Held out real backlogs, preregistered, time split, labels recorded by those projects. These are held out results, not seeded results. Spark, 327 holdout issues, before safeguards: no measured
gain, a negative result. Kafka, 200 holdout issues, bug against
feature only: precedent frozen gain 8.5 points, interval 1.5 to 15.0
excluding zero. Flink, 200 holdout issues, identical protocol:
gain 11.0 points, interval 4.5 to 16.5 excluding zero. Cassandra,
200 holdout issues, identical protocol: frozen gain 5.5 points,
interval minus 0.5 to 12.0 including zero, so no measured frozen
gain there; sequential gain 9.0 points, interval 3.0 to 15.0, under
a perfect approver assumption. Priority accuracy stayed below
always predicting medium on Spark, Kafka, Flink and Hadoop, and
Cassandra priority was unscored because its recorded values fall
outside the frozen mapping. Hadoop replication holdout, 181 held
out issues, not 200, identical protocol, first real backlog reading
of the deployed 2.12.0
classifier: rubric 53.0 percent, precedent frozen 57.5 percent,
gain 4.5 points, interval minus 3.9 to 12.7 including zero, so no
measured frozen gain; bug precision fell 0.850 to 0.721 and feature
precision 0.824 to 0.553 as recall rose. Two of four post safeguard
frozen gains excluded zero and two did not. Question and docs
classification is unmeasured on real data. Fresh preregistered Apache HBase holdout for the 2.15.0 priority shrinkage: written priority 79.0 percent frozen against 78.0 percent always medium, interval including zero, no gain claimed. No paying user or revenue is claimed; pilot
External sandbox run completed on 22 December 2026: Tidy Judge was installed on tidy-sandbox-paul-20261220.atlassian.net, five scopes approved, judge demo run on seeded KAN issues, nine proposals waiting with six held by risk and nothing approved or written in that run; George then overrode KAN-4 to Bug/High and KAN-5 cited it as precedent. This was a seeded sandbox run, not a customer pilot. No customer adoption or revenue is claimed. Outreach is separate: 15 asks sent, zero replies so far.

Duplicate flag on the synthetic set: 4 of 5 duplicates caught, flags
on 4 of 23 non duplicates, precedent linking found all 5. The flag
is a proposal for the approver to confirm, not a finding.

Pricing is proposed and untested: free up to 10 users, then
USD 1.50 per user per month for 11 to 100 users. The Marketplace listing is submitted and pending review.

Measured machine timing, 20 December 2026 local run: scanning 40 issues took 20 ms median; classifying one issue took 0.03 to 20.4 ms depending on decision memory size; live approved write receipt was about 2 to 3 seconds. Human time saved remains modelled at 4.35 minutes per typical issue, not measured with a real team.
