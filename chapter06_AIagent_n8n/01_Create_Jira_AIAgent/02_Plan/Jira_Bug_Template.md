# Jira Bug Template — VWO project (VP)

The agent produces every Bug in this shape. Jira fields are set through the REST API v2; the description uses **Jira wiki markup**.

## Jira fields
| Jira field | Source | Rule | Mandatory |
|---|---|---|---|
| Project | fixed | `VP` | ✔ (fixed) |
| Issue Type | fixed | `Bug` | ✔ (fixed) |
| Summary | tester | `[Module/Page] Short problem statement`, ≤ 120 chars | ✔ |
| Priority | tester | Highest / High / Medium / Low / Lowest | ✔ |
| Labels | tester | Must contain one severity label (below) + any extra labels | ✔ |
| Assignee | tester (optional) | Resolved to accountId via user search; otherwise Unassigned | – |
| Reporter | automatic | Always the integration (API token) account | – |
| Description | agent | Wiki markup below | ✔ |

### Severity → label
| Severity | Label |
|---|---|
| Critical | `severity-critical` |
| Major | `severity-major` |
| Minor | `severity-minor` |
| Trivial | `severity-trivial` |

> These four levels are an assumption to confirm with the team. If you change them, update the system prompt too.

## Description (wiki markup)
```
h3. Environment
* Environment: {QA | Staging | Prod | …}
* Build/Version: {build}
* Browser/Device: {browser + version / device + OS}

h3. Preconditions / Test Data
{optional — omit section if none}

h3. Steps to Reproduce
# {step 1}
# {step 2}
# {step 3}

h3. Expected Result
{expected}

h3. Actual Result
{actual, include exact error text}

h3. Additional Info
* Severity: {Critical | Major | Minor | Trivial}
* Frequency: {Always | Intermittent | Once}   (optional)
* Notes/Logs: {…}                              (optional)

----
_Reported by: {tester name} — raised via QA Jira Bug Assistant_
```

## Example API payload (`POST /rest/api/2/issue`)
```json
{
  "fields": {
    "project":   { "key": "VP" },
    "issuetype": { "name": "Bug" },
    "summary":   "[Checkout] HTTP 500 error when applying coupon SAVE10",
    "priority":  { "name": "High" },
    "labels":    ["severity-major"],
    "description": "h3. Environment\n* Environment: Staging\n..."
  }
}
```
`assignee: { "accountId": "…" }` is added only when an assignee was resolved.
