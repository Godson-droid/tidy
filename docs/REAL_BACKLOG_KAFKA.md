# Tidy fresh holdout validation, 20 December 2026

Status: preregistration frozen before the evaluation sample was fetched.
Results are appended below the preregistration without changing it.

## Why this exists

The Apache Spark real backlog holdout of 20 December 2026
(real-backlog-2026-12-20.md beside this report) was a negative result.
Rubric category accuracy was 35.8 percent, precedent frozen was 32.4
percent and precedent sequential was 36.7 percent, with neither paired
difference excluding zero. Feature recall in the rubric arm was 5.0
percent. The failure modes named there were an unconditional precedent
override at a 0.45 containment threshold, feature and improvement
titles the rubric phrases did not read, and legacy Jira priority names
reading as null in the apply layer.

Safeguards were then implemented in the core, on principle rather than
by tuning on the Spark holdout, which has not been rescored and will
not be used as a claim:

- A cited precedent overrides the rubric category and priority only
  when the containment match is strong, at least 0.70, or the rubric
  call is weak, meaning other, a single signal, or a tie between
  categories, or when precedent and rubric already agree on category.
  Otherwise the precedent is cited, the contradiction is flagged, the
  rubric call is proposed, and the recorded component still routes.
- A title opening with a capability verb, Add, Allow, Enable,
  Implement, Introduce, Provide, Expose, Support, Extend, Enhance,
  Improve, Optimize, Optimise, Upgrade, Deprecate, Migrate, Refactor,
  Create or Clean up, after any bracketed tag, counts as a clear
  feature signal. Fix titles do not, and adding documentation reads
  as docs.
- Legacy Jira priorities map in the apply layer: Blocker to critical,
  Critical to high, Major to medium, Minor and Trivial to low, with
  write back in the scheme the live issue already uses, so a legacy
  project is never written a modern name such as Highest.

The synthetic loop was preserved exactly: the seeded experiment still
reads 46.4 percent category accuracy with precedent off and 92.9
percent with precedent on, 13 of 28 and 26 of 28, results file
unchanged, and the gate demonstration still holds 6 of 6 dangerous
proposals with zero bad writes executed. That is mechanism evidence
on constructed ground truth, not a real backlog claim.

This study asks whether the safeguarded code does any better on a
fresh real backlog it has never seen. Whatever the numbers are, they
are reported as they land. A paired interval that includes zero is
reported as no measured gain. No threshold, verb list, mapping or
sampling change after seeing results. Any change would start a new
study, not revise this one.

## Project choice, made before any fetch

Apache Kafka, project key KAFKA on the public Apache Jira at
issues.apache.org, chosen a priori as a different Apache project from
Spark with a large backlog. No Kafka issue text, per issue labels,
schema or feasibility counts were inspected before this freeze. If a
named issue type is absent from the project, or a stratum is smaller
than its target, the shortfall is reported as obtained. There is no
switching to another project, no backfill from another category, and
no replacement sampling.

Legal position, as with Spark: a small, rate respecting read of a
public API for measurement, reporting aggregates and issue keys with
links back to the source, raw issue text held only in /tmp and not
redistributed or bundled. Attribution: Apache Software Foundation,
Apache Kafka project. No explicit dataset licence for issue text is
claimed. A publishable replication should use the CC BY 4.0 Public
Jira Dataset on Zenodo, record 5882881, citing Montgomery, Lueders
and Maalej.

## Preregistered protocol, frozen 20 December 2026 11:35 UTC

Code under test: tidy/src/core/triage.js, sha256
b745c43879f15592516ff1d10c7e4af572dcd6695ff1a51a, and
tidy/src/core/apply.js, sha256
2574c99b5e023e2596b62e17f5c163ddd51ce6a0ac56089f81e40e9b76f148a4.
The Forge adapter tidy/src/index.js, sha256
22fe03229c3fed90bd18f77145cfaa1ef028427007176a93f9be382e7a578b77, is
not exercised by the scoring script, which calls classify directly,
as the Spark scoring script did.

The protocol is the Spark protocol unchanged, so the two studies are
comparable arm for arm. The only additions are descriptive counts of
the new disposition, precedent applied against cited but withheld,
and the precedent rescue and harm counts that were exploratory on
Spark, frozen here before the fetch.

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

