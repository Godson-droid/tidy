# Tidy fourth backlog replication, Apache Cassandra, 20 December 2026

Status: preregistration frozen before any Cassandra data was fetched.
Results are appended below the preregistration without changing it.

## Why this exists

Three preregistered real backlog studies exist. Apache Spark, 327
holdout issues, was negative before safeguards: rubric 35.8 percent,
precedent frozen 32.4, sequential 36.7, no interval excluding zero.
Apache Kafka, 200 holdout, bug against feature only: rubric 49.0,
precedent frozen 57.5, gain 8.5 points, interval 1.5 to 15.0 excluding
zero. Apache Flink, 200 holdout, identical protocol, bug against
feature only: rubric 51.5, precedent frozen 62.5, gain 11.0 points,
interval 4.5 to 16.5 excluding zero. Priority stayed below always
medium on all three. Question and documentation remain unmeasured on
real data because Kafka and Flink had no such strata.

This study runs the identical protocol a fourth time on a project the
code has never seen, to test whether the post safeguard gain repeats
a third time and whether question or documentation strata exist here.
Whatever the numbers are, they are reported as they land, including
if the gain vanishes or reverses. No threshold, verb list, mapping or
sampling change after seeing results. Earlier holdouts are not
rescored.

## Project choice, made before any fetch

Apache Cassandra, project key CASSANDRA on the public Apache Jira at
issues.apache.org, chosen a priori as a fourth large Apache data
infrastructure backlog distinct from Spark, Kafka and Flink. No
Cassandra issue text, labels, schema, issue type inventory or
feasibility counts were inspected before this freeze. If a named
issue type is absent, or a stratum is smaller than target, the
shortfall is reported as obtained. No switching project, no backfill,
no replacement sampling.

Legal position as before: small rate respecting read of a public API
for measurement, aggregates and issue keys reported with attribution
to the Apache Software Foundation and the Apache Cassandra project,
raw issue text held only in /tmp and not redistributed or bundled.

## Preregistered protocol, frozen 20 December 2026

Code under test, identical to the Kafka and Flink studies and to
production 2.5.0: tidy/src/core/triage.js sha256
b745c43879f15592516ff1c00e1e181cc095f1d10c7e4af572dcd6695ff1a51a,
tidy/src/core/apply.js sha256
2574c99b5e023e2596b62e17f5c163ddd51ce6a0ac56089f81e40e9b76f148a4.
The Forge adapter is not exercised by the scoring script, which calls
classify directly. Test suite at freeze: 293 tests passing.

The protocol below is the Flink protocol unchanged, itself the Kafka
and Spark protocol unchanged, with only the project key and name
substituted, so all four studies are comparable arm for arm.

### Label mapping, frozen

Category, from the Jira issue type field only:

- Bug maps to bug
- New Feature and Improvement map to feature
- Question maps to question
- Documentation maps to docs
- Every other type is out of scope for the primary sample. Tidy's
  other category is therefore not scored, and real backlog coverage
  is overstated by this sample. A sensitivity result for New Feature
  alone, without Improvement, is reported.

Priority, from the Jira priority field only, both earlier mappings
reported unchanged for comparability:

- Primary semantic mapping: Blocker and Critical map to critical,
  Major maps to medium, Minor and Trivial map to low. No Jira value
  maps to high, so a high prediction can never be exactly right under
  this mapping. That penalty is reported, not hidden.
- Sensitivity mapping B: Blocker maps to critical, Critical maps to
  high, Major maps to medium, Minor and Trivial map to low.
- Ordinal scoring: mean absolute distance on the critical, high,
  medium, low scale under the primary mapping, and the share within
  one level.
- Any priority name outside those five is reported as unmapped and
  excluded from priority scoring, with its count stated.

Component, from the Jira components field only, first listed
component as ground truth. Cassandra component names are project specific
and mostly outside Tidy's eight known components, so the rubric arm
cannot be expected to name them. The precedent arm can carry a
recorded component name verbatim. Component exact match is reported
for all holdout issues and for the subset that has at least one
recorded component, plus coverage, the share predicted as something
other than unassigned.

### Sampling, frozen

- Source query: project CASSANDRA, public REST search, fields summary,
  description, issuetype, priority, components, created only.
- Precedent pool period: created from 1 January 2022 to 31 December
  2023 inclusive. Holdout period: created on or after 1 January 2024.
  The time split is the leakage guard: precedent memory contains only
  issues created before every holdout issue.
