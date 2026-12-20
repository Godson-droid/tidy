# Tidy judge path, about three minutes

Tidy is a Forge app for Jira. The claim to test is one closed loop:
precedent cited triage, writes held for a named approver, outcomes and
overrides feeding memory, and a freeze switch that halts writes. This
page is the fastest honest route through it, with what each step
should show and what is not claimed.

## Fastest route, no install

Watch the demo video linked from the submission page, then read the
measured experiment table and the real backlog section in the README.
The four preregistered study reports in this folder carry the full
protocols: Spark negative, Kafka gain, Flink replication, Cassandra
frozen gain interval including zero.

## Live route on the demo site

A Forge demo site with Rovo Enterprise has Tidy production 2.8.0
installed: https://one-atlas-a3z0g.atlassian.net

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
their own proposal, and agent identities can never decide. That
refusal is proven in the unit tests and in a core run against the
developer site. A live self approval refusal and a second account
approval of a Rovo proposal on the demo site are not yet proven and
are not claimed.

## Install route on your own site

Use the Sharing installation link on the submission page. The app
requests exactly four scopes: read:jira-work, write:jira-work,
read:jira-user and storage:app. It makes no calls to outside
servers and stores proposals, decisions and the decision log in
Forge app storage inside your site. See PRIVACY.md.

On a clean free site with no Rovo entitlement the agent surface may
not appear. That is a platform availability limit, not an app
failure: the approval inbox, the gate and the decision log all work
without it.

Seeded demo data in one press: enter a project key on the Tidy
global page and press Seed demo issues. Nine labelled sample issues
are created in that project, idempotently and safe to delete, with no
decision or precedent created. Scan, then have a second named person override the weak checkout
call, because the person who scans is the requester and cannot
decide their own proposals. Scan again, and the similar follow up
report cites that decision.
The experiment folder also holds 40 synthetic issues with known
correct triage and a seed script. The measured protocol and its
honest limits are in the README. The trust model is in SECURITY.md
in this folder.

## Run the tests

npm test

304 tests cover classification, precedent citation, contradiction
flagging, duplicate detection, the approval gate, self approval,
freeze, idempotent apply, executor drift holds, override learning in
both directions, the precedent override guard and modern and legacy
priority mapping. npm run lint checks the core modules. The gate
demonstration, six dangerous proposals held with zero bad writes
executed, runs with npm run gate-demo.

## Numbers, with their limits beside them

Synthetic seeded set, 28 measured issues: category accuracy
46.4 percent with precedent off, 92.9 percent with precedent on.
Eight measured issues were designed to be learnable from precedent,
so part of that gain is by construction.

Real backlogs, preregistered, time split, labels recorded by those
projects. Spark, 327 holdout issues, before safeguards: no measured
gain, a negative result. Kafka, 200 holdout issues, bug against
feature only: precedent frozen gain 8.5 points, interval 1.5 to 15.0
excluding zero. Flink, 200 holdout issues, identical protocol:
gain 11.0 points, interval 4.5 to 16.5 excluding zero. Cassandra,
200 holdout issues, identical protocol: frozen gain 5.5 points,
interval minus 0.5 to 12.0 including zero, so no measured frozen
gain there; sequential gain 9.0 points, interval 3.0 to 15.0, under
a perfect approver assumption. Priority accuracy stayed below
always predicting medium on Spark, Kafka and Flink, and Cassandra
priority was unscored because its recorded values fall outside the
frozen mapping. Question and docs classification is unmeasured on
real data. No external pilot, paying user or revenue is claimed; pilot
outreach is sent and replies are pending.

Duplicate flag on the synthetic set: 4 of 5 duplicates caught, flags
on 4 of 23 non duplicates, precedent linking found all 5. The flag
is a proposal for the approver to confirm, not a finding.

Pricing is proposed and untested: free up to 10 users, then
USD 1.50 per user per month for 11 to 100 users. There is no
Marketplace listing today.