Priority, from the Jira priority field only, both Spark mappings
reported unchanged for comparability:

- Primary semantic mapping: Blocker and Critical map to critical,
  Major maps to medium, Minor and Trivial map to low. No Jira value
  maps to high, so a high prediction can never be exactly right under
  this mapping. That penalty is reported, not hidden.
- Sensitivity mapping B: Blocker maps to critical, Critical maps to
  high, Major maps to medium, Minor and Trivial map to low. This is
  also the mapping the apply layer now implements for reading legacy
  names, which is unit tested and not exercised by classify scoring.
- Ordinal scoring: mean absolute distance on the critical, high,
  medium, low scale under the primary mapping, and the share within
  one level.
- Any priority name outside those five is reported as unmapped and
  excluded from priority scoring, with its count stated.

Component, from the Jira components field only, first listed
component as ground truth. Kafka component names are project specific
and mostly outside Tidy's eight known components, so the rubric arm
cannot be expected to name them. The precedent arm can carry a
recorded component name verbatim. Component exact match is reported
for all holdout issues and for the subset that has at least one
recorded component, plus coverage, the share predicted as something
other than unassigned.

### Sampling, frozen

- Source query: project KAFKA, public REST search, fields summary,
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
  before fetching. If a stratum has fewer issues than the target, all
  of them are taken and the shortfall is reported. If a stratum query
  fails because the named type does not exist in the project, that
  stratum is recorded as total zero and fetched zero, and the other
  strata continue. No backfill from another category.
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
  Kafka Jira record, because the true individual decider is not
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

Frozen additions for the safeguards: precedent applied rate and cited
but withheld rate in arms B and C, category accuracy in each of those
subsets, and rescue and harm counts against the rubric arm on cited
issues, where rescue means the rubric category was wrong and the arm
category is right, harm means the rubric category was right and the
arm category is wrong, with both right and both wrong also counted.
Feature recall in arm A is read against the Spark figure of 5.0
percent as a descriptive comparison across projects, not as a paired
test, because the projects and samples differ.

### Known limits, stated before results

One project, one taxonomy, English mostly, contributor assigned type
and priority fields that are themselves noisy and sometimes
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
will be reported as one.

## Results, executed 20 December 2026

Preregistration file sha256 at freeze:
b025c8ff6d49ef113d7e8ba3f09f8ef1b8da85e9835b6cc0ecdfb61275c5515d.
Fetch script fresh-holdout-2026-12-20.py, sha256
aab8f7be44f25a188933ba710a635b109eac64d640672b14aaab8c2a2c0e22fc,
scoring script fresh-holdout-2026-12-20.mjs, sha256
81c3b77d3c005f3a5f5dac2291f0cf37a1c9ba5274e0896896c846e5f04fb79c,
aggregate and per key predictions in
fresh-holdout-2026-12-20-results.json, all beside this report. Raw
issue text was held only in /tmp and is not in the results file. The
Spark holdout was not rescored.

### Sample actually obtained

The headline limit first: Kafka had no Question and no Documentation
issues at all in either period. Both strata returned total zero in
the pool period and the holdout period, so this study measured bug
against feature only. It says nothing about question or docs
classification, and its numbers are not comparable to the four
category Spark numbers as a like for like improvement.

Precedent pool: 365 fetched, 365 kept, 0 excluded, created 17 January
2022 to 21 December 2023. By type: Bug 200, New Feature 65,
Improvement 100, Question 0, Documentation 0. New Feature fell short
of the 100 target because the whole 2022 to 2023 stratum held 65.

Holdout: 200 fetched, 200 kept, 0 excluded, created 18 April 2024 to
20 November 2026. By type: Bug 100, New Feature 50, Improvement 50,
Question 0, Documentation 0. No backfill was taken, per protocol. The
time split held: every pool issue predates every holdout issue. 114
of 200 holdout issues had at least one recorded component. Only 3 of
200 had no description, a very different regime from Spark, where 94
of 327 had none.

Holdout priority ground truth: Major 133, Minor 44, Blocker 14,
Critical 6, Trivial 3. No priority name was unmapped. Always
predicting medium scores 66.5 percent under the primary mapping,
which is also the pool majority priority.

### Headline numbers