- Stratified by Jira type. Holdout target 100 per mapped category,
  with feature split 50 New Feature and 50 Improvement, total 400.
  Precedent pool target 200 per mapped category, feature split 100
  and 100, total 800. Balanced strata are deliberate: macro
  performance is readable, and the sample does not reflect real
  category prevalence. Prevalence weighted accuracy is not claimed.
- Within each type and period stratum, issues are ordered by created
  date and sampled as seeded systematic pages: page size 10, page
  start offsets chosen without replacement by a deterministic
  generator seeded 20261220 plus the stratum index, strata taken in
  the order pool Bug, New Feature, Improvement, Question,
  Documentation, then holdout in the same type order, offsets sorted
  before fetching. The seed formula is deliberately the same as the
  earlier studies; it was fixed before any Cassandra data existed in this
  workspace and is not a search over seeds. If a stratum has fewer
  issues than the target, all of them are taken and the shortfall is
  reported. If a stratum query fails because the named type does not
  exist in the project, that stratum is recorded as total zero and
  fetched zero, and the other strata continue. No backfill from
  another category.
- Exclusions, applied before scoring and reported with counts: empty
  summary, or summary plus description under 20 characters, or a
  duplicate issue key. Missing description alone is not an exclusion.
  No replacement sampling after exclusion.
- Classifier input is key, summary and description only, description
  capped at 20,000 characters for compute. Issue type, priority,
  components, labels and status are stripped from the input and used
  only as ground truth or precedent record fields.

### Arms, frozen

- Arm A, rubric only: classify with precedent disabled.
- Arm B, precedent frozen: classify with the precedent pool as
  memory. Pool records carry the mapped category, primary mapped
  priority, first recorded component or unassigned, summary and
  description, created date, and decidedBy recorded as the Apache
  Cassandra Jira record, because the true individual decider is not
  fetched.
- Arm C, precedent sequential: arm B, then after each holdout issue
  is scored in chronological order its true record is appended to
  memory. This assumes a perfect approver and is an upper bound on
  loop gain, not a deployment estimate.

### Metrics, frozen

Category accuracy with Wilson 95 percent interval, macro F1, per
class precision, recall and F1, and the full confusion matrix.
Priority accuracy under both mappings, ordinal mean absolute
distance, within one level share. Component exact match and coverage
as above. Exact match on category plus priority, and on all three
fields. Precedent citation rate, category accuracy when cited and
when not, contradiction flag rate. Duplicate flag rate reported but
not scored, for lack of duplicate ground truth. Baselines: majority
category in the precedent pool, always medium priority, and majority
priority in the precedent pool. Paired differences B minus A and C
minus A for category accuracy with a 2,000 resample bootstrap
percentile interval, seed 20261220.

Frozen additions from the Kafka study, unchanged: precedent applied
rate and cited but withheld rate in arms B and C, category accuracy
in each of those subsets, and rescue and harm counts against the
rubric arm on cited issues, where rescue means the rubric category
was wrong and the arm category is right, harm means the rubric
category was right and the arm category is wrong, with both right
and both wrong also counted.

### Known limits, stated before results

One more project, one taxonomy, English mostly, contributor assigned
type and priority fields that are themselves noisy and sometimes
defaulted. Balanced sampling overstates rare category prevalence.
Improvement to feature is a judgement call. Priority mapping has no
exact equivalent, which is why both mappings and ordinal scores are
shown. Component names do not match Tidy's vocabulary. The precedent
pool is sampled, not the full decided backlog a deployed Tidy would
accumulate, and arm C assumes a perfect approver. The safeguards were
designed after seeing the Spark failure modes, so this holdout tests
them on a new project but the design itself is not blind to the kind
of failure it guards against. A good score here would not prove
performance on a customer Jira. A bad score is still informative, and
will be reported as one. Three Apache data infrastructure projects
are not the software industry; all three share contributor triage
culture, so agreement across them is weaker evidence than the same
numbers across unrelated vendors would be.


## Results, executed 20 December 2026

Preregistration sha256 at freeze:
9866cf82fa8360504a44c939597fc61c8725b61af39e42c53898af31de0ebdcd.
Fetch script replication-cassandra-2026-12-20.py sha256
41f3f41079e181966440a3a6fcbe34b75935c4cdc4df0070668c545a1f3a197c,
scoring script replication-cassandra-2026-12-20.mjs sha256
170b6e8383131aaf0017acefa45f8a5738355bef59e5c4658f33ab6f857a0eec,
both the Flink scripts with only project key, project name and file
names changed, verified by diff before fetching. Aggregates and per
key predictions in replication-cassandra-2026-12-20-results.json.
Raw issue text was held only in /tmp and deleted after scoring.
Code hashes at scoring matched the freeze. Earlier holdouts were not
rescored.

