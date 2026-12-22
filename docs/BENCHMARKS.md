# Tidy canonical benchmark set, 22 December 2026

This is the one canonical set of benchmark figures for Tidy. Devpost, the
README, the judge path, the pitch and the video description must quote these
figures and no others. Older figures in dated study reports are history for
the code version they measured and are labelled as such where they appear.

Production 3.9.0, 351 tests, five scopes.

Read held out first. The claim that matters is preregistered gain on real
Apache backlogs the classifier never tuned on, with the Spark negative
published beside the wins. Seeded synthetic figures are a mechanism
check, labelled as such, never the headline.


## Held out real Apache backlogs, preregistered, frozen precedent arm

Dataset type: held out real backlog, time split. Do not quote these as seeded results.

| Project | Held out issues | Rubric | Frozen | Gain, interval |
| --- | --- | --- | --- | --- |
| Spark | 327 | 35.8 percent | 32.4 percent | negative, no gain |
| Kafka | 200 | 49.0 percent | 57.5 percent | plus 8.5, 1.5 to 15.0, excludes zero |
| Flink | 200 | 51.5 percent | 62.5 percent | plus 11.0, 4.5 to 16.5, excludes zero |
| Cassandra | 200 | 47.0 percent | 52.5 percent | plus 5.5, minus 0.5 to 12.0, includes zero |
| Hadoop replication holdout, fifth run, newer 2.12.0 classifier | 181 held out, not 200 | 53.0 percent | 57.5 percent | plus 4.5, minus 3.9 to 12.7, includes zero, no measured frozen gain |

Kafka, Flink, Cassandra and Hadoop measured bug against feature only.
Question and docs are unmeasured on real data. Priority accuracy stayed
below always predicting medium on Spark, Kafka, Flink and Hadoop.

Row labels, read before quoting: Kafka, Flink and Cassandra are
200 issue held out rows on the earlier classifier. Hadoop is a
different row: a replication holdout, the fifth run of the identical
protocol on the newer 2.12.0 classifier, with 181 held out issues,
not 200, because the New Feature stratum fell short and no backfill
was taken. Its effect also differs: plus 4.5 points with interval
minus 3.9 to 12.7 including zero, so no measured frozen gain, unlike
the Kafka and Flink gains that excluded zero. Quote Hadoop only as
replication holdout, n equals 181 held out, plus 4.5 including zero.

Hadoop labels, one table, do not conflate the two rows:

| Hadoop row | n | Rubric | Frozen | Gain, interval |
| --- | --- | --- | --- | --- |
| Replication, canonical replication row below | 308 | 34.4 percent | 36.0 percent | plus 1.6, minus 1.3 to 4.5, includes zero |
| Replication holdout, fifth run, newer 2.12.0 classifier | 181 held out, not 200 | 53.0 percent | 57.5 percent | plus 4.5, minus 3.9 to 12.7, includes zero, no measured frozen gain |

## Replication rows quoted on Devpost, canonical labels

These are the canonical replication figures quoted on Devpost. They
are a different scale from the preregistered held out table above:
n equals 308 for Kafka, Flink, HBase and Hadoop, and the bases
differ, so never mix a replication base with a held out gain or
quote one row under the other label. Spark is the negative result
published beside the wins on both scales.

| Replication row | n | Rubric | Frozen | Gain, interval |
| --- | --- | --- | --- | --- |
| Spark | 327 | 35.8 percent | 32.4 percent | minus 3.4, minus 6.1 to minus 0.9, negative |
| Kafka replication | 308 | 31.8 percent | 40.3 percent | plus 8.5, 4.5 to 12.3 |
| Flink replication | 308 | 30.5 percent | 41.6 percent | plus 11.0, 6.8 to 15.6 |
| HBase replication | 308 | 34.1 percent | 34.1 percent | 0.0, minus 2.9 to 2.9, includes zero |
| Hadoop replication | 308 | 34.4 percent | 36.0 percent | plus 1.6, minus 1.3 to 4.5, includes zero |

Priority shrinkage replication quoted on Devpost, HBase fresh
preregistered holdout, 200 issues: written priority 79.0 to
83.0 percent, plus 4.0, interval 0.5 to 7.5, p equals 0.029,
always Medium 80.5 percent. That is distinct from the canonical
held out priority reading below, 79.0 percent frozen against
78.0 percent always medium, plus 1.0 including zero, no gain
claimed. Quote each only with its own label.

