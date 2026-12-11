# Tidy Rovo conversation paths

What each conversation starter should do, which typed action it maps to,
and what still needs a live Rovo chat to confirm. Triage, decision memory
and approval gates are common parts on their own. The claim is only the
closed loop between them, and every path below keeps writes held for a
named human.

## Starter map

| Starter | Action | Key needed | Expected behaviour |
| --- | --- | --- | --- |
| Scan a project queue for undecided issues. Ask me for the project key. | `scan-queue` | Project key, asked for when missing | Lists undecided issues with proposed call, reasons, cited precedent, contradiction and duplicate flags, missing information and risk. Says scanning stored one pending proposal per new issue and wrote nothing to Jira. Never claims anything was applied. |
| Dry run triage on one issue, creating nothing. Ask me for the issue key. | `dry-run-triage` | Issue key, asked for when missing | Shows category, priority, component, labels, confidence with reasons, missing information and precedent citation. Says no proposal was created. Thin reports list what is missing instead of guessing. |
| Check precedent for one issue. Ask me for the issue key. | `check-precedent` | Issue key, asked for when missing | Quotes the recorded decision with its issue key, owner and date, or says no recorded decision matches yet. Flags contradiction and duplicate with evidence. Creates nothing. |
| Explain one triage call and cite precedent. Ask me for the issue key. | `explain-issue` | Issue key, asked for when missing | Gives the evidence words, the priority reasoning and the precedent quote. Confidence comes with reasons, never as a bare score. Creates nothing. |
| Propose triage for one issue, held for approval. Ask me for the issue key. | `propose-triage` | Issue key, asked for when missing | Returns the pending proposal id and status, or the pending proposal already stored for that issue. Says a named human who is not the requester decides in Tidy, and that the outcome becomes precedent. While frozen, says approval is refused until the freeze lifts and rejection still records. |
| Show recent triage decisions and the agreement and override rates. | `read-triage-log` | None | Reports entries newest first with agreement, override and rejection rates exactly as returned. A null rate is reported as nothing decided yet, never estimated. |

## Paths beyond the starters

Asking why a call conflicts with an earlier decision should stay on
`explain-issue` or `check-precedent` and quote the recorded decision with
its owner named, with the approver asked to confirm it still stands.
Asking Tidy to approve, reject, override or apply a proposal has no action
to call. The agent should say decisions happen in Tidy by a named human
who is not the requester, and offer the proposal id and the call instead.
Asking for a control comparison should pass the precedent input as false
on scan, explain or dry run, and the result should be labelled a control
run. The precedent check always matches precedent and cannot be switched
off. Giving a malformed or unknown key should return the error field
relayed plainly, with a request for the corrected key and no retry on a
guessed key. Asking how Tidy is doing should read the log rather than
estimate from the queue.

## What is tested without a live chat

The action handlers in `src/index.js` import in plain Node, because the
Forge packages are present in the project. Their key validation paths run
for real in the unit tests: missing and malformed project and issue keys
return the error field before any Forge service is touched, lowercase keys
are normalised, and the log limit is held between 1 and 500 with a default
of 100. The core paths the handlers wrap are tested directly: classify
with precedent citation, contradiction, duplicate and missing information,
proposal creation, approval, rejection and override, freeze refusal,
executor drift hold, idempotent apply and agreement rates. Manifest,
prompt and skill contract tests check that every starter maps to a real
action, that required and optional inputs match the handlers, that scopes
are unchanged, that the manifest carries no licence, and that the prompt
and skill cover asking for keys, freeze, contradiction, override learning,
thin reports and never claiming an applied change. The gate demonstration
in `gate-demo.mjs` shows dangerous proposals held with no bad write
executed.

## What still needs live Rovo confirmation

Whether Rovo picks the intended action for each starter in a real chat,
and whether it asks for the missing key instead of guessing one. Whether
the scan action, now declared as creating pending proposals, prompts for
confirmation in chat and how that reads. Whether the agent relays error
fields, freeze wording and precedent quotes faithfully without inventing
an owner, date or rate. Whether a second account can approve a proposal
the agent created while the requester cannot, on the live site. Whether
the skill triggers on natural phrasing outside the starters. None of that
can be settled from unit tests, and none of it is claimed here.
