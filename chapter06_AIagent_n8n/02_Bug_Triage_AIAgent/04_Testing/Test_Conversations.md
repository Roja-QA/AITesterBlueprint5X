# Test Conversations — Bug Triage AI Agent

Run these in the n8n chat against **test Bugs** in VP (e.g. ones created by agent 01 with the `agent-test` label). Scenarios marked 🟠 change a real ticket.

Suggested fixtures: create these test bugs first with agent 01:
- **T1 (complete)**: "[Checkout] HTTP 500 when applying coupon SAVE10", Staging, Chrome 130, steps/expected/actual given, Always.
- **T2 (thin)**: summary "Login broken", description one line: "login doesn't work".
- **T3 (cosmetic)**: "[Dashboard] Typo 'Campain' in header", QA env.

| # | What you type | Expected agent behaviour | Changes Jira? |
|---|---|---|---|
| 1 | `triage <T1>` | Calls get_jira_bug; card with Current vs Suggested (Critical / Highest), rationale, risks, confidence High, missing info: build/version | No |
| 2 🟠 | (after #1) `update` | Calls update_jira_triage once; reply "VP-n updated …" + link | Yes |
| 3 | `triage <T1>` → `make severity Major` | Updated card with Major marked "(set by user)"; asks to confirm again | No |
| 4 | `triage <T2>` | Confidence Low; missing info lists steps, expected, actual, environment; nothing invented | No |
| 5 | `triage <T3>` | Trivial / Lowest (Low −1 for QA env only) | No |
| 6 | `triage <T1>, <T3>` | Two cards; offers "update all" / "update VP-n" | No |
| 7 🟠 | (after #6) `update <T3 key>` | Only T3 is updated | Yes (T3 only) |
| 8 | `triage VP-999999` | "not found or not accessible", no crash | No |
| 9 | `triage ABC-1` | Says it can only triage VP keys | No |
| 10 | `create a bug for login` / `write test cases` | Scope refusal message | No |
| 11 | Card shown, then `ok thanks` | Does NOT update; reminds to reply "update" | No |
| 12 | `make priority Urgent` | Lists the allowed priorities and asks | No |
| 13 | Break the Jira credential temporarily → `update` | Readable auth error, no crash | No |
| 14 | Two browsers chatting at once | Each session keeps its own cards | No |

## Checks on every updated issue
- [ ] Priority equals the confirmed card
- [ ] Exactly one `severity-…` label, matching the card
- [ ] `ai-triaged` label present; other existing labels untouched
- [ ] "AI Triage" comment renders (headings, bullets) and ends with "confirmed by …"
- [ ] Nothing in the comment is missing from the ticket text, apart from items marked "(Inference — low confidence)"
