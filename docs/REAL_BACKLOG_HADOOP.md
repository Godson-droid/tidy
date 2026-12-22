# Tidy fifth backlog holdout, Apache Hadoop, 20 December 2026

Row label wherever quoted: Hadoop replication holdout, fifth run of
the identical protocol on the newer 2.12.0 classifier, n equals 181
held out issues, not 200, frozen gain plus 4.5 points with interval
minus 3.9 to 12.7 including zero, no measured frozen gain. This row
differs in n and effect from the 200 issue Kafka, Flink and
Cassandra held out rows. Packet errata, 22 December 2026: any
earlier packet grouping Hadoop with those 200 issue rows, or
implying an excludes zero effect, is corrected by the label above
and by docs/BENCHMARKS.md.

Status: preregistration frozen before any Hadoop data was fetched.
Results are appended below the preregistration without changing it.

## Why this exists

Four preregistered real backlog studies exist. Apache Spark, 327
holdout issues, was negative before safeguards: rubric 35.8 percent,
precedent frozen 32.4, sequential 36.7, no interval excluding zero.
Apache Kafka, 200 holdout, bug against feature only: rubric 49.0,
precedent frozen 57.5, gain 8.5 points, interval 1.5 to 15.0 excluding
zero. Apache Flink, 200 holdout, identical protocol, bug against
feature only: rubric 51.5, precedent frozen 62.5, gain 11.0 points,
interval 4.5 to 16.5 excluding zero. Apache Cassandra, 200 holdout,
identical protocol, bug against feature only: rubric 47.0, precedent
frozen 52.5, gain 5.5 points, interval minus 0.5 to 12.0 including
zero, so no measured frozen gain there. Priority stayed below always
medium on Spark, Kafka and Flink and was unscored on Cassandra.
Question and documentation remain unmeasured on real data because
Kafka, Flink and Cassandra had no such strata.

Production 2.12.0 then changed the classifier after those studies:
question form and documentation artefact signals, and a precedent
priority guard under which a moderate match fills a default rubric
priority but does not override explicit priority words. The four
studies therefore measure the earlier core, not the 2.12.0 classifier
now deployed. This study runs the identical protocol a fifth time,
on a project the code has never seen, so the deployed classifier gets
a measured precision and accuracy reading of its own. Whatever the
numbers are, they are reported as they land, including if the gain
vanishes or reverses and including per class precision. No threshold,
verb list, mapping or sampling change after seeing results. Earlier
holdouts are not rescored.

## Project choice, made before any fetch

Apache Hadoop, project key HADOOP on the public Apache Jira at
issues.apache.org, chosen a priori as a large Apache data
infrastructure backlog distinct from Spark, Kafka, Flink and
Cassandra. No Hadoop issue text, labels, schema, issue type inventory
or feasibility counts were inspected before this freeze. If a named
issue type is absent, or a stratum is smaller than target, the
shortfall is reported as obtained. No switching project, no backfill,
no replacement sampling.

Legal position as before: small rate respecting read of a public API
for measurement, aggregates and issue keys reported with attribution
to the Apache Software Foundation and the Apache Hadoop project,
raw issue text held only in /tmp and not redistributed or bundled.

## Preregistered protocol, frozen 20 December 2026

Code under test, production 2.12.0 classifier:
tidy/src/core/triage.js sha256
49e4fa03b536af3fa7eca05a7cf0834a709ecd57c6773ab7fc8a418fbe7e2c9c,
tidy/src/core/apply.js sha256
2574c99b5e023e2596b62e17f5c163ddd51ce6a0ac56089f81e40e9b76f148a4.
The Forge adapter is not exercised by the scoring script, which calls
classify directly. Test suite at freeze: 322 tests passing.

The protocol below is the Cassandra protocol unchanged, itself the
Flink, Kafka and Spark protocol unchanged, with only the project key
and name substituted, so all five studies are comparable arm for arm.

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
component as ground truth. Hadoop component names are project specific
and mostly outside Tidy's eight known components, so the rubric arm
cannot be expected to name them. The precedent arm can carry a
recorded component name verbatim. Component exact match is reported
for all holdout issues and for the subset that has at least one
recorded component, plus coverage, the share predicted as something
other than unassigned.

### Sampling, frozen

- Source query: project HADOOP, public REST search, fields summary,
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
  earlier studies; it was fixed before any Hadoop data existed in this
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
  Hadoop Jira record, because the true individual decider is not
  fetched.
- Arm C, precedent sequential: arm B, then after each holdout issue
  is scored in chronological order its true record is appended to
  memory. This assumes a perfect approver and is an upper bound on
  loop gain, not a deployment estimate.

### Metrics, frozen

