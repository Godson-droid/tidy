# Tidy real backlog validation, 20 December 2026

Status: preregistration frozen before the evaluation sample was fetched.
Results are appended below the preregistration without changing it.

## Why this exists

Tidy's headline experiment uses 40 synthetic, author written issues, 28 of
them measured. That proves the precedent loop mechanism on constructed
ground truth. It does not prove the rubric or the loop works on a real
backlog, where reporters write badly, labels are noisy, and priority and
component taxonomies differ from Tidy's. This study tests that, with no
manufactured labels: every ground truth label below is a field recorded
in a public Jira by that project's own contributors.

## Dataset search and legal usability

Candidates checked on 20 December 2026:

| Dataset | Labels | Licence and access | Verdict |
| --- | --- | --- | --- |
| The Public Jira Dataset, Montgomery, Lueders and Maalej, Zenodo record 5882881 | 16 public Jiras, about 2.7 million issues, issue type, priority, components, summary, description | CC BY 4.0 on the Zenodo record, no credentials. One zip file of 5,813,135,238 bytes, a MongoDB dump | Cleanest licence. Too large to fetch and restore in this session. Recommended source for a publishable replication |
| TAWOS, Tawosi et al, MSR 2022 | 508,963 Jira issues from 44 projects, type, priority, components | Download via UCL DOI 10.5522/04/21308124. Terms of use in the GitHub repo say research purposes only and no harm to contributing users or project owners | Usable for research evaluation, not a general commercial licence. Relational MySQL dump, heavy for this session |
| NLBSE 2024 issue report classification | 3,000 GitHub issues, bug, feature, question only. No docs, no priority, no component | GitHub repo nlbse2024/issue-report-classification. The LICENSE file is empty, so no licence grant was found. The competition invites evaluating classification approaches with it | Category only cross check at best. Not used here because docs, priority and component are missing and the licence is unclear |
| GitHub public issues via the REST API | Maintainer labels such as bug, enhancement, question, documentation in repos that use them. Priority and component usually absent | Public API without credentials is rate limited and was already exhausted from this network on 20 December 2026. Issue text remains its authors' copyright | Not executed. No priority or component ground truth in most repos |
| Apache Spark public Jira, issues.apache.org | Real Jira fields: issue type, priority, components, summary, description, created date | Public REST API, no credentials needed, verified 20 December 2026. No explicit dataset licence for issue text was found, so this is not claimed as CC BY or Apache 2.0 data | Executed here for internal evaluation only. Aggregate results and issue keys are reported, issue text is not redistributed or bundled. Attribution: Apache Software Foundation, Apache Spark project |

Legal position stated plainly: the executed arm is a small, rate
respecting read of a public API for measurement, reporting aggregates and
links back to the source. That is a defensible evaluation use. It is not
a licence to ship the corpus inside Tidy or a submission. For anything
published as a dataset, use the CC BY 4.0 Public Jira Dataset and cite
Montgomery, Lueders and Maalej.

Apache Spark was chosen before sampling because its project schema,
checked through the public API, contains Bug, New Feature, Improvement,
Question and Documentation issue types and 39 components, so all four
Tidy categories plus priority and component exist in one real backlog.
Feasibility counts seen before freezing this protocol, whole project,
all dates: Bug 20,326; New Feature 2,773; Improvement 17,410; Question
485; Documentation 889. Priority counts: Blocker 1,551; Critical 1,833;
Major 44,179; Minor 13,030; Trivial 1,824. No evaluation issue text or
per issue labels were inspected before this freeze.

## Preregistered protocol, frozen 20 December 2026 11:28 UTC

Code under test: tidy/src/core/triage.js, sha256
c97e5a12d60cb29e6448522ab03e59e747091a9b706f996b2b4601f8c0a7c6c1, and
tidy/src/core/apply.js, sha256
752abcb5d62e9c80c9dfd2697969cad35714778ac494c3ef23942987a663f8ab.
No rubric, threshold or mapping change after seeing results. Any change
would start a new study, not revise this one.

### Label mapping, frozen

Category, from the Jira issue type field only:

- Bug maps to bug
- New Feature and Improvement map to feature
- Question maps to question
- Documentation maps to docs
- Every other type, including Task, Test, Wish and Sub-task, is out of
  scope for the primary sample. Tidy's other category is therefore not
  scored, and real backlog coverage is overstated by this sample. A
  sensitivity result for New Feature alone, without Improvement, is
  reported because Improvement is the most arguable mapping.

Priority, from the Jira priority field only. Spark uses the legacy five
level scheme. Tidy uses critical, high, medium, low and its apply layer
maps those to Highest, High, Medium, Low. Tidy's unmapPriority returns
null for Blocker, Critical, Major, Minor and Trivial, which is itself a
finding. Two external mappings are frozen and both are reported:

