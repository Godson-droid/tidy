# Tidy canonical benchmark set, 22 December 2026

This is the one canonical set of benchmark figures for Tidy. Devpost, the
README, the judge path, the pitch and the video description must quote these
figures and no others. Older figures in dated study reports are history for
the code version they measured and are labelled as such where they appear.

Production 3.4.0, 348 tests, five scopes.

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
| Hadoop | 181 | 53.0 percent | 57.5 percent | plus 4.5, minus 3.9 to 12.7, includes zero |

Kafka, Flink, Cassandra and Hadoop measured bug against feature only.
Question and docs are unmeasured on real data. Priority accuracy stayed
below always predicting medium on Spark, Kafka, Flink and Hadoop.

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