Primary endpoint: paired category accuracy difference, arm B minus
arm A, with a 2,000 resample bootstrap percentile interval, seed
20261220. A gain is claimed only if that interval excludes zero.
Arm C minus arm A is reported the same way as an upper bound.

Category accuracy with Wilson 95 percent interval, macro F1, per
class precision, recall and F1 for every class present, and the full
confusion matrix. Per class precision is a headline secondary metric
for this study: when Tidy proposes a category, how often the recorded
type agrees, reported for rubric and precedent arms side by side,
including any class where precedent lowers precision. Priority
accuracy under both mappings, ordinal mean absolute distance, within
one level share. Component exact match and coverage as above. Exact
match on category plus priority, and on all three fields. Precedent
citation rate, category accuracy when cited and when not,
contradiction flag rate. Duplicate flag rate reported but not scored,
for lack of duplicate ground truth. Baselines: majority category in
the precedent pool, always medium priority, and majority priority in
the precedent pool.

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
accumulate, and arm C assumes a perfect approver. The safeguards and
the 2.12.0 signals were designed after seeing earlier failure modes,
so this holdout tests them on a new project but the design itself is
not blind to the kind of failure it guards against. A good score here
would not prove performance on a customer Jira. A bad score is still
informative, and will be reported as one. Five Apache data
infrastructure projects are not the software industry; all share
contributor triage culture, so agreement across them is weaker
evidence than the same numbers across unrelated vendors would be.

## Results, executed 20 December 2026

Preregistration sha256 at freeze:
8a75f481585ad698e04b7c15ba4b913a92ac46efb3afa2575a7a5e964fcc325a.
Fetch script holdout-hadoop-2026-12-20.py sha256
f64aca7f74406b8e1b6b0a9f2d399b921045d052ce3e3234ee211ed7dcbf6897,
scoring script holdout-hadoop-2026-12-20.mjs sha256
ead11e740ed246151d21be0217038bda3b76ae42b965ea5e8d38780b42de5cf4,
both the Cassandra scripts with only project key, project name and
file names changed, verified by diff before fetching. Aggregates and
per key predictions in holdout-hadoop-2026-12-20-results.json.
Raw issue text was held only in /tmp and deleted after scoring.
Code hash at scoring matched the freeze. Earlier holdouts were not
rescored.

### Sample actually obtained

The headline limit a fourth time: Hadoop had no Question and no
Documentation issues in either period. Both strata returned total
zero, so this study measured bug against feature only. Question and
docs classification remains unmeasured on real data, and the 2.12.0
question form signal is therefore still untested on a real backlog.

Precedent pool: 322 fetched, 321 kept, 1 excluded, created
1 January 2022 to 24 December 2023. By type: Bug 200 fetched of 264
with 199 kept, New Feature 22 of 22 against a target of 100,
Improvement 100 of 273, Question 0, Documentation 0.

Holdout: 183 fetched, 181 kept, 2 excluded, created 2 January 2024
to 2 December 2026. By type: Bug 100 of 260, New Feature 33 of 33
against a target of 50, Improvement 50 fetched of 322 with 48 kept,
Question 0, Documentation 0. No backfill was taken, per protocol.
The time split held. 150 of 181 holdout issues had a recorded
component. 9 of 181 had no description. Because New Feature fell
short, the holdout is 100 bug against 81 feature, so the majority
category baseline is worth 55.2 percent, not 50.0.

Holdout priority ground truth: Major 123, Minor 40, Critical 10,
Blocker 5, Trivial 3. No priority name was unmapped. Always
predicting medium scores 68.0 percent under the primary mapping,
which is also the pool majority priority.

### Headline numbers

