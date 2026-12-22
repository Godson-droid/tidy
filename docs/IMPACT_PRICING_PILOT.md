# Tidy closure slice B: impact, pricing, pilot, bonus breadth
20 Dec 2026. Deadline 22 Dec 2026 21:00 WAT. No submit, publish, upload,
deploy or outreach sent in this slice. No manufactured user or revenue.

Superseded in part later on 20 Dec 2026, kept as the dated record of
this slice. Since it was written: tests rose from 253 to 338, the
duplicate flag from 2 of 5 to 4 of 5 with flags on 4 of 23 non
duplicates, production reached 2.13.0 with one press demo seeding,
the agent panel surface listing, question form and documentation
signals and a precedent priority guard, rovo:mcp tools widened so external agents can scan and propose while
no tool can approve or apply, and the requester taken from the
signed in context so the person who scans cannot approve their own
proposal, the entry was submitted, preregistered
real backlog studies landed with precedent gains excluding zero on
Kafka and Flink after the Spark negative and a fourth on Cassandra
whose frozen gain interval included zero, a live Rovo proposal was
held on the demo site with the freeze refusal exercised, and pilot
outreach was sent with replies pending. The MCP reasoning in section
5 below is superseded by that widening. Current numbers live in the
README and docs/JUDGE_PATH.md. The impact model and pricing
reasoning below stand as written, still modelled and untested.

## 1. Experiment rerun, first hand today

Dated record, superseded figures: the priority 75.0 to 100.0 and exact
match wording below measured the pre shrinkage signal. Current canonical
figures are in docs/BENCHMARKS.md: written priority 39.3 to 60.7 percent,
exact match 21.4 to 57.1 percent, category 46.4 to 92.9 percent.
- `node experiment/run-experiment.mjs`: reproduces exactly. Exact match
  46.4 percent (13/28) precedent off, 92.9 percent (26/28) on. Priority
  75.0 to 100.0. Category 46.4 to 92.9. Component 100 both runs.
  Duplicates flag 2/5, precedent linked 5/5, precedent cited 13/28,
  contradictions 13, dangerous writes held 0/0, precedent shaped subset
  0/8 to 8/8. results.json rewritten identical; git status clean.
- `npm test`: 253 pass, 0 fail. `npm run gate-demo`: 6/6 dangerous
  proposals held, 0 bad writes, 3 corrected by override, 2 rejected,
  1 executor drift hold, 2 refused approval attempts. Constructed set,
  mechanism only, no frequency claim.
- Honest ceiling unchanged: synthetic author written 28 measured, 8
  learnable by construction, perfect approver, component routing
  unproven, duplicate flag weak. Nothing in this slice removes that.

## 2. Time saved model, explicit assumptions, not a measurement
This is a model with stated inputs, labelled as such everywhere it is
used. It must never be quoted as measured time saved.

Manual baseline per issue, three cases:
- Light, 3 minutes: skim, decide, apply fields. No duplicate search.
- Typical, 6 minutes: read properly, decide category priority and
  component, check for a duplicate or an earlier similar call, apply
  labels priority and component, leave a note, regain context.
- Heavy, 10 minutes: thin or emotional report, precedent hunt across
  old issues, disagreement about priority, correction of a past call.

With Tidy per issue: scan amortised 0.2 minutes, review of the proposal
with precedent cited 1.0 minute, override adds 1.5 minutes on the share
of issues the approver corrects. Receipt, labels merge and log entry
are automatic. Expected Tidy time = 1.2 + 1.5 x override share.
Override share scenarios: 10 percent mature memory, 30 percent early
real use, 50 percent cold start or poor fit. The synthetic run implies
about 7 percent correction, which is not used as the planning case
because the set is author written and the approver was perfect.

Sensitivity, minutes saved per issue and share of baseline:
| Baseline | Override 10% | Override 30% | Override 50% |
| --- | --- | --- | --- |
| Light 3 min | 1.65 saved, 55% | 1.35 saved, 45% | 1.05 saved, 35% |
| Typical 6 min | 4.65 saved, 78% | 4.35 saved, 72% | 4.05 saved, 68% |
| Heavy 10 min | 8.65 saved, 86% | 8.35 saved, 84% | 8.05 saved, 80% |

Monthly hours at the typical baseline with 30 percent overrides
(4.35 minutes saved per issue): 50 issues a month saves 3.6 hours,
200 saves 14.5 hours, 1000 saves 72.5 hours. At the pessimistic corner
(light baseline, 50 percent overrides, 1.05 minutes) 200 issues saves
3.5 hours. The model stays positive in every cell because review of a
cited proposal is cheaper than deciding from a blank issue, but the
size of the win depends entirely on baseline and override share, which
only a real team can supply. That is exactly what the pilot measures.

