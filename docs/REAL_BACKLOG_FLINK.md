# Tidy replication holdout validation, 20 December 2026

Status: preregistration frozen before the evaluation sample was fetched.
Results are appended below the preregistration without changing it.

## Why this exists

Two preregistered real backlog studies already exist. Apache Spark,
327 holdout issues, was negative: rubric category accuracy 35.8
percent, precedent frozen 32.4 percent, precedent sequential 36.7
percent, neither paired difference excluding zero. Safeguards were
then implemented on principle, not tuned on the Spark holdout, which
has not been rescored. A fresh Apache Kafka holdout, preregistered
before fetching, 200 holdout issues, bug against feature only because
Kafka had no Question or Documentation strata, read rubric 49.0
percent, precedent frozen 57.5 percent, a gain of 8.5 points with
bootstrap interval 1.5 to 15.0 excluding zero, sequential 55.5
percent with an interval including zero. Priority accuracy stayed
below always predicting medium in every arm on both backlogs.

One fresh project is one draw. This study replicates the identical
protocol on a third Apache project the code has never seen, with the
code frozen exactly as deployed in production 2.5.0, to test whether
the Kafka precedent gain repeats or was project luck. Whatever the
numbers are, they are reported as they land, in this report and in
the repository documentation, including if the gain vanishes or
reverses. A paired interval that includes zero is reported as no
measured gain. No threshold, verb list, mapping or sampling change
after seeing results. Any change would start a new study, not revise
this one. The Spark and Kafka holdouts are not rescored.

## Project choice, made before any fetch

Apache Flink, project key FLINK on the public Apache Jira at
issues.apache.org, chosen a priori as a third large Apache data
infrastructure backlog, distinct from Spark and Kafka. No Flink issue
text, per issue labels, schema, issue type inventory or feasibility
counts were inspected before this freeze. If a named issue type is
absent from the project, or a stratum is smaller than its target, the
shortfall is reported as obtained. There is no switching to another
project, no backfill from another category, and no replacement
sampling.

Legal position, as with Spark and Kafka: a small, rate respecting
read of a public API for measurement, reporting aggregates and issue
keys with links back to the source, raw issue text held only in /tmp
and not redistributed or bundled. Attribution: Apache Software
Foundation, Apache Flink project. No explicit dataset licence for
issue text is claimed. A publishable replication should use the CC
BY 4.0 Public Jira Dataset on Zenodo, record 5882881, citing
Montgomery, Lueders and Maalej.

## Preregistered protocol, frozen 20 December 2026 12:06 UTC

Code under test, identical to the Kafka study and to production
2.5.0: tidy/src/core/triage.js, sha256
b745c43879f15592516ff1c00e1e181cc095f1d10c7e4af572dcd6695ff1a51a,
and tidy/src/core/apply.js, sha256
2574c99b5e023e2596b62e17f5c163ddd51ce6a0ac56089f81e40e9b76f148a4.
The Forge adapter tidy/src/index.js, sha256
22fe03229c3fed90bd18f77145cfaa1ef028427007176a93f9be382e7a578b77,
is not exercised by the scoring script, which calls classify
directly, as the earlier scoring scripts did. Test suite at freeze:
293 tests passing, lint passing.

The protocol is the Kafka protocol unchanged, which was the Spark
protocol unchanged, so all three studies are comparable arm for arm.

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
component as ground truth. Flink component names are project specific
and mostly outside Tidy's eight known components, so the rubric arm
cannot be expected to name them. The precedent arm can carry a
recorded component name verbatim. Component exact match is reported
for all holdout issues and for the subset that has at least one
recorded component, plus coverage, the share predicted as something
other than unassigned.

### Sampling, frozen

- Source query: project FLINK, public REST search, fields summary,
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
  earlier studies; it was fixed before any Flink data existed in this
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
  Flink Jira record, because the true individual decider is not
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

