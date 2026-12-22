# Tidy agent surfaces, one bonus entered, and why Teamwork Graph is absent

The Best Agents claim in one line: an agent that cannot approve its
own work. Every agent surface proposes inertly, a named human who is
not the requester decides, and the override reason becomes precedent
the next proposal cites. Autonomy is deliberately capped at proposal.

Bonus entered: Best Agents only. Codegeist rules allow at most one grand prize and one bonus prize, so Tidy does not claim both Rovo and MCP bonuses; MCP and skill are surfaces on the same gate, not a second bonus claim.

![Tidy Best Agents surfaces and approval gate](assets/best-agents-surfaces.svg)

Tidy enters Apps for Software Teams for Best Agents, with MCP and skill surfaces proven in
the manifest on the same actions. The stack is
depth on one gate, not breadth across unrelated integrations. Every
surface below calls the same six typed actions, and no surface can
decide a proposal.

## What is in the manifest today

| Surface | Manifest module | What it can do | What it can never do |
| --- | --- | --- | --- |
| Rovo agent | `rovo:agent` | Scan, explain, propose, check precedent, dry run, read the decision log | Approve, reject, override or apply |
| MCP tools | `rovo:mcp` | The same six actions for external agents. Scan and propose store inert proposals only | Approve, reject, override or apply |
| Rovo skill | `rovo:skill` | Reuse the same six actions inside another agent workflow | Bypass the gate, because the actions are the gate |

The approval inbox shows this stack in the agent panel under "How
agents reach Tidy", beside the tool calls and the approval state, so a
judge sees the boundary where the decision happens rather than only on
the submission page. The panel listing is live in production
3.9.0.

Five scopes only, unchanged by this stack:

`read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`, `report:personal-data`.

## Teamwork Graph verdict: not feasible without breaking scopes

Teamwork Graph was checked again on 20 December 2026 against the
Atlassian developer documentation and rejected for this deadline. The
reason is scope cost, not lack of interest.

1. Every object type a graph query reads needs its own scope in the
   manifest, in the `read:graph:<object>:<product>` pattern, including
   object types only traversed on the way to a result. A user to team
   traversal needs `read:graph:user:atlassian` and
   `read:graph:team:atlassian`. Reading Jira work items needs
   `read:graph:issue:jira`.
2. The organisation admin must grant those scopes when installing or
   configuring the app, and an admin can toggle each one off. A missing
   or disabled scope produces no error. The query succeeds and quietly
   omits the unreadable rows, so a judge could see an empty result with
   no explanation on screen.
3. The graph API is a Preview surface with curated queries or persisted
   Cypher queries registered ahead of time. Raw Cypher at request time
   is not the route. That is new code, a new query registration step
   and a new failure mode in front of a three minute judge recipe.
4. Tidy triage does not need graph traversal to make its call. The
   precedent it cites is its own decision memory in Forge storage, and
   the owner and stakes it shows come from the issue itself. A graph
   query would add install friction for context the proposal does not
   use, which is decoration, not depth.

Adding graph scopes would break the five scope clean install story a
judge can verify in minutes, and would put an organisation admin grant
between the judge and the first proposal. The honest trade is stated
plainly: Tidy gives up the Teamwork Graph bonus pool and keeps the
install path, the gate and the measured loop intact.

## The safe fallback: linked context from the issue itself

Context still reaches the approver, without any new scope. The detail
view carries a Linked context panel built only from links Jira
already stores on the issue, read under the existing read:jira-work
scope: issue links with their relationship and status, blockers
first, parent and subtasks, remote links, which is where Jira
records a linked Confluence page with its title, and links written
in the description or comments. The explain, dry run and precedent
check actions return the same list, so an agent sees the context the
approver sees. Confluence page content is never read, no graph query
runs, and only plain https links render. A scan carries issue and
description links from its one search call; remote links load lazily
for the selected issue, and if that read fails the panel says so
instead of failing triage. This panel is live in production 3.9.0, and no Teamwork Graph claim is made for it.

Sources checked 20 December 2026:

- Call the Teamwork Graph API:
  https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/
- Teamwork Graph scopes:
  https://developer.atlassian.com/platform/teamwork-graph/scopes/
- requestTeamworkGraph bridge reference:
  https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/
- Jira issue remote links, read under the classic read:jira-work
  scope already in the manifest:
  https://developer.atlassian.com/cloud/jira/platform/rest/v2/api-group-issue-remote-links/

## Verify it in one minute

1. Open `manifest.yml`. Confirm the five scopes above and no
   `read:graph` scope anywhere.
2. Confirm `rovo:agent`, `rovo:mcp` and `rovo:skill` all list the same
   six action keys, and that no action key approves or applies.
3. Run `npm test`. The presentation tests assert the scope list, the
   absence of graph scopes, the six action stack on every surface, and
   that the built interface bundle carries the agent panel listing, so
   the claim cannot drift from the shipped files unnoticed.
4. Open the approval inbox. The agent panel lists the three surfaces
   and the gate line under them.
5. Select an issue with a Confluence page or another issue linked in
   Jira. The Linked context panel lists it with its relationship,
   under the same five scopes, and states that Confluence content is
   not read. 

## What would change the verdict

A post hackathon version could earn graph context honestly if a pilot
team asks who else is blocked by similar work, and if that answer
changes the triage call rather than decorating it. That version would
declare the smallest set of graph scopes for that one query, handle
the silent empty result case on screen, and prove a clean install with
an organisation admin grant before claiming the surface. None of that
is claimed today.