Avoided correction value, kept separate so it is not double counted:
if precedent raised exact match by only 5, 10 or 20 points on a real
backlog, that is 5, 10 or 20 fewer corrections per 100 issues. At
4 minutes of rework per correction that is 20, 40 or 80 minutes per
100 issues. The synthetic gain was 46.5 points with part by
construction, so it is shown as the ceiling of the seeded set and never
as the expected real gain.

What would falsify the model: approvers spending over 2 minutes per
proposal because precedent citations are not trusted, override share
staying above 50 percent after memory builds, or teams scanning so
rarely that proposals go stale and drift holds multiply. The decision
log already records agreement and override rates, so a pilot can read
the real override share instead of guessing it.

## 3. Pricing proposal, untested, no revenue
Status plainly, updated 22 December 2026: the Marketplace free listing
is submitted and pending review, judges install Tidy Judge, the same code
deployed as a separate unlicensed judge copy (2.8.0), meanwhile;
the Marketplace submission was at version 3.1.0 and production has
since moved to 3.9.0, so the submitted build is not current production, and there was no licence in the
manifest, no paying user and no revenue. The numbers below are a
proposal reasoned from comparables checked 20 Dec 2026, not a price
anyone has paid or agreed to pay.

Comparables from Atlassian Marketplace listings found in search:
- Triage Quant, AI prioritisation scoring: free to 10 users, then
  USD 2.91 per user per month at 11 to 100 users, analysis caps apply.
- Recall for Jira, duplicate surfacing at creation and triage: about
  USD 1.80 per user per month average on its pricing tab.
- Onviya, AI triage and reply drafts for Jira Service Management:
  from USD 99 per month flat, credit metered per processed ticket.
- Smart AI for Jira, reply drafts: free to 10 users, then USD 1 per
  user per month at 11 to 100 users, model provider paid separately.
Sources: marketplace.atlassian.com listings for Triage Quant, Recall
for Jira and Onviya, checked via search 20 Dec 2026. Listing prices
change; recheck before quoting publicly.

Reasoning: Tidy runs deterministic code on Atlassian with no model
calls, no external egress and no per ticket credit cost, so its
marginal cost per issue is near zero and it can price below AI triage
tools without a usage meter. Its value claim is narrower and stronger:
consistent calls with precedent cited and writes held for a named
approver. Pricing per site user matches how Jira apps are bought and
avoids punishing a team for triaging more issues, which is the habit
the product wants to create.

Proposed shape, to test after the hackathon only:
- Free for sites up to 10 users, full loop, no feature gate. This is
  the pilot and word of mouth tier and matches Marketplace norms.
- USD 1.50 per user per month at 11 to 100 users.
- USD 0.90 per user per month at 101 to 250 users.
- USD 0.50 per user per month at 251 to 1000 users, annual discount
  to be set at listing time.
Illustrative gross at those rates: 25 users USD 37.50 a month, 50 users
USD 75, 100 users USD 150, 250 users USD 225, 1000 users USD 500,
before any Atlassian revenue share, fees or tax, which must be verified
at listing time and are not asserted here.

Value check at the typical model case: a 50 user site paying USD 75 a
month and triaging 200 issues saves 14.5 hours a month on the model.
At a loaded cost of USD 50 an hour that time is worth about USD 725,
so the price is about a tenth of modelled value and pays back after
about 21 issues. Even at only 1 minute saved per issue the same site
saves 3.3 hours worth about USD 167, still over twice the price. If a
pilot shows under 1 minute saved or override share stuck above
50 percent, the honest move is to cut price or stay free until the
loop earns it. Enabling paid licensing also conflicts with the current
Sharing installation link path, so listing is a post hackathon step on
a separate footing, never a change to the judged install path.

## 4. External user pilot pack, ready to run, nobody contacted
Definition that keeps this honest: an external user is a person who is
not Godson, not a second account Godson controls, installing Tidy on a
Jira site they administer, running the recipe themselves. A timed run
by Godson, a friend clicking through on the developer site, or the
clean site second account run from 13 Dec does not count and must not
be described as external validation.

15 minute maintainer recipe:
1. Minutes 0 to 3, install. Open the installation link, install on a
   site you administer, confirm the four scopes. Note the clock time
   when you start and when Tidy first opens. Any scope surprise or
   error is recorded word for word.
2. Minutes 3 to 7, first call. Create the first sample issue from the
   judge recipe, scan in Tidy, read the proposal, override it to bug
   at high priority with your own reason. Time from opening the
   proposal to the write landing. Say out loud whether the weak first
   call was understandable.
