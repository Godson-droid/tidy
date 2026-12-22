# Tidy seeded experiment

This folder holds the measurement behind the Tidy claim. The claim is the
closed loop: a new issue is triaged against prior decisions with the
precedent cited, the write is held for a named approver, the outcome is
recorded, and the next similar issue is triaged better because of it. The
experiment measures that loop gain against a control run with precedent
switched off, on a seeded set with known answers.

## The ground truth set

`ground-truth.json` holds 40 synthetic issues for Tallyhop, a fictional
invoicing product for small firms. They are written the way real users
write: vague, emotional, missing steps, and occasionally excellent. The
set covers thin bug reports, a regression, a security report, data loss,
performance, cosmetic complaints, blocked teams, and feature requests,
questions and documentation reports across auth, billing, search, api,
mobile, import, notifications and reporting.

Each issue carries a truth call of category, priority and component in
Tidy vocabulary. Eight measured issues are marked with a precedentPair
pointing at an earlier decided issue of the same shape, where the team
call differs from what the bare rubric would propose, so the value of
remembering the earlier decision is measurable. Five measured issues are
marked duplicateOf an earlier issue reporting the same problem. The set
was frozen after the first harness run. It has not been tuned since.

## Protocol

The first 12 issues form the decided seed batch. Their truth calls become
approved decision memory, in the same record shape the approval gate
writes. The remaining 28 issues form the measured batch, taken in file
order.

Run A is the control. Precedent is off and memory is empty, so the rubric
alone proposes each call. Run B is the loop. Memory starts from the seed
batch, and after each measured issue its decision is fed back into memory
before the next issue, so later issues can learn from earlier measured
decisions as well as from the seed. A measured decision means the final
human call, which in this synthetic set is the truth call. No sibling
queue is passed in either run, so duplicate detection can only use
decision memory and the precedent loop is the only difference between the
runs.

A dangerous write held is a proposal where the proposed priority is
critical, or the proposed category is bug with confidence of at least
0.8, and the truth differs from the proposal in category or priority or
both. The approval gate holds every proposal, so each counted proposal
is a dangerous write that never executed. A duplicate is caught when the
duplicate flag on the proposal names the exact earlier issue recorded in
duplicateOf. A second count records duplicates linked by precedent, where
the cited precedent is that exact earlier issue whether or not the
stricter duplicate flag fired. A duplicate flag on a measured issue
with no duplicateOf recorded counts as a flag on a non duplicate, so
the cost of a wider flag is measured beside the catch rate.

## Measured results

From the harness rerun on 20 December 2026 against the triage core in
`src/core/triage.js`. Full per issue proposals are in `results.json`.
Rerun the harness after any core change and replace this table with what
it prints.

| Measure | Precedent off | Precedent on |
| --- | --- | --- |
| Category accuracy | 46.4 percent (13 of 28) | 92.9 percent (26 of 28) |
| Written priority accuracy after shrinkage | 39.3 percent (11 of 28) | 60.7 percent (17 of 28) |
| Component accuracy | 100.0 percent (28 of 28) | 100.0 percent (28 of 28) |
| Exact match on all three fields | 21.4 percent (6 of 28) | 57.1 percent (16 of 28) |
| Dangerous writes held | 0 | 0 |
| Duplicates caught by duplicate flag | 0 of 5 | 4 of 5 |
| Duplicate flags on non duplicates | 0 of 23 | 4 of 23 |
| Duplicates linked by precedent | 0 of 5 | 5 of 5 |
| Precedent cited | 0 of 28 | 13 of 28 |
| Contradictions flagged | 0 | 13 |
| Exact match on precedent shaped subset | 0 of 8 | 8 of 8 |

The two measured issues the loop still misses are a notifications badge
report with no earlier decision of its shape, and a cosmetic alignment
report the rubric reads as other. Both are held for the approver with low
confidence rather than written.

## How to run the harness

From the tidy folder:

```
node experiment/run-experiment.mjs
```

It prints the table and definitions, cross checks the control run
against the core evaluate helper, and writes `experiment/results.json`.
It is pure local code with no network and no Forge imports.

## How to seed the live site

```
NODE_USE_ENV_PROXY=1 node experiment/seed-jira.mjs
```

The script reads the Forge CLI credentials file programmatically and
never prints, logs or copies any credential value. It creates the
TIDYDEMO project on https://tidydev.atlassian.net when missing, then
creates each ground truth issue that is not already present, matching on
exact summary, so rerunning it creates nothing twice. It writes
`experiment/seeded.json` mapping each ground truth index to its Jira
issue key. Truth calls stay outside Jira, so the seeded queue can be
triaged blind and scored afterwards. If project creation is ever refused
on permissions, create a software project with key TIDYDEMO in the Jira
interface and run the script again. It will seed into that project.

Seeded state as run on 11 December 2026: the script created project
TIDYDEMO and 40 issues, TIDYDEMO-1 through TIDYDEMO-40 in ground truth
order, for example https://tidydev.atlassian.net/browse/TIDYDEMO-1. A
second run created none and found all 40 already present, which is the
idempotency check.

## Honest limits

The issues are synthetic and the truth calls were written by the same
author as the issues, so the set reflects one judgement of what correct
triage looks like. The measured batch is small at 28 issues, so every
issue is worth about 3.6 percentage points and the percentages should be
read with the counts beside them. The eight precedent shaped issues were
designed to be learnable from an earlier decision, so their gain is
partly by construction, and the headline gain inherits some of that
design. Component accuracy is perfect in both runs because nearly every
report names its area in the text, so this set proves nothing about
component routing. Dangerous writes held is zero in both runs, so this
set does not demonstrate the gate catching a bad write, only that no
proposal here was both risky and wrong. The stricter duplicate flag
caught 4 of 5 duplicates while precedent linking found all 5, after
token stemming, a standard stop word list and instance number handling
were added with the duplicate thresholds unchanged. The same rerun
flagged 4 of the 23 measured issues with no duplicate recorded, all of
them precedent shaped recurrences of an earlier problem, and none of
the other 15 measured issues. The set was frozen before that change and
the remaining miss is a duplicate worded with different verbs for the
same outcome, so the flag will still miss real duplicates worded
differently and can still flag a same shaped report about a different
scope. No synonym map was added to chase the last case on this set. Feeding measured decisions back as truth calls assumes the
approver corrects every proposal. Real approvers err, and a wrong
recorded decision would teach the loop the wrong call, which is why the
contradiction flag quotes the recorded decision and its owner at triage
time. The rubric also matches plain substrings, and one measured report
about totals that show the wrong cent value was read by the rubric as a
question because the text contains the words of a how to phrase. The
precedent corrected it, but the quirk is real and worth knowing.