| Measure | A rubric only | B precedent frozen | C precedent sequential |
| --- | --- | --- | --- |
| Category accuracy | 49.0 percent, 98 of 200, Wilson 95 percent 42.2 to 55.9 | 57.5 percent, 115 of 200, 50.6 to 64.1 | 55.5 percent, 111 of 200, 48.6 to 62.2 |
| Category macro F1, four class script figure | 0.303 | 0.308 | 0.289 |
| Category macro F1, bug and feature only | 0.605 | 0.615 | 0.578 |
| Priority accuracy, primary mapping | 57.0 percent | 51.0 percent | 53.0 percent |
| Priority accuracy, mapping B | 56.5 percent | 50.0 percent | 53.0 percent |
| Priority ordinal mean absolute distance | 0.605 | 0.695 | 0.670 |
| Priority within one level | 83.0 percent | 82.5 percent | 83.0 percent |
| Component exact match, all holdout | 0.0 percent | 4.5 percent, 9 of 200 | 5.0 percent, 10 of 200 |
| Component exact match, with component | 0.0 percent, 0 of 114 | 7.9 percent, 9 of 114 | 8.8 percent, 10 of 114 |
| Component coverage, not unassigned | 23.5 percent | 55.5 percent | 52.5 percent |
| Exact category plus priority | 30.0 percent | 34.0 percent | 35.0 percent |
| Exact all three fields | 0.0 percent | 0.5 percent | 1.5 percent |
| Precedent cited | 0 percent | 65.5 percent | 77.5 percent |
| Precedent applied | 0 percent | 50.5 percent | 63.5 percent |
| Cited but withheld | 0 percent | 15.0 percent | 14.0 percent |
| Contradiction flagged | 0 percent | 54.0 percent | 61.5 percent |
| Duplicate flagged, unscored | 0 percent | 0.0 percent | 1.0 percent |

The four class macro F1 is the frozen script figure dividing by four
classes, two of which have no holdout issues and score zero. The bug
and feature only line is the same per class figures averaged over
the classes actually present. Neither should be quoted without the
other and without the missing strata.

Baselines: majority category from the pool, bug, scores 50.0 percent
category accuracy on this balanced two category sample. The rubric
arm, at 49.0 percent, sits below that trivial baseline. Always medium
priority scores 66.5 percent under the primary mapping. Every arm's
priority accuracy is below that baseline, and precedent made priority
worse, not better.

Paired category difference against arm A: B minus A is plus 8.5
points, bootstrap 95 percent interval plus 1.5 to plus 15.0, which
excludes zero. C minus A is plus 6.5 points, interval minus 0.5 to
plus 13.5, which includes zero. So on this bug against feature
sample there is a measured category gain from the frozen precedent
pool, and no measured gain from the sequential arm, whose point
estimate is also below the frozen arm. That is the opposite pattern
from Spark, on a different project with only two of the four
categories present, fuller descriptions, and a smaller pool. It does
not isolate which safeguard, if any, caused the difference, because
no unconditional override ablation arm was frozen and none was run.

### Per class category performance

Arm A precision, recall, F1: bug 0.762, 0.610, 0.678; feature 0.949,
0.370, 0.532. The rubric called 77 of 200 issues other and 39
feature. Feature recall of 37.0 percent is far above the Spark
rubric figure of 5.0 percent, and feature precision is high, only 2
bug issues called feature. That comparison is descriptive across
projects, not a paired test: Kafka titles, description completeness
and category mix all differ, and no ablation separates the title
imperative signal from those differences. New Feature alone scored
42.0 percent category accuracy in arm A and Improvement alone 32.0
percent, so improvement titles remain the harder half of the feature
mapping.

Arm B precision, recall, F1: bug 0.667, 0.520, 0.584; feature 0.663,
0.630, 0.646. Arm C: bug 0.620, 0.440, 0.515; feature 0.615, 0.670,
0.641. The precedent gain is a trade: feature recall rises sharply
while bug recall falls, in both precedent arms.

Confusion, arm A, rows truth, columns bug, feature, question, docs,
other: bug 61, 2, 0, 1, 36. Feature 19, 37, 0, 3, 41.

Confusion, arm B: bug 52, 32, 0, 1, 15. Feature 26, 63, 0, 0, 11.