### Sample actually obtained

The headline limit again: Cassandra had no Question and no
Documentation issues in either period. Both strata returned total
zero, so this study measured bug against feature only, the third
study in a row with that limit. Question and docs classification
remains unmeasured on real data.

Precedent pool: 400 fetched, 399 kept, 1 excluded, created
4 January 2022 to 1 December 2023. By type: Bug 200 of 1,003,
New Feature 100 fetched of 109 with 99 kept, Improvement 100 of 462,
Question 0, Documentation 0.

Holdout: 200 fetched, 200 kept, 0 excluded, created 4 January 2024
to 7 September 2026. By type: Bug 100 of 1,415, New Feature 50 of
145, Improvement 50 of 818, Question 0, Documentation 0. The time
split held. 171 of 200 holdout issues had a recorded component.
7 of 200 had no description.

Priority could not be scored at all. Cassandra records priority as
Normal 188, Low 4, High 7 and Urgent 1 in the holdout, none of which
is in the frozen five name mapping, so all 200 are reported unmapped
and excluded from priority scoring per protocol. The near constant
Normal field, 94 percent of the holdout, is itself a finding: on
this backlog the recorded priority carries almost no information,
and no priority claim is made from this study. Majority category in
the pool is bug, worth 50.0 percent on this balanced holdout.

### Headline numbers

| Measure | A rubric only | B precedent frozen | C precedent sequential |
| --- | --- | --- | --- |
| Category accuracy | 47.0 percent (94 of 200) | 52.5 percent (105 of 200) | 56.0 percent (112 of 200) |
| Wilson 95 percent interval | 40.2 to 53.9 | 45.6 to 59.3 | 49.1 to 62.7 |
| Paired gain against A | baseline | plus 5.5 points, bootstrap minus 0.5 to 12.0 | plus 9.0 points, bootstrap 3.0 to 15.0 |
| Macro F1 over four categories | 0.302 | 0.312 | 0.325 |
| Bug recall | 61.0 percent | 55.0 percent | 57.0 percent |
| Feature recall | 33.0 percent | 50.0 percent | 55.0 percent |
| New Feature only accuracy | 44.0 percent (22 of 50) | 60.0 percent (30 of 50) | 66.0 percent (33 of 50) |
| Improvement only accuracy | 22.0 percent (11 of 50) | 40.0 percent (20 of 50) | 44.0 percent (22 of 50) |
| Component exact, with component | 0.0 percent (0 of 171) | 4.1 percent (7 of 171) | 9.9 percent (17 of 171) |
| Component coverage | 8.5 percent | 42.0 percent | 49.0 percent |
| Precedent cited | 0 | 85 of 200, accuracy 68.2 when cited, 40.9 when not | 100 of 200, accuracy 71.0 when cited, 41.0 when not |
| Applied against withheld | not applicable | applied 72 at 65.3, withheld 13 at 84.6 | applied 86 at 68.6, withheld 14 at 85.7 |
| Contradiction flagged | 0 | 30.5 percent | 35.5 percent |
| Duplicate flag rate, unscored | 0.0 percent | 0.5 percent | 1.5 percent |
| Rescue against harm on cited | not applicable | rescued 23, harmed 12, both right 35, both wrong 15 | rescued 30, harmed 12, both right 41, both wrong 17 |

Read plainly: the frozen precedent gain on Cassandra, 5.5 points,
has a bootstrap interval including zero, so by the preregistered
rule this is no measured frozen gain. It is smaller than Kafka at
8.5 and Flink at 11.0, both excluding zero. The sequential arm,
which assumes a perfect approver and is an upper bound, gains 9.0
points with interval 3.0 to 15.0 excluding zero. Precedent still
harms 12 cited issues against 23 rescued in the frozen arm, roughly
one harm for every two rescues here. The withheld subset again
scores highest, 84.6 percent, which supports the guard: moderate
matches against clear rubric calls are better cited than applied.

Descriptive pool across the three post safeguard studies, counts
only, no pooled interval claimed because pooling was not
preregistered: rubric 295 of 600, 49.2 percent; precedent frozen
345 of 600, 57.5 percent; sequential 351 of 600, 58.5 percent. Two
of three frozen gains excluded zero, one did not. That is the
honest strength of the evidence today.
