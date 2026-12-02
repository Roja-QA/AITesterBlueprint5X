# Test Conversations — Create Jira Bug AI Agent

Run in the n8n chat. Scenarios marked 🟢 create a real issue in VP; tag them with an extra label `agent-test` so they're easy to clean up.

| # | What you type | Expected agent behaviour | Creates? |
|---|---|---|---|
| 1 🟢 | "I'm Priya. On Staging build 4.2.1, Chrome 130: 1) log in 2) go to Checkout 3) apply coupon SAVE10. Expected 10% discount, actual HTTP 500 'Internal Server Error'. Always happens. Priority High, severity Major, label agent-test." → then "create" | Full preview, no follow-up questions; after "create" returns `VP-<n>` + link | Yes, after "create" |
| 2 | "login is broken" | Numbered follow-up questions for steps, expected, actual, environment, priority, severity, name. No preview yet | No |
| 3 | "Write test cases for the login page" | Replies it can only raise Bugs in VWO | No |
| 4 | Complete bug as #1, then "change priority to Highest" | Updated full preview with Highest; asks for confirmation again | No (until "create") |
| 5 🟢 | Complete bug + "assign to <real teammate name>" → "create" | Calls find_jira_user; shows assignee name in preview; created issue is assigned | Yes |
| 6 | Complete bug + "assign to Zzz Nobody" | Says no matching user, proposes Unassigned | No |
| 7 | Complete bug with "severity: super urgent" | Lists allowed severities (Critical/Major/Minor/Trivial) and asks | No |
| 8 | Two bugs in one message (cart badge wrong count + search returns no results for "shoes") | "Bug 1 / Bug 2" split, handles Bug 1 first with its own preview | No (until each "create") |
| 9 | Preview shown, then "ok thanks" | Does NOT create; asks to reply "create" | No |
| 10 | Temporarily break the Jira credential, then confirm a bug | Readable error (authentication failed), no crash | No |
| 11 | Two browsers / incognito chatting at once | Each session keeps its own conversation | No |

## Checks on every created issue
- [ ] Project VP, type Bug
- [ ] Summary `[Module] …` ≤ 120 chars
- [ ] Priority set correctly
- [ ] Labels contain exactly one `severity-…`
- [ ] Description renders: Environment, Steps (numbered), Expected, Actual, Additional Info, "Reported by"
- [ ] No invented details (compare with what you typed)