3. Minutes 7 to 11, precedent. Create the second sample issue, scan,
   open the proposal. Check that it cites your first decision with
   your name and date and flags the contradiction. Time the review.
   Approve it and read the receipt comment on the issue.
4. Minutes 11 to 13, log and limits. Open the decision log, read the
   agreement and override rates back. Try to approve your own proposal
   if one exists and note the refusal. Note anything you expected to
   find and did not.
5. Minutes 13 to 15, scorecard. Fill the scorecard below while it is
   fresh. One sentence on whether you would run this on a real queue
   and what would have to change first.

Scorecard fields: name and role with permission to quote or anonymous,
site plan and rough team size, install minutes, first proposal review
minutes, second proposal review minutes, precedent citation understood
yes or no, contradiction flag understood yes or no, receipt trusted
yes or no, would pilot on a real queue yes or no or maybe, the one
change that would matter most, exact words we may quote with approval.
Report results as one timed external run with its limits, never as
traction, adoption or a user count beyond the people who actually ran it.

Outreach draft, prepared only, do not send without Godson approval:
Subject: Fifteen minutes to test a Jira triage loop I built
Body: I built Tidy for Codegeist 2026. It triages new Jira issues
against your past triage decisions, cites the precedent, and holds
every write for a named approver, so an agent never changes an issue
on its own. I am looking for one engineering lead or maintainer to run
a fifteen minute recipe on a Jira site they administer and tell me
plainly where it wastes time or earns trust. You would install from a
link, create two sample issues, override the first call, and check
that the second issue is triaged the way you decided, with your
decision cited. No sales pitch and no follow up beyond one thank you
and the results. If it is not for you, a one line no is genuinely fine.
Happy to share the measured experiment and its caveats first.

Stop rules: if install fails, record the exact error and stop, that is
the finding. If Rovo has no entry point on their plan, continue in the
inbox and record the limit. Never ask for their data, credentials or a
production project; sample issues only unless they offer a real queue.

## 5. Bonus breadth: rovo:mcp prepared, Teamwork Graph rejected
Current state: Best Agents only. Six typed actions, Rovo agent, Rovo
skill, four scopes, no licence, app.rovo metadata present, production
2.3.0 proven on a clean site 13 Dec. SpecTrail and others stack Best
Agents plus MCP plus Teamwork Graph. One entry can win only one bonus
prize per the Codegeist rules as reported in the Teamwork Graph
tutorial found 20 Dec, so breadth buys lottery tickets in more pools,
not a bigger prize, and each pool is judged on that integration.

Teamwork Graph, rejected for this deadline: it needs new per object
graph scopes, organisation admin approval at install, a paid plan with
Rovo for the graph to return anything, curated GraphQL queries against
a Preview API, and new code whose routing value for triage is unproven.
That breaks the five scope clean install story judges can verify in
three minutes and adds the exact friction the judge recipe removes.
Depth wins here without argument.

rovo:mcp, prepared but not deployed: Atlassian documentation checked
20 Dec says the module exposes existing action keys as tools, at most
one module per app, name at most 30 characters, external client
exposure disabled by default until a site or org admin enables it, and
app.rovo metadata is required from 5 Jan 2027, which Tidy already has.
It needs no new scopes and no new code if it references existing
actions. The safe subset is the four read only GET actions only:
explain, check precedent, dry run and read log. Scan and propose stay
out, so an external MCP client cannot even create a proposal, let alone
write. That turns breadth into a safety story instead of surface area.

Patch prepared in hidden_files/rovo-mcp-readonly.patch, applied only to
a throwaway copy in /tmp, real manifest untouched:
  rovo:mcp:
    - key: tidy-mcp
      name: Tidy precedent tools
      tools: explain-issue, check-precedent, dry-run-triage,
        read-triage-log
Test evidence on the patched copy, 20 Dec: YAML parses, module list
gains rovo:mcp only, all four tool keys exist in the action module,
all four verbs are GET, name is 20 characters, scopes still exactly
the four, no licence declared, app.rovo metadata present, full suite
253 pass 0 fail. Not proven: forge lint on the patched manifest (CLI
blocked in this shell, as in the QA gate), deploy, upgrade consent on
an existing install, clean site reinstall from the Sharing link, and
any live MCP client call, which also needs Rovo entitlement and admin
enablement. Deploying it changes production past the proven 2.3.0, so
the gate is strict: only deploy if Godson approves, forge lint passes
in a TTY session, and the clean site install plus judge recipe are
rerun end to end on the new version with time to spare before 22 Dec
21:00 WAT. If any step fails, ship 2.3.0 and the depth copy below.
MCP tools are a surface on the same gate, not a second bonus claim; Best Agents is the one bonus entered.
read only safety angle. Expected loss if it breaks install: the whole
entry. That asymmetry is why prepared is not the same as deployed.