Canonical Pages link: https://godson-droid.github.io/tidy/BENCHMARKS.html
(the Pages source is the docs folder, so a /docs/BENCHMARKS.md
Pages path 404s; use the .html link or the GitHub blob link).

Packet errata, 22 December 2026: any earlier packet, table or summary
that grouped Hadoop with the 200 issue replication rows, or implied
the same n or an excludes zero effect, is corrected by this note.
The Hadoop replication holdout row is n equals 181 held out, rubric
53.0 percent, frozen 57.5 percent, gain plus 4.5 points, interval
minus 3.9 to 12.7 including zero; sequential 59.1 percent, gain
plus 6.1, also including zero. The descriptive pooled count 781 is
200 plus 200 plus 200 plus 181 across Kafka, Flink, Cassandra and
Hadoop, counts only, no pooled interval claimed, and the Hadoop
code differs from the earlier three.

## Seeded synthetic set (not held out), 28 measured issues

Dataset type: seeded synthetic. Do not quote these as held out or real backlog results.

| Measure | Precedent off | Precedent on |
| --- | --- | --- |
| Category accuracy | 46.4 percent (13 of 28) | 92.9 percent (26 of 28) |
| Written priority accuracy after shrinkage | 39.3 percent (11 of 28) | 60.7 percent (17 of 28) |
| Exact match, all three fields | 21.4 percent (6 of 28) | 57.1 percent (16 of 28) |
| Duplicates caught by duplicate flag | 0 of 5 | 4 of 5 |
| Duplicate flags on non duplicates | 0 of 23 | 4 of 23 |
| Duplicates linked by precedent | 0 of 5 | 5 of 5 |

The seeded priority signal before shrinkage read 75.0 to 100.0 percent.
That figure is superseded: written priority is deliberately shrunk toward
medium, so 39.3 to 60.7 percent written and 57.1 percent exact match are the
current claims. Do not quote 75 to 100 as a current result. Eight measured
issues were designed to be learnable from precedent, so part of the gain is
by construction.

## Priority shrinkage, held out HBase

Fresh preregistered Apache HBase holdout, 200 issues: written priority
79.0 percent frozen against 78.0 percent always medium, difference plus 1.0
point, interval minus 1.5 to plus 3.5 including zero, so no gain is claimed.
Escalation precision 3.3 percent, critical recall 20.0 percent. Category
53.0 percent rubric against 54.5 percent frozen.

## Timing and impact

Machine time measured: scan of 40 issues 20 to 83 ms median across runs,
live approved write receipt 1.9 to 2.7 seconds. Human saving is modelled,
not measured: 4.35 minutes per typical issue at 30 percent overrides, about
14.5 hours a month at 200 issues, pessimistic corner 1.05 minutes.

## Descriptions classifier rerun, 22 December 2026

Ablation rerun on the frozen seeded set, 28 measured issues, same
protocol as the canonical seeded run. It answers whether descriptions,
not only summaries, carry the classifier.

| Input | Precedent | Category | Written priority | Exact match | Precedent cited |
| --- | --- | --- | --- | --- | --- |
| Summary only | off | 35.7 percent (10 of 28) | 39.3 percent (11 of 28) | 10.7 percent (3 of 28) | 0 of 28 |
| Summary only | on | 82.1 percent (23 of 28) | 71.4 percent (20 of 28) | 57.1 percent (16 of 28) | 14 of 28 |
| Summary plus description | off | 46.4 percent (13 of 28) | 39.3 percent (11 of 28) | 21.4 percent (6 of 28) | 0 of 28 |
| Summary plus description | on | 92.9 percent (26 of 28) | 60.7 percent (17 of 28) | 57.1 percent (16 of 28) | 13 of 28 |

Descriptions add 10.7 category points in both arms. They cost written
priority accuracy with precedent on, 71.4 to 60.7 percent, because
description detail pulls priority away from the shrunk written call;
exact match is unchanged. Published as measured, not tuned away.
Seeded synthetic, mechanism check only, never a held out claim.

## Incumbent comparison: manual triage

| Same job, one issue triaged with recorded reason | Manual | Tidy |
| --- | --- | --- |
| Human actions | 12 | 3 approval, 5 override |
| Duplicate and precedent search | By hand | Automatic, cited |
| Record of the call | Hand written note | Receipt comment plus append only decision log |
| Time | 6 minutes typical assumed baseline | Modelled saving 4.35 minutes, pessimistic 1.05, disclosed modelled |