- Primary semantic mapping: Blocker and Critical map to critical, Major
  maps to medium, Minor and Trivial map to low. No Jira value maps to
  high, so a high prediction can never be exactly right under this
  mapping. That penalty is reported, not hidden.
- Sensitivity mapping B: Blocker maps to critical, Critical maps to
  high, Major maps to medium, Minor and Trivial map to low.
- Ordinal scoring is also reported: mean absolute distance on the
  critical, high, medium, low scale under the primary mapping, and the
  share within one level.

Component, from the Jira components field only, first listed component
as ground truth. Spark component names are project specific and mostly
outside Tidy's eight known components, auth, billing, search, api,
mobile, import, notifications, reporting. The rubric arm therefore
cannot be expected to name Spark components, and its component score
measures taxonomy mismatch as much as routing. The precedent arm can
carry a recorded component name verbatim, which is the loop behaviour
under test. Component exact match is reported for all holdout issues and
for the subset that has at least one recorded component, plus coverage,
the share predicted as something other than unassigned.

### Sampling, frozen

- Source query: project SPARK, public REST search, fields summary,
  description, issuetype, priority, components, created only.
- Precedent pool period: created from 1 January 2022 to 31 December
  2023 inclusive. Holdout period: created on or after 1 January 2024.
  The time split is the leakage guard: precedent memory contains only
  issues created before every holdout issue.
- Stratified by Jira type. Holdout target 100 per mapped category, with
  feature split 50 New Feature and 50 Improvement, total 400. Precedent
  pool target 200 per mapped category, feature split 100 and 100, total
  800. Balanced strata are deliberate: macro performance is readable,
  and the sample does not reflect real category prevalence, where bug
  and improvement dominate and question is rare. Prevalence weighted
  accuracy is not claimed.
- Within each type and period stratum, issues are ordered by created
  date and sampled as seeded systematic pages: page size 10, page start
  offsets chosen without replacement by a deterministic generator seeded
  20261220 plus the stratum index, sorted before fetching. If a stratum
  has fewer issues than the target, all of them are taken and the
  shortfall is reported. No backfill from another category.
- Exclusions, applied before scoring and reported with counts: empty
  summary, or summary plus description under 20 characters, or a
  duplicate issue key. Missing description alone is not an exclusion;
  thin real reports stay in. No replacement sampling after exclusion.
- Classifier input is key, summary and description only, description
  capped at 20,000 characters for compute. Issue type, priority,
  components, labels and status are stripped from the input and used
  only as ground truth or precedent record fields.

### Arms, frozen

- Arm A, rubric only: classify with precedent disabled.
- Arm B, precedent frozen: classify with the 800 issue precedent pool as
  memory. Pool records carry the mapped category, primary mapped
  priority, first recorded component or unassigned, summary and
  description, created date, and decidedBy recorded as the Apache Spark
  Jira record, because the true individual decider is not fetched.
- Arm C, precedent sequential: arm B, then after each holdout issue is
  scored in chronological order its true record is appended to memory.
  This mirrors the synthetic protocol and assumes a perfect approver.
  It is an upper bound on loop gain, not a deployment estimate.

### Metrics, frozen

Category accuracy with Wilson 95 percent interval, macro F1, per class
precision, recall and F1, and the full confusion matrix. Priority
accuracy under both mappings, ordinal mean absolute distance, within
one level share. Component exact match and coverage as above. Exact
match on category plus priority, and on all three fields. Precedent
citation rate, category accuracy when cited and when not, contradiction
flag rate. Duplicate flag rate is reported but not scored, because this
source has no duplicate ground truth in the fetched fields. Baselines:
majority category in the precedent pool, always medium priority, and
majority priority in the precedent pool. Paired differences B minus A
and C minus A for category accuracy with a 2,000 resample bootstrap
percentile interval, seed 20261220.

### Known limits, stated before results

One project, one taxonomy, English mostly, contributor assigned type
and priority fields that are themselves noisy and sometimes defaulted,
especially Major priority. Balanced sampling overstates question and
docs prevalence. Improvement to feature is a judgement call. Priority
mapping is a judgement call with no exact equivalent. Component names
do not match Tidy's vocabulary. The precedent pool is sampled, not the
full decided backlog a deployed Tidy would accumulate, and arm C assumes
perfect approval. A good score here would not prove performance on a
customer Jira with different types, priorities, components and writing
culture. A bad score is still informative, because this is the kind of
real backlog the synthetic set cannot imitate.

## Results, executed 20 December 2026

