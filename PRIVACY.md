# Tidy Privacy Policy

Effective 11 December 2026.

Tidy is a Jira app built on Atlassian Forge. It proposes triage calls for
issues and applies approved changes only after a named person approves them.

## What Tidy reads

Tidy reads Jira issues in the site where it is installed, through Forge APIs,
acting as the signed in user. It reads issue summaries, descriptions, status,
priority, labels, components and assignees so it can classify each issue and
cite past triage decisions.

## What Tidy stores

Tidy stores the following in Forge app storage, inside the Atlassian site
where the app is installed:

- Triage proposals awaiting a decision
- Decisions made on those proposals, including the name of the approver
- A decision log recording each proposal, the decision, and the outcome

This data stays within Atlassian infrastructure, scoped to the installing
site. Tidy does not copy it anywhere else.

## What Tidy does not do

- No data leaves Atlassian. Tidy makes no calls to outside servers.
- No third party processors receive your data.
- No analytics, tracking or advertising of any kind.
- No sale or sharing of data with anyone.
- Tidy never writes to Jira without approval from a named person, and a
  freeze switch can halt all writes at any time.

## Retention and deletion

Stored proposals, decisions and the decision log are retained while the app
remains installed, because past decisions are the memory that makes future
proposals consistent. A site admin can remove the data at any time by
uninstalling the app, which deletes its Forge app storage for that site.

## Contact

Questions about this policy: chinedugodson31@gmail.com
