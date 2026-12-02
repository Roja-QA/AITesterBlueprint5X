# Architecture — Bug Triage AI Agent (n8n)

## Components
| n8n node | Type | Purpose |
|---|---|---|
| **When chat message received** | Chat Trigger (hosted chat, public) | Shared chat page; provides `chatInput` + `sessionId` |
| **QA Bug Triage Agent** | AI Agent (Tools Agent, max 10 iterations) | Runs the RICEPOT prompt; parses keys, fetches, triages, waits for "update" |
| **Groq Chat Model** | `openai/gpt-oss-120b`, temperature 0 | The LLM |
| **Chat Memory** | Window Buffer Memory (15 messages, keyed by `sessionId`) | Remembers the cards shown so "update" applies the right values |
| **get_jira_bug** | HTTP Request Tool → `GET /rest/api/2/issue/{key}` | Read-only fetch of summary, description, type, status, priority, labels |
| **update_jira_triage** | HTTP Request Tool → `PUT /rest/api/2/issue/{key}` | One atomic edit: priority, severity label swap, `ai-triaged` label, triage comment |

## Flow
```mermaid
flowchart LR
    U[QA user<br/>browser] -->|"triage VP-12"| CT[Chat Trigger<br/>hosted page]
    CT --> AG[AI Agent<br/>RICEPOT prompt + rubric]
    LLM[Groq Chat Model] -.-> AG
    MEM[Window Buffer Memory<br/>per sessionId] -.-> AG
    AG -.->|tool| GB[get_jira_bug<br/>GET /rest/api/2/issue/key]
    AG -.->|tool, only after 'update'| UT[update_jira_triage<br/>PUT /rest/api/2/issue/key]
    GB --> J[(Jira Cloud<br/>roja-qa-engineer · VP)]
    UT --> J
    AG -->|triage card / result| U
```

## Conversation states
```mermaid
stateDiagram-v2
    [*] --> ScopeCheck
    ScopeCheck --> Rejected: not a triage request
    ScopeCheck --> ParseKeys: VP keys given
    ParseKeys --> AskKey: no valid VP key
    AskKey --> ParseKeys
    ParseKeys --> Fetch
    Fetch --> Skipped: not found / not a Bug
    Fetch --> Analyse
    Analyse --> Card: Severity, Priority, Risks, Confidence
    Card --> Card: user overrides a value
    Card --> Update: user replies "update"
    Update --> Done: VP-n updated + link
    Update --> Card: Jira error → explain & fix
    Done --> [*]
    Skipped --> [*]
    Rejected --> [*]
```

## Update request (sent by `update_jira_triage`)
```json
{
  "fields": { "priority": { "name": "High" } },
  "update": {
    "labels": [
      { "remove": "severity-critical" }, { "remove": "severity-minor" }, { "remove": "severity-trivial" },
      { "add": "severity-major" }, { "add": "ai-triaged" }
    ],
    "comment": [ { "add": { "body": "h3. AI Triage ..." } } ]
  }
}
```

## Design decisions
- **Suggest → confirm → write.** The same safety pattern as agent 01: no Jira change until the user replies "update" to the latest card.
- **Only title + description drive the triage.** The current priority and labels are shown as "Current" for comparison, but they don't influence the suggestion.
- **Rubric in the prompt.** The severity definitions, default priority mapping and ±1 adjusters make results repeatable (temperature 0). Source: `02_Plan/Triage_Rubric.md`.
- **One atomic PUT** (not separate label/priority/comment calls), so a confirmation can't half-apply.
- **Guard rails in the tool expressions, not just the prompt.** The issue key must match `^VP-\d+$`, and severity and priority must be allowed values, or the tool throws a readable error. Old `severity-*` labels are removed, so a ticket always has exactly one.
- **`ai-triaged` label** makes AI-triaged bugs searchable (`labels = ai-triaged`).
- **REST API v2**: the description comes back as a wiki-markup string, and the comment is posted as wiki markup (v3 would need ADF JSON).
- **Credentials** live only in n8n's credential store (Jira Software Cloud API, Groq). The exported JSON contains no secrets.
- **Public chat, no auth** (same as 01). Anyone with the link can change priority and labels on VP bugs, so share the link only inside the team.