Preregistration file sha256 at freeze:
94d652eae67298a95931d00f1832937f6efdeed0c413ceb1954a5ff94af093f5.
Fetch script real-backlog-2026-12-20.py, scoring script
real-backlog-2026-12-20.mjs, aggregate and per key predictions in
real-backlog-2026-12-20-results.json, all beside this report. Raw issue
text was held only in /tmp and is not in the results file.

### Sample actually obtained

Precedent pool: 546 fetched, 544 kept after 2 exclusions, created 1
January 2022 to 28 December 2023. By type: Bug 199, New Feature 99,
Improvement 100, Question 56, Documentation 90. Question and
Documentation fell short of the 200 target because the whole 2022 to
2023 strata held only 56 and 90 issues.

Holdout: 327 fetched, 327 kept, 0 excluded, created 4 January 2024 to
19 December 2026. By type: Bug 100, New Feature 50, Improvement 50,
Question 27, Documentation 100. Question fell short of the 100 target
because only 27 Question issues were created in the holdout period.
No backfill was taken, per protocol. The time split held: every pool
issue predates every holdout issue. All 327 holdout issues had at
least one recorded component. 94 of 327, 28.7 percent, had no
description. Median description length was 285 characters.

Holdout priority ground truth: Major 247, Minor 58, Trivial 13,
Critical 6, Blocker 3. The near absence of Blocker and Critical means
critical priority performance is barely tested here, and always
predicting medium scores 75.5 percent under the primary mapping.

### Headline numbers

| Measure | A rubric only | B precedent frozen | C precedent sequential |
| --- | --- | --- | --- |
| Category accuracy | 35.8 percent, 117 of 327, Wilson 95 percent 30.8 to 41.1 | 32.4 percent, 106 of 327, 27.6 to 37.7 | 36.7 percent, 120 of 327, 31.7 to 42.0 |
| Category macro F1 | 0.410 | 0.328 | 0.324 |
| Priority accuracy, primary mapping | 66.1 percent | 67.3 percent | 67.6 percent |
| Priority accuracy, mapping B | 66.4 percent | 67.3 percent | 67.3 percent |
| Priority ordinal mean absolute distance | 0.385 | 0.404 | 0.394 |
| Priority within one level | 96.0 percent | 93.6 percent | 93.9 percent |
| Component exact match | 0.0 percent | 20.2 percent, 66 of 327 | 24.2 percent, 79 of 327 |
| Component coverage, not unassigned | 18.7 percent | 76.8 percent | 82.0 percent |
| Exact category plus priority | 18.7 percent | 23.2 percent | 26.6 percent |
| Exact all three fields | 0.0 percent | 6.4 percent | 10.1 percent |
| Precedent cited | 0 percent | 73.7 percent | 80.4 percent |
| Contradiction flagged | 0 percent | 55.0 percent | 61.5 percent |
| Duplicate flagged, unscored | 0 percent | 0.6 percent | 3.1 percent |

Baselines: majority category from the pool, bug, scores 30.6 percent
category accuracy on this balanced sample. Always medium priority
scores 75.5 percent under the primary mapping, which is also the pool
majority priority. Every arm's priority accuracy is below that trivial
baseline.

Paired category difference against arm A: B minus A is minus 3.4
points, bootstrap 95 percent interval minus 10.1 to plus 2.4. C minus
A is plus 0.9 points, interval minus 5.2 to plus 7.6. Neither interval
excludes zero. On this backlog there is no measured category gain from
precedent, frozen or sequential. That directly contradicts transferring
the synthetic headline, 46.4 to 92.9 percent, to a real backlog.

### Per class category performance

Arm A precision, recall, F1: bug 0.606, 0.570, 0.588; feature 0.714,
0.050, 0.093; question 1.000, 0.222, 0.364; docs 0.754, 0.490, 0.594.
The rubric called 155 of 327 issues other, and only 7 feature. Real
Spark feature and improvement titles rarely contain the rubric's
feature phrases. New Feature alone scored 6.0 percent category
accuracy in arm A and Improvement alone 4.0 percent, so the
Improvement mapping is not the cause of the feature failure.

Arm B precision, recall, F1: bug 0.339, 0.380, 0.358; feature 0.311,
0.230, 0.264; question 0.444, 0.148, 0.222; docs 0.547, 0.410, 0.469.
Arm C: bug 0.337, 0.350, 0.343; feature 0.333, 0.270, 0.298; question
0.167, 0.037, 0.061; docs 0.620, 0.570, 0.594.

Confusion, arm A, rows truth, columns bug, feature, question, docs,
other: bug 57, 1, 0, 3, 39. Feature 17, 5, 0, 4, 74. Question 6, 1, 6,
9, 5. Docs 14, 0, 0, 49, 37.

