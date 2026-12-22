# Tidy security and trust model

What Tidy can do, what it cannot do, and where each claim is tested.
Production 3.9.0, Runs on Atlassian eligible. Five scopes only:
read:jira-work, write:jira-work, read:jira-user, storage:app, report:personal-data.

## Data flow

Tidy runs inside Atlassian Forge on the customer's site. It makes no
calls to servers outside Atlassian. Issue text is read through the Jira REST
API as the signed in user, classified by deterministic code in
src/core, and proposals, decision memory, the decision log and
settings are stored in Forge app storage inside the site. Linked
context, live in production 3.9.0, reads
only links stored on the issue itself under read:jira-work, renders
plain https links only, and never reads Confluence page content.
See
PRIVACY.md. The Rovo agent and MCP tools call the same typed actions;
neither has a private write path.

## Write invariants

1. Nothing is written to Jira before a named human approves. A scan,
   a dry run, a precedent check and an MCP or Rovo proposal all store
   at most a pending proposal. Tested in test/gate.test.js and
   test/rovo-actions.test.js.
2. The requester cannot decide their own proposal, and agent
   identities can never decide. The requester is the signed in
   person who scanned or proposed, taken from the signed in context
   only, or the agent identity when no person invoked the action.
   The approver identity also comes from the signed in context only;
   a caller supplied requester or approver field is ignored, so it
   cannot bend the check. Tested in
   test/resolver-regression.test.js.
3. The administrator freeze halts all writes, including demo seeding.
   Proposals can still be created and read while frozen, rejection
   still records because it writes nothing, and approval lands after
   the freeze lifts.
4. Before writing, the executor reclassifies the live issue and holds
   the write if the call has drifted since approval. A held or failed
   apply can be retried by a named human without deciding twice.
5. Applying twice changes nothing the second time. The write plan is
   a delta: labels merge, priority and component are set only when
   they differ, and a receipt comment records the decision and the
   cited precedent.
6. Labels are confined to a fixed vocabulary, and the category label
   always follows the decided category, so an override cannot leave a
   stale category label behind.
7. Demo seeding creates at most nine labelled sample issues in the
   project a named person selects, skips any whose summary already
   exists, creates no decision or precedent, and is refused while
   frozen or without a named presser. Tested in
   test/demo-seed.test.js.

## Agent surface

Six typed Rovo actions: scan, explain, propose, check precedent,
dry run, read log. The rovo:mcp tools expose all six to external
agents, including scan and propose, because proposing writes nothing
to Jira. No Rovo or MCP tool can approve, reject, override or apply.
That absence is asserted against the manifest in
test/demo-seed.test.js. Deterministic code decides; the agent
proposes, explains and cites, and says so whenever it proposes.

## Known limits

Self approval refusal is proven in unit tests, a core run and the
live interface. A second account approval has landed live, with the
stored proposal loading under its original requester and the writes
applying only after that approval. The agent panel surface listing is
live in production 3.9.0.
The Marketplace free listing is submitted and pending review; no
customer pilot, customer adoption or revenue is claimed; the 22 Dec pilot was on a fresh site, and earlier external runs were on seeded sandbox sites. Judges install Tidy Judge, the
same code deployed as a separate unlicensed judge copy (2.8.0),
while approval is pending; the Marketplace submission was at
version 3.1.0 and production has since moved to 3.9.0. The classification evidence and its limits are in the
README and the five real backlog study reports in this folder.