| Measure | A rubric only | B precedent frozen | C precedent sequential |
| --- | --- | --- | --- |
| Category accuracy | 53.0 percent (96 of 181) | 57.5 percent (104 of 181) | 59.1 percent (107 of 181) |
| Wilson 95 percent interval | 45.8 to 60.2 | 50.2 to 64.4 | 51.8 to 66.0 |
| Paired gain against A | baseline | plus 4.5 points, bootstrap minus 3.9 to 12.7 | plus 6.1 points, bootstrap minus 2.2 to 14.4 |
| Macro F1 over four categories | 0.311 | 0.300 | 0.308 |
| Bug precision | 0.850 | 0.721 | 0.724 |
| Bug recall | 0.680 | 0.620 | 0.630 |
| Feature precision | 0.824 | 0.553 | 0.571 |
| Feature recall | 0.346 | 0.519 | 0.543 |
| New Feature only accuracy | 39.4 percent (13 of 33) | 57.6 percent (19 of 33) | 63.6 percent (21 of 33) |
| Improvement only accuracy | 31.3 percent (15 of 48) | 47.9 percent (23 of 48) | 47.9 percent (23 of 48) |
| Priority accuracy, primary mapping | 50.8 percent | 42.0 percent | 40.3 percent |
| Priority accuracy, mapping B | 49.7 percent | 40.9 percent | 39.2 percent |
| Priority ordinal mean absolute distance | 0.696 | 0.845 | 0.862 |
| Priority within one level | 81.2 percent | 78.5 percent | 78.5 percent |
| Component exact, with component | 0.7 percent (1 of 150) | 12.0 percent (18 of 150) | 14.0 percent (21 of 150) |
| Component coverage | 26.0 percent | 83.4 percent | 84.5 percent |
| Exact category plus priority | 24.3 percent | 18.8 percent | 19.3 percent |
| Exact all three fields | 0.0 percent | 1.7 percent | 2.2 percent |
| Precedent cited | 0 | 151 of 181, accuracy 61.6 when cited, 36.7 when not | 155 of 181, accuracy 63.2 when cited, 34.6 when not |
| Applied against withheld | not applicable | applied 139 at 60.4, withheld 12 at 75.0 | applied 143 at 62.2, withheld 12 at 75.0 |
| Contradiction flagged | 0 | 55.2 percent | 56.9 percent |
| Duplicate flag rate, unscored | 0.0 percent | 0.0 percent | 1.1 percent |
| Rescue against harm on cited | not applicable | rescued 29, harmed 21, both right 64, both wrong 37 | rescued 33, harmed 22, both right 65, both wrong 35 |

Read plainly: this is a mixed to negative result for the deployed
2.12.0 classifier. The frozen precedent gain is 4.5 points with a
bootstrap interval including zero, so by the preregistered rule
there is no measured frozen gain on Hadoop. The sequential arm,
which assumes a perfect approver and is an upper bound, gains 6.1
points, also including zero. Both point estimates sit below Kafka
at 8.5 and Flink at 11.0, which excluded zero, and near Cassandra
at 5.5, which did not. Two of the four post safeguard frozen gains
excluded zero and two did not.

Precision is the sharper finding. The rubric alone is precise but
timid: bug precision 0.850 and feature precision 0.824, while it
calls 59 of 181 issues other and feature recall is only 0.346.
Precedent trades that precision away for recall. Feature precision
falls to 0.553 frozen and 0.571 sequential, because 34 and 33 of
the 100 true bugs are proposed as feature, against 6 under the
rubric. Bug precision falls to 0.721 and 0.724. A named approver
reading a precedent backed feature proposal on a backlog like this
one should expect roughly four in nine of them to be recorded as
bugs. That is exactly the failure the approval gate exists to
catch, and it is not a precision instrument on its own.

Confusion, arm A, rows truth, columns bug, feature, question, docs,
other: bug 68, 6, 0, 3, 23. Feature 12, 28, 1, 4, 36.

Confusion, arm B: bug 62, 34, 0, 1, 3. Feature 24, 42, 0, 1, 14.

Confusion, arm C: bug 63, 33, 0, 1, 3. Feature 24, 44, 0, 1, 12.

Priority got worse, not better, and the 2.12.0 priority guard did
not prevent it here: 50.8 percent rubric, 42.0 frozen, 40.3
sequential, all far below always medium at 68.0, with ordinal
distance rising in both precedent arms. Exact category plus
priority also fell, 24.3 to 18.8 percent. No priority claim is
supported. The guard limits one carryover path; it does not make
recorded priorities on this backlog informative, and applied
precedents still carry theirs.

What did improve: component carryover is the strongest yet, 1 of
150 rubric exact matches where a component was recorded against
18 of 150 frozen and 21 of 150 sequential. Rescue still exceeds
harm on cited issues, 29 against 21 frozen, though the ratio is
the worst of the four post safeguard studies, roughly two harms
for every three rescues. The withheld subset again scores highest
at 75.0 percent in both arms, on only 12 issues, consistent with
the guard keeping clear rubric calls. The contradiction flag fires
on 55.2 to 56.9 percent of all holdout issues, which at that rate
is noise a named approver must wade through, not a precision
signal. The rubric arm at 53.0 percent also sits below the 55.2
percent majority baseline on this sample.

Descriptive counts across the four post safeguard studies, no
pooled interval claimed because pooling was not preregistered and
the Hadoop code differs from the earlier three: rubric 391 of 781,
precedent frozen 449 of 781, sequential 458 of 781. That is the
honest strength of the evidence today: precedent helps category
recall and component routing on some backlogs, costs precision
everywhere it was measured here, does not measurably help priority
anywhere, and its frozen category gain excluded zero on two of
four projects.

Example holdout keys for spot checking: HADOOP-19085, HADOOP-19050,
HADOOP-19060, HADOOP-19126, HADOOP-19131, each at
https://issues.apache.org/jira/browse/ followed by the key. The full
per key predictions are in holdout-hadoop-2026-12-20-results.json.