Preregistration file sha256 at freeze:
35416063e2e69f843f303d98281be05c2434b5c616ffe7e1d3de0ec10b19d8df.
Fetch script replication-flink-2026-12-20.py, sha256
58f330fe3f83e7e4f2b8b45e75b8bea4cb8bac76ac0f0643b6fa4f0649e61519,
scoring script replication-flink-2026-12-20.mjs, sha256
df31ee9881e418ec910c2dd436583d87519cc2e30d8b191d3aecc13512704c3b,
aggregate and per key predictions in
replication-flink-2026-12-20-results.json, all beside this report.
Both scripts are the Kafka scripts with only the project key, the
project name in the decidedBy label and the input and output file
names changed. Raw issue text was held only in /tmp and is not in
the results file. The Spark and Kafka holdouts were not rescored.
Code hashes at scoring matched the freeze hashes above, and the
test suite still read 293 passing after the run, because no code
changed for this study.

### Sample actually obtained

The headline limit first, same as Kafka: Flink had no Question and
no Documentation issues at all in either period. Both strata
returned total zero in the pool period and the holdout period, so
this study measured bug against feature only. It says nothing about
question or docs classification. Two of the three studies now share
that limit, which is itself a finding about Apache Jira taxonomies,
not a licence to claim four category performance.

Precedent pool: 400 fetched, 400 kept, 0 excluded, created
20 January 2022 to 19 December 2023. By type: Bug 200 of a 2,909
stratum, New Feature 100 of 600, Improvement 100 of 2,086,
Question 0, Documentation 0. Every stratum met its target.

Holdout: 200 fetched, 200 kept, 0 excluded, created 20 March 2024
to 11 December 2026. By type: Bug 100 of 3,111, New Feature 50 of
417, Improvement 50 of 2,043, Question 0, Documentation 0. No
backfill was taken, per protocol. The time split held: every pool
issue predates every holdout issue. 180 of 200 holdout issues had
at least one recorded component. Only 8 of 200 had no description.

Holdout priority ground truth: Major 149, Minor 23, Critical 18,
Blocker 7, and 3 recorded as Not a Priority, which is outside the
frozen five name mapping, reported as unmapped and excluded from
priority scoring, leaving 197 scored. Always predicting medium
scores 74.5 percent under the primary mapping, which is also the
pool majority priority. Majority category in the pool is bug, worth
50.0 percent on this balanced holdout.

### Headline numbers

| Measure | A rubric only | B precedent frozen | C precedent sequential |
| --- | --- | --- | --- |
| Category accuracy | 51.5 percent (103 of 200) | 62.5 percent (125 of 200) | 64.0 percent (128 of 200) |
| Wilson 95 percent interval | 44.6 to 58.3 | 55.6 to 68.9 | 57.1 to 70.3 |
| Paired gain against A | baseline | plus 11.0 points, bootstrap 4.5 to 16.5 | plus 12.5 points, bootstrap 5.5 to 19.0 |
| Macro F1 over four categories | 0.325 | 0.342 | 0.346 |
| Bug recall | 61.0 percent | 60.0 percent | 55.0 percent |
| Feature recall | 42.0 percent | 65.0 percent | 73.0 percent |
| New Feature only accuracy | 50.0 percent (25 of 50) | 80.0 percent (40 of 50) | 84.0 percent (42 of 50) |
| Improvement only accuracy | 34.0 percent (17 of 50) | 50.0 percent (25 of 50) | 62.0 percent (31 of 50) |
| Priority accuracy, primary mapping | 65.5 percent (129 of 197) | 71.6 percent (141 of 197) | 71.1 percent (140 of 197) |
| Priority accuracy, mapping B | 66.5 percent | 70.6 percent | 70.1 percent |
| Priority ordinal mean distance | 0.487 | 0.401 | 0.406 |
| Priority within one level | 86.8 percent | 89.3 percent | 89.3 percent |
| Component exact, all holdout | 0.0 percent | 3.5 percent (7 of 200) | 16.5 percent (33 of 200) |
| Component exact, with component | 0.0 percent (0 of 180) | 3.9 percent (7 of 180) | 18.3 percent (33 of 180) |
| Component coverage | 31.5 percent | 74.0 percent | 78.5 percent |
| Exact category plus priority | 34.5 percent | 45.0 percent | 46.0 percent |
| Exact all three fields | 0.0 percent | 1.0 percent | 11.0 percent |
| Precedent cited | 0 | 70.5 percent (141 of 200) | 76.5 percent (153 of 200) |
| Category accuracy when cited | not applicable | 72.3 percent | 73.2 percent |
| Category accuracy when not cited | 51.5 percent | 39.0 percent | 34.0 percent |
| Precedent applied | not applicable | 57.0 percent (114), accuracy 69.3 percent | 64.0 percent (128), accuracy 71.9 percent |
| Cited but withheld | not applicable | 13.5 percent (27), accuracy 85.2 percent | 12.5 percent (25), accuracy 80.0 percent |
| Contradiction flagged | 0 | 52.0 percent | 53.5 percent |
| Duplicate flag rate, unscored | 0.0 percent | 0.5 percent | 6.5 percent |