## 6. Exact copy inserts
Prose inserts below carry no hyphens, underscores or asterisks. Numbers
and the word percent are written out. Paste as plain paragraphs.

Insert A, Devpost, after the measured experiment section:
What this could save, stated as a model and not a measurement. Manual triage of one issue takes about three minutes when it is light, about six minutes when it is typical and about ten minutes when the report is thin and someone hunts for how a similar issue was called last time. With Tidy the approver reviews a proposal with the precedent cited, which we model at one minute, plus a minute and a half more on the share of issues they override. At the typical baseline with thirty percent of proposals overridden, that is about four point three five minutes saved per issue, or about fourteen and a half hours a month for a team triaging two hundred issues. At the pessimistic corner, a light baseline with half of all proposals overridden, it is still about one minute saved per issue. These are assumptions with the arithmetic shown in the repository, not timings from a real team, and the decision log records the real agreement and override rates so any team can replace our assumptions with its own numbers within a month.
Pricing is a proposal and it is untested. The Marketplace free listing is submitted and pending review, with no paying user and no revenue today. Comparable Jira triage and duplicate tools charge roughly one to three dollars per user per month, and AI triage for service teams starts far higher with usage credits. Tidy runs deterministic code on Atlassian with no model calls and no usage meter, so we would price below those tools: free for sites up to ten users, then one dollar fifty per user per month up to one hundred users, falling as sites grow. A fifty user team triaging two hundred issues a month would pay seventy five dollars a month against about fourteen and a half modelled hours saved. If a pilot team measured under a minute saved per issue, the honest answer would be to cut the price or stay free until the loop earns it.

Insert B, README, after the measured experiment table:
Time and pricing, modelled and untested. We model manual triage at three minutes for a light issue, six minutes for a typical issue and ten minutes for a heavy issue, against about one minute to review a Tidy proposal with precedent cited plus a minute and a half more on overridden issues. That gives about four point three five minutes saved per typical issue at a thirty percent override rate and about one minute saved even at the pessimistic corner. This is a model with stated assumptions, not a timing from a real team. Proposed pricing after the hackathon is free up to ten users and then one dollar fifty per user per month up to one hundred users, falling as sites grow, reasoned from comparable Marketplace triage tools at roughly one to three dollars per user per month. Tidy has no Marketplace listing, no paying user and no revenue today, and the decision log records real agreement and override rates so a pilot team can test both the time model and the price against its own queue.

Insert C, Devpost bonus section, depth moat version for the build as proven today:
Tidy enters one bonus and goes deep in it. Six typed actions, a Rovo agent and a reusable skill all sit behind one rule: the agent proposes, explains and cites, and a named human who is not the requester decides. Other entries stack more surfaces, and stacking is easy to count. What is harder to copy is the loop underneath the surface, where every approval, rejection and override becomes precedent the next issue is judged against, with the gain measured against a control run where precedent is off. Breadth would add scopes, admin approval at install and new failure modes in front of the three minute judge recipe. We chose the version a judge can install cleanly, break safely and verify end to end, and we would rather win on the depth of that loop than on the number of logos in the manifest.

Insert D, Devpost bonus section, only if the MCP patch is deployed and the clean install is proven again:
Tidy also exposes four read only tools through Rovo MCP, so other agents can explain a triage call, check precedent, dry run a classification and read the decision log with its agreement and override rates. The two actions that create proposals are deliberately not exposed, so an external agent can learn how this team decides and still cannot create a proposal or write to an issue. External access stays off until a site admin enables it. That is the same rule as everywhere else in Tidy: agents propose and explain, named humans decide, and every decision becomes precedent for the next issue.

## 7. Closable versus unclosable by 22 Dec 21:00 WAT
Closable now: impact model with assumptions and sensitivity, pricing
proposal with comparables, pilot pack ready to run, MCP patch prepared
and unit tested on a copy, depth moat copy, all inserts above.
Closable only with Godson approval plus live retest: deploying the MCP
patch, sending outreach, running one real external pilot and reporting
it as exactly one timed run.
Unclosable honestly by the deadline: external adoption, revenue,
willingness to pay, real backlog accuracy, component routing gain,
duplicate flag strength and any claim that the time model is measured.
Impact therefore improves from assertion to modelled and testable, and
stays below full marks until a real team supplies real numbers.
