# Architecture — Create Jira Bug AI Agent (n8n)

## Components
| n8n node | Type | Purpose |
|---|---|---|
| **When chat message received** | Chat Trigger (hosted chat, public) | Shared chat page for the QA team; provides `chatInput` + `sessionId` |
| **QA Jira Bug Agent** | AI Agent (Tools Agent) | Runs the RICEPOT system prompt; decides when to ask, preview or call tools |
| **Groq Chat Model** | `openai/gpt-oss-120b`, temperature 0 | The LLM |
| **Chat Memory** | Window Buffer Memory (15 messages, keyed by `sessionId`) | Remembers the conversation per tester/browser session |
| **create_jira_bug** | HTTP Request Tool → `POST /rest/api/2/issue` | Creates the Bug in project `VP` (project + issue type are hard-coded) |
| **find_jira_user** | HTTP Request Tool → `GET /rest/api/3/user/search` | Resolves an assignee name to a Jira accountId |

## Flow
```mermaid
flowchart LR
    U[QA tester<br/>browser] -->|message| CT[Chat Trigger<br/>hosted page]
    CT --> AG[AI Agent<br/>RICEPOT prompt]
    LLM[Groq Chat Model] -.-> AG
    MEM[Window Buffer Memory<br/>per sessionId] -.-> AG
    AG -.->|tool| FU[find_jira_user<br/>GET /rest/api/3/user/search]
    AG -.->|tool, only after 'create'| CJ[create_jira_bug<br/>POST /rest/api/2/issue]
    FU --> J[(Jira Cloud<br/>roja-qa-engineer)]
    CJ --> J
    AG -->|reply| U
```

## Conversation states
```mermaid
stateDiagram-v2
    [*] --> ScopeCheck
    ScopeCheck --> Rejected: not a bug
    ScopeCheck --> Split: one or more bugs
    Split --> Gather
    Gather --> Gather: mandatory field missing → ask
    Gather --> Preview: all mandatory fields present
    Preview --> Preview: tester requests edit
    Preview --> Create: tester confirms "create"
    Create --> Done: issue key + link
    Create --> Preview: Jira error → explain & fix
    Done --> Split: next pending bug
    Done --> [*]
    Rejected --> [*]
```

## Design decisions
- **REST API v2** for create: accepts wiki-markup `description` as a string (v3 needs ADF JSON).
- **Project `VP` and issue type `Bug` are hard-coded in the tool**, not chosen by the LLM.
- **Severity → label**, **Environment / Reported by → description**: no custom fields needed.
- **Reporter** = API account (no Modify Reporter permission); the tester's name is kept in the description.
- **Credentials** live only in n8n's credential store (Jira Software Cloud API, Groq). The exported workflow JSON contains no secrets.
- **Public chat, no auth** (as requested). Anyone with the link can create Bugs in VP, so share the link only inside the team.