Rescue and harm on cited issues, arm B: 141 cited, 67 both right,
35 rescued, 13 harmed, 26 both wrong. Arm C: 153 cited, 72 both
right, 40 rescued, 15 harmed, 26 both wrong. Precedent still harms
roughly one cited issue for every three it rescues. That ratio is
the honest price of the gain, and it is why every proposal waits
for a named approver.

Confusion, arm B, rows true and columns predicted in the order bug,
feature, question, docs, other. True bug, 100: 60, 20, 2, 3, 15.
True feature, 100: 20, 65, 0, 2, 13. Arm A for comparison. True
bug: 61, 0, 2, 3, 34. True feature: 11, 42, 0, 11, 36. The rubric
alone leaves 70 of 200 as other; precedent cuts that to 28. Most of
the gain is precedent naming a category where the rubric abstained,
plus feature recall rising from 42.0 to 65.0 percent, paid for with
20 true bugs called feature that the rubric never made. Bug recall
is flat to slightly down in every precedent arm, here and the
pattern to watch in any deployment: precedent makes the system
braver about feature, and some of that bravery is wrong.

### Reading, plainly

The Kafka gain replicated. Two fresh Apache backlogs, same frozen
code, same protocol, preregistered before each fetch: Kafka plus
8.5 points frozen, interval 1.5 to 15.0; Flink plus 11.0 points
frozen, interval 4.5 to 16.5. Sequential precedent, which includes
zero on Kafka at plus 6.5 points, excludes zero here at plus 12.5,
interval 5.5 to 19.0, under its perfect approver assumption.
Descriptively pooled across the two fresh holdouts, 400 issues:
rubric 201 of 400, 50.3 percent; precedent frozen 240 of 400,
60.0 percent. That pooled line is arithmetic on two preregistered
studies, not a third preregistered test, and carries no interval.

What did not replicate as a strength: priority. Every arm on Flink
stayed below always predicting medium, 71.6 percent best against
74.5, the third backlog in a row where that held. Component
carryover stayed modest frozen at 3.9 percent of issues with a
component, rising to 18.3 percent sequential as same project
component names accumulate. Category accuracy when no precedent is
cited fell to 39.0 percent, so the loop earns its keep only where
memory matches; a cold backlog gets the rubric, which abstains
often. Question and docs remain unmeasured on real data. The Spark
negative stands as the pre safeguard record and is not erased by
two later positives on different projects; the safeguards were
designed from its failure modes, so these replications test the
fix, not a blind design.

Claim that survives all three studies: on bug against feature
triage in large Apache Jira backlogs, cited precedent with the
strong match or weak rubric guard measurably beats the rubric
alone, twice, with intervals excluding zero, while priority
prediction does not beat the trivial baseline and every write
still needs a human. That is the claim Tidy makes, no wider.
