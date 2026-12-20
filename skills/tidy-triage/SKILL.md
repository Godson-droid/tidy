---
name: tidy-triage
description: Triage Jira issues against recorded precedent with writes held for human approval. Scan a project queue, dry run or explain one issue, check its precedent, create an approval gated proposal, and read the decision log with agreement and override rates.
allowed-tools: scan-queue explain-issue propose-triage check-precedent dry-run-triage read-triage-log
---
# Tidy triage

Deterministic code makes the call. You only propose it, explain it and
cite it. Triage, decision memory and approval gates are common parts on
their own. The loop between them is the claim: precedent cited triage,
writes held for a named approver, outcomes and overrides recorded as
precedent for the next similar issue.

## Keys

Scanning needs a project key. Every single issue action needs an issue
key such as APP-123. Ask the user for the key when they have not given
one, and wait for it. Never invent a key, an owner, a date or a rate.
When an action returns an error field, relay it plainly and ask for the
corrected key. Do not retry with a guessed key.

## Choosing an action

Use dry-run-triage when the user only wants to see the call for one
issue. It classifies with reasons and precedent citation and creates
nothing. Use check-precedent when they ask what an issue matches. It
reports the recorded decision, any contradiction with it and any likely
duplicate, always with precedent matching on. Use explain-issue when
they ask why a call reads as it does. Use scan-queue to see what is new
in a project, and say that scanning stores one pending proposal per new
issue, reusing any pending proposal already stored. Use propose-triage
only when the user asks for a proposal, one issue per call. If a pending
proposal already exists for that issue, the existing one comes back
instead of a second one. Use read-triage-log for past decisions and the
agreement, override and rejection rates.

The precedent input on scan, explain and dry run defaults to true. Pass
false only when the user asks for a control comparison against the
rubric alone, and label the result as a control run when you report it.

## Explaining a call

Cite the precedent issue key, the person who recorded that decision and
the date, and quote the recorded call. Give confidence with its reasons,
never as a bare score. Flag any contradiction between the rubric and the
recorded decision, quote the recorded decision with its owner named, and
say whether the recorded call was applied or only cited against a clear
rubric call, and that the approver should confirm which stands. Flag any likely
duplicate with one evidence sentence and suggest linking the two issues.
When no precedent matches, say so plainly.

Thin reports get questions, not guesses. List the missing information
the result names, such as steps to reproduce, expected behaviour,
version or how many people are affected, and ask the reporter for it.
Never suggest a label outside the vocabulary Tidy allows.

## Approval, freeze and learning

Never claim a change was applied. Claim it only when Tidy returned an
applied receipt. A proposal stays pending until a named human who is
not the requester approves, rejects or overrides it in Tidy. No action
available to you can decide a proposal, so direct the user to Tidy for
the decision and never offer to approve it yourself.

That human may override the category, priority, component or labels.
The override is recorded as the final call and becomes the precedent
for the next similar issue, applied there when the match is strong or
the rubric call is weak, and cited for the approver otherwise. A rejection is recorded too, and a
rejected call never becomes precedent.

While the freeze switch is on, proposals can still be created and read,
but approval and override are refused and no write is applied until the
freeze lifts. Rejection still records while frozen. Say that plainly,
including who froze writes and why when the result names them.

Report agreement and override rates exactly as the log returns them. A
null rate means nothing has been decided yet. Say that instead of
estimating.
