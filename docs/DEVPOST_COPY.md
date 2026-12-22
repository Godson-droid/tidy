# Tidy Devpost copy, current snapshot 22 December 2026

This file mirrors the live Devpost story as read back on
22 December 2026. It supersedes every earlier paste ready draft in
this file. Production 3.9.0, 351 tests, five scopes. Category Apps
for Software Teams, bonus Best Agents only. CI green: Node.js CI
run 67 on commit 3e35b6f completed successfully.

Video https://youtu.be/DcsmLs1Qaug
Install https://godson-droid.github.io/tidy/install.html
Code https://github.com/Godson-droid/tidy
Benchmarks https://github.com/Godson-droid/tidy/blob/main/docs/BENCHMARKS.md
Pages benchmarks https://godson-droid.github.io/tidy/BENCHMARKS.html

Marketplace listing was submitted at version 3.1.0 and is pending
review; production has since moved to 3.9.0, so the submitted
Marketplace build is not the current production build. Judges
install Tidy Judge, the same code deployed as a separate
unlicensed judge copy (2.8.0), from the install page.

## Claim

Tidy triages Jira against your team's past decisions. Every
proposal must cite a precedent, follow it, or flag a contradiction
with the quoted precedent and its owner. Every write is held for a
named approver who is not the requester, self approval is refused,
and every approved, rejected or overridden decision becomes
precedent for the next call. Nothing writes itself. The agent that
cannot approve its own work.

## Proof

Seeded precedent loop, not a customer pilot: George overrode KAN-4
to Bug/High at 2026-12-22T11:03:21.773Z. After a rescan, KAN-6 on
tidy-pilot-paul-20261222 cited KAN-4; George approved KAN-6 at
2026-12-22T11:05:39.873Z and Bug/High landed, receipt
tidy:receipt:proposal:KAN-6. Sandbox KAN-5 on
tidy-sandbox-paul-20261220 cites KAN-4 at 92 percent, writes held.

Rovo TD-3: run 1 receipt proposal:TD-3:1797936732720, priority
Low; run 2 receipt proposal:TD-3:1797938505970, Low landed
2026-12-22T11:21:45.964Z, no duplicate comment.

Fresh site pilot, not a customer pilot: tidy-pilot-team-20261222,
newly created, manual backlog, George and Paul only, n=11 in
76.5 seconds, 10 approved, 1 rejected, header 11 decided today,
91 percent agreement, basis 10 of 11 approved as written.

Gallery: seven items, video first, then approval inbox,
contradiction flag, decision log, issue panel, mobile approval
inbox, freeze. The screenshots show seeded demo data; they are
seeded mock/demo frames, not live customer proof, and the mobile
frame is cropped.

## Benchmarks, canonical labels

Canonical set docs/BENCHMARKS.md. Held out and replication rows
are different scales; quote each only with its own label and n.

Replication rows, n=308: Kafka 31.8 to 40.3 percent, plus 8.5;
Flink 30.5 to 41.6 percent, plus 11.0; HBase 34.1 to 34.1
percent, 0.0 including zero; Hadoop 34.4 to 36.0 percent,
plus 1.6 including zero. Spark negative, 35.8 to 32.4 percent.

Held out rows: Kafka 200, 49.0 to 57.5 percent, plus 8.5
excluding zero; Flink 200, 51.5 to 62.5 percent, plus 11.0
excluding zero; Cassandra 200, plus 5.5 including zero; Hadoop
replication holdout 181 held out, 53.0 to 57.5 percent, plus 4.5
including zero. Seeded synthetic category 46.4 to 92.9 percent,
labelled synthetic.

## Limits and next

No customer pilot yet, 15 asks, zero replies. No adoption or
revenue. Impact modelled, not measured with a customer team.
Marketplace approval pending.

Kill rule: I will run the first customer pilot on a pre existing
backlog with a timed scorecard. If median review time passes two
minutes, overrides pass half of the first ten decisions, install
passes ten minutes, or measured saving falls under one minute per
issue, I will treat the impact model as falsified as stated and
cut the price or stay free until the loop earns it.