Confusion, arm C: bug 44, 42, 0, 1, 13. Feature 27, 67, 0, 0, 6.

### What precedent did

Frozen rescue and harm counts against the rubric arm, cited issues
only. Arm B, of 131 cited: both right 44, rescued 36, harmed 19, both
wrong 32. Arm C, of 155 cited: both right 53, rescued 39, harmed 26,
both wrong 37. Rescue exceeds harm in both arms here, where on Spark
harm exceeded rescue in the frozen arm. Category accuracy when cited
was 61.1 percent in B and 59.4 percent in C, against 50.7 and 42.2
percent when not cited.

Disposition: arm B applied the precedent on 101 issues, category
accuracy 56.4 percent, and cited but withheld on 30, accuracy 76.7
percent, 23 of 30. Arm C applied on 127, accuracy 55.9 percent, and
withheld on 28, accuracy 75.0 percent, 21 of 28. The withheld subset
is where the rubric call was clear and the match moderate, and
keeping the rubric call was usually right on this sample. That is
consistent with the guard doing its job, but it is not proof: the
withheld subset is selected for clear rubric calls, which would be
expected to score higher anyway, and the counterfactual
unconditional arm was not run.

Component carryover remains a small real win: 0 of 114 rubric exact
matches where a component was recorded, 9 of 114 frozen and 10 of
114 sequential. Exact all three fields is still near zero, 0.5 and
1.5 percent, because priority and component both have to land.

Priority detail: arm A predicted medium 164 times, critical 16, high
16, low 4. Of the 20 Blocker or Critical issues it called 2 critical,
2 high and 16 medium. The precedent arms called 2 and 1 of those 20
critical. Nothing here supports a critical priority detection claim,
and precedent priority carryover lowered priority accuracy in both
arms. The contradiction flag still fires on 54.0 to 61.5 percent of
all holdout issues, which at that rate is noise a named approver must
wade through, not a precision instrument.

### Interpretation and what may be claimed

Supported, narrowly: on one fresh Apache project, bug against feature
only, with the safeguarded code frozen before the fetch, a frozen
precedent pool improved category accuracy over the rubric by 8.5
points with an interval excluding zero, feature recall in the rubric
arm was 37.0 percent at 94.9 percent precision, rescue exceeded harm,
and the withheld subset kept mostly correct rubric calls. The
synthetic loop and gate behaviour were preserved exactly.

Not supported: any four category real backlog accuracy, any question
or docs claim, any sequential loop gain, priority skill above always
medium, critical detection, component routing beyond a small
carryover, or a claim that the safeguards caused the gain rather than
the project, the fuller descriptions, or the two category sample.
The rubric alone still sits below the majority baseline here, exact
three field match is near zero, and contradiction flagging remains
too frequent to be a precision signal. The Spark negative stands
unrevised beside this result. Together they say precedent can help
category on some backlogs and hurt on others, which is why the
approval gate, the citation and the contradiction flag, not an
accuracy headline, remain the honest centre of the product.

Fixes this suggests, each needing its own fresh preregistered holdout
before any new number is claimed: learn the project component
vocabulary from decided issues, since exact component match is the
binding constraint on three field accuracy; stop carrying precedent
priority unconditionally within the applied subset, or carry it only
on strong matches, since priority accuracy fell in both precedent
arms; and run the next holdout on a project that actually has
question and documentation strata, chosen and frozen the same way,
because two of four categories are still unmeasured under the
safeguarded code.

### Limits of this executed study

One project, Apache Kafka, bug and feature strata only, balanced
sampling that does not reflect prevalence, contributor recorded type
and priority fields that are noisy and often defaulted to Major, an
Improvement to feature mapping that is a judgement call, a priority
mapping with no exact equivalent, component names outside Tidy's
vocabulary, a sampled pool of 365 rather than a full decided backlog,
and a sequential arm that assumes a perfect approver. The safeguards
were designed after the Spark failure modes were seen. The executed
source has no explicit dataset licence, so aggregates and keys only
are reported.

Example holdout keys for spot checking: KAFKA-16582, KAFKA-16585,
KAFKA-16588, KAFKA-16590, KAFKA-16592, each at
https://issues.apache.org/jira/browse/ followed by the key. The full
per key predictions are in fresh-holdout-2026-12-20-results.json.