Confusion, arm B: bug 38, 26, 2, 17, 17. Feature 40, 23, 2, 8, 27.
Question 7, 6, 4, 9, 1. Docs 27, 19, 1, 41, 12.

Confusion, arm C: bug 35, 32, 2, 17, 14. Feature 41, 27, 2, 8, 22.
Question 9, 7, 1, 10, 0. Docs 19, 15, 1, 57, 8.

### What precedent did, exploratory breakdown

Labelled exploratory because it was not a frozen metric. In arm B, of
241 cited issues, precedent and rubric were both right on category in
43, precedent rescued a wrong rubric call in 47, precedent overrode a
right rubric call into a wrong one in 58, and both were wrong in 93.
In arm C, of 263 cited, both right 44, rescued 63, harmed 60, both
wrong 96. Category accuracy when cited was 37.3 percent in B and 40.7
percent in C, against 18.6 and 20.3 percent when not cited, so matches
do carry signal. The failure is the unconditional override at a 0.45
containment threshold on long real text: it fires on three quarters
of issues and is wrong often enough to erase the gain, while cutting
bug recall from 0.570 to 0.380 in arm B.

Component is the one clear loop win. The rubric named a Spark
component correctly in 0 of 327, because Spark components such as SQL,
Connect, PySpark and Spark Core are outside Tidy's eight word
vocabulary. Precedent carryover reached 20.2 percent frozen and 24.2
percent sequential, and exact all three fields rose from 0 to 6.4 and
10.1 percent. That is real but modest, and it depends on the recorded
component being carried verbatim.

Priority detail: arm A predicted medium 238 times, low 64, high 19,
critical 6. Of 247 Major issues it called 190 medium, 37 low, 15 high
and 5 critical. Of 9 Blocker or Critical issues it called none
critical. Precedent arms predicted critical more often, 11 and 10
times, but still called every Blocker and Critical issue medium or
low. Nothing here supports a critical priority detection claim.

Missing description mattered, exploratory: arm A category accuracy was
45.5 percent on the 233 issues with a description and 11.7 percent on
the 94 without one. Title only triage is a distinct, harder regime
that the synthetic set, with full descriptions, never tested.

### Interpretation and what may be claimed

This study falsifies the strong transfer claim. On one real Jira
backlog, with labels recorded by that project, Tidy's rubric is a weak
category classifier, its priority calls lose to always medium, its
component vocabulary does not match a real project's components, and
precedent as implemented does not improve category accuracy. The
approval gate is what makes those proposals safe to show a human, and
the contradiction flag firing on 55 to 61 percent of precedent cases
is honest signalling, but at that rate it is noise a named approver
must wade through, not a precision instrument.

Claims that remain supported: the loop mechanism works end to end on
real fields, precedent citation and contradiction flagging fire on
real text, component carryover beats the rubric vocabulary, and exact
three field match rises from zero. Claims not supported: any real
backlog accuracy number near the synthetic 92.9 percent, any category
gain from precedent, priority skill above the default, or critical
detection.

Fixes this suggests, each needing a fresh preregistered holdout on a
different project or later time window before any new number is
claimed, because tuning on this holdout and rescoring it would be
overfitting: raise the precedent threshold or require a margin over
the runner up; let precedent override only when the rubric is other or
low confidence instead of unconditionally; learn the project's own
component and type vocabulary from decided issues; map legacy Jira
priority schemes, Blocker, Critical, Major, Minor, Trivial, in
unmapPriority; add title only signals for feature and improvement
imperatives; treat missing description as a first class input regime.

### Limits of this executed study

One project, Apache Spark, whose contributors write terse,
engineering shorthand issues and where Question has largely moved
elsewhere, hence only 27 holdout questions. Balanced strata do not
reflect prevalence, so deployment accuracy on the natural stream,
dominated by Bug and Improvement at Major priority, would differ and
is not estimated here. Type and priority fields are contributor
recorded and noisy, Major is often a default, and the priority mapping
has no exact equivalent, which is why both mappings and ordinal scores
are shown. The precedent pool is a 544 issue sample, not a full
decided backlog, and arm C assumes a perfect approver. Duplicate
flagging is unscored for lack of duplicate ground truth. The executed
source has no explicit dataset licence, so aggregates and keys only
are reported; a publishable replication should use the CC BY 4.0
Public Jira Dataset on Zenodo, record 5882881, and cite Montgomery,
Lueders and Maalej, or TAWOS under its research terms with citation to
Tawosi et al.

Example holdout keys for spot checking: SPARK-46588, SPARK-47132,
SPARK-47133, SPARK-47149, SPARK-47314, each at
https://issues.apache.org/jira/browse/ followed by the key. The full
per key predictions are in real-backlog-2026-12-20-results.json.
