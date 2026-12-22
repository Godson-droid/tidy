# Timing study, 22 December 2026

What is measured, what is rehearsed, what is modelled. No external
pilot, adoption, revenue or willingness to pay is claimed. Fifteen
pilot asks were sent and zero replies came back, so no external human
timing exists yet and none is invented here.

## Measured machine time

Rerun 22 December 2026 in this workspace, medians over 50 to 200
repetitions, beside the 20 December run. Workspace load moves these
numbers, so both runs are shown as a range.

| Operation | Median |
| --- | --- |
| Scan 9 demo seed issues, empty memory | 1.4 to 2.0 ms |
| Scan 40 seeded issues, empty memory | 20 to 83 ms |
| Scan 50 issues against 28 decision records | 65 to 231 ms |
| Classify one issue against 28 records | 0.54 to 0.73 ms |
| Classify one issue against 1,000 records | 18 to 20 ms |
| Live Jira write plus receipt, 20 December | 1.9 to 2.7 s |

Computation is not the cost of triage. Human review is.

## Developer rehearsal, labelled

The genuine live recording published 22 December
(https://youtu.be/DcsmLs1Qaug, genuine live Jira recording) shows the developer driving the full
loop by hand inside Jira: scan, proposal review with precedent cited,
freeze on and off, decision log. That is a timed developer rehearsal
by the person who built it. It is not an external user, not a
controlled arm, and not a saving claim. It shows the loop can be
driven end to end in minutes, nothing more.

## Matched task analysis, manual against Tidy

Same job both arms: one new issue ends triaged with type, priority,
component, labels and a recorded reason. Counted from the Jira issue
screen and the Tidy approval inbox as shipped.

Manual arm, 12 human actions: open issue, read report, search for a
duplicate or earlier similar call, decide type, decide priority,
decide component, set type, set priority, set component, add labels,
write a note recording the call, return to queue and regain context.

Tidy arm, 3 human actions on approval: open proposal, read verdict
with precedent cited and proposed writes held, approve. Labels merge,
priority and component set only when they differ, receipt comment and
decision log entry are automatic. On override, 5 actions: open, read,
change the call, give a reason, apply. The reason becomes precedent,
so the override cost is paid once per issue shape, not once per issue.

Step count is measured from the shipped interfaces. Time per step is
not, which is why the saving below stays modelled.

## Modelled human time, assumptions stated

Manual typical 6 minutes per issue, light 3, heavy 10. Tidy review
1.0 minute plus 1.5 minutes on the overridden share, scan amortised
0.2 minutes. At 30 percent overrides: 4.35 minutes saved per issue,
about 14.5 hours a month at 200 issues. Pessimistic corner, light
baseline and 50 percent overrides: 1.05 minutes saved, still
positive. Stressed review assumptions give 3.79 to 4.19 minutes at
the typical baseline.

Falsification thresholds, stated before any external run: median
review over 2 minutes, override share over 50 percent after ten
decisions, or install over 10 minutes breaks the model. The decision
log records real agreement and override rates, so a team replaces
these assumptions with its own numbers within a month.

## Controlled protocol, ready for the first external runner

Matched pairs of similar issues, counterbalanced order, one arm
manual in Jira and one arm through Tidy with a second named approver.
Record per issue: start to recorded decision, actions taken, override
or agreement, and whether the call matched the team precedent. Report
median and range per arm and paired differences, never a mean alone.
Publish the scorecard verbatim including where Tidy loses. Until that
run lands, human saving is modelled and labelled modelled everywhere
it appears.


## Second account timed review, protocol ready today

George, the second named account on the external sandbox, can run the
remaining waiting proposals as a timed batch: start timer on opening
each proposal, stop on recorded decision, note agree or override and
reason. Report median, range, override share and n, labelled second
account sandbox rehearsal, never customer timing. Falsification stays:
median over 2 minutes or overrides over 50 percent after ten decisions
breaks the modelled saving. Until that batch or a customer pilot
lands, human saving remains modelled.

## Fresh site pilot timing, 22 December 2026

Fresh site tidy-pilot-team-20261222, newly created that day, George
and Paul only. Not a customer pilot and not customer timing.

| Measure | Result |
| --- | --- |
| Scan | 11 issues checked in 521 ms |
| Decisions | n=11 in 76.5 seconds, about 7 seconds each |
| Split | 10 approved, 1 rejected, no overrides |
| Agreement | 10 of 11 approved as written, 91 percent, header and log agree |
| Composition | Three sample tasks, eight manual issues approved Other/Medium as written |

This times the judge path on a fresh site. It does not measure saving
against manual triage; that saving stays modelled above.
