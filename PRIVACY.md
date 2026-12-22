# Tidy Privacy Policy

Effective 22 December 2026.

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
- Decisions made on those proposals, including the approver account ID and display name
- A decision log recording each proposal, the decision, and the outcome

This data stays within Atlassian infrastructure, scoped to the installing
site. Tidy does not copy it anywhere else.

## What Tidy does not do

- No data leaves Atlassian infrastructure. The only reporting call is to Atlassian itself, through the Personal Data Reporting API described below.
- No third party processors receive your data.
- No analytics, tracking or advertising of any kind.
- No sale or sharing of data with anyone.
- Tidy never writes to Jira without approval from a named person, and a
  freeze switch can halt all writes at any time.

## Personal data reporting

Because Tidy stores approver display names, a weekly scheduled trigger
reports the account IDs those names belong to through Atlassian's Personal
Data Reporting API, using the report:personal-data scope. When Atlassian
reports an account closed or updated, Tidy erases the stored display name
for that account from proposals, decision memory, and the decision log.

## Retention and deletion

Stored proposals, decisions and the decision log are retained while the app
remains installed, because past decisions are the memory that makes future
proposals consistent. A site admin can remove the data at any time by
uninstalling the app, which deletes its Forge app storage for that site.

## Contact

Questions about this policy: chinedugodson31@gmail.com
