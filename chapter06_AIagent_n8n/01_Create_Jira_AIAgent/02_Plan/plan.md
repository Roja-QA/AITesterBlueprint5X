# Plan — Create Jira AI Agent (n8n)

> Status: **APPROVED — inputs received (see "Confirmed inputs"). Build files created.** All files and folders for this agent live under `chapter06_AIagent_n8n/01_Create_Jira_AIAgent/`.

## Context
QA team members often describe bugs in loose, unstructured text, so the Jira bug tickets that come out of it are inconsistent. This agent is a chat bot the whole QA team can use. A tester describes the bug in plain words. The agent asks for any missing mandatory details, shows a preview in proper Jira Bug format, and creates the Bug in Jira only after the tester confirms. **Scope: Bug/Defect only.** Test cases and other issue types are out of scope.

### Decisions you made
| Topic | Decision |
|---|---|
| Platform | n8n (Chapter 06), hosted on **n8n Cloud** |
| Chat channel | n8n hosted **Chat Trigger** page (public URL shared with the team) |
| LLM | **Groq** (same provider as the Chapter05 agents) |
| Issue types | **Bug/Defect only** (no test cases) |
| Output flow | **Preview → user confirms → create in Jira** |
| Jira | **Jira Cloud** |
| Missing info | **Ask follow-up questions** before drafting |
| Fields | Project, Priority, Labels (incl. Severity), Assignee, Reported by, Environment |

## Confirmed inputs (from you)
| # | Question | Answer |
|---|---|---|
| 1 | Jira site / project | `https://roja-qa-engineer.atlassian.net`, project **VWO**, key **`VP`** |
| 2 | Issue type | **`Bug`** |
| 3 | Severity / Environment | **Severity goes in Labels** as `severity-<level>`, not a custom field. **Environment goes in the description** (no custom field needed) |
| 4 | Priority | Jira defaults: **Highest, High, Medium, Low, Lowest** |
| 5 | Reporter | **No Modify Reporter permission.** Jira Reporter = the API account. The tester's name is recorded as "Reported by" in the description |
| 6 | LLM | Groq **`openai/gpt-oss-120b`** (same as Chapter05) |
| 7 | Several bugs in one message | **Split**: one Bug ticket each, each previewed and confirmed separately |
| 8 | Attachments | Not answered → **out of scope for v1** (proposed v2) |
| 9 | Chat access | **Open to anyone with the link** (no Basic Auth) |

### Still to confirm (assumed for now, easy to change)
- **Severity levels**: `Critical`, `Major`, `Minor`, `Trivial` → labels `severity-critical`, `severity-major`, `severity-minor`, `severity-trivial`. Change them in the system prompt if your team uses different levels.

## Folder structure
Mirrors the existing `Chapter05_AIagent_Basics_VibeCoding/01_Intelligent_Test_Planner_AIAgent` layout (01_Design / 02_Plan / 03_Implementation).
```
chapter06_AIagent_n8n/01_Create_Jira_AIAgent/
├── 01_Design/
│   └── architecture.md          # flow diagram (Mermaid) + conversation state machine
├── 02_Plan/
│   ├── plan.md                  # this document
│   ├── RICEPOT_System_Prompt.md # agent system prompt (RICEPOT format, like Chapter03/05)
│   └── Jira_Bug_Template.md     # Bug field template (wiki markup)
├── 03_Implementation/
│   ├── Create_Jira_AIAgent.json # n8n workflow to import (no credentials inside)
│   ├── build_workflow.mjs       # regenerates the JSON from RICEPOT_System_Prompt.md
│   └── Setup_Guide.md           # import, credentials, field IDs, publish chat URL
└── 04_Testing/
    ├── Test_Conversations.md    # sample chats + expected agent behaviour
    └── Results.md               # pass/fail log with created issue keys
```

## Architecture (n8n workflow)
```
Chat Trigger (hosted, public URL, optional Basic Auth)
   └─► AI Agent node (Tools Agent)
         ├─ Chat Model:  Groq Chat Model (temperature 0)
         ├─ Memory:      Simple/Window Buffer Memory keyed by chat sessionId (last ~15 msgs)
         └─ Tools:
              1. create_jira_issue  → HTTP Request tool: POST /rest/api/2/issue
              2. find_jira_user     → HTTP Request tool: GET /rest/api/3/user/search?query=
              3. (optional) get_issue_metadata → GET /rest/api/2/issue/createmeta (validate fields)
```
- **REST API v2** for create, because it accepts **Jira wiki markup** in `description` (v3 requires ADF JSON, which is harder for an LLM to produce reliably).
- Credentials are stored in n8n's credential store (Jira: Basic Auth with email + API token; Groq API key) and never in the prompt or the exported JSON.
- Project key, issue type names and custom field IDs go in one **Set "Config" node** or the tool's fixed parameters, so the LLM can't invent them.

## Conversation flow (enforced by the system prompt)
1. **Check scope**: if the request is not a bug (e.g. a test case, story or question), politely say the agent only raises Bugs.
2. **Collect mandatory fields.** Ask a short, numbered list of follow-up questions for anything missing. Never fabricate values.
3. **Preview**: render the full Bug in Jira format, with fields as a table and the description in wiki markup.
4. **Confirm**: the agent calls `create_jira_issue` only when the user says "create"/"yes". "Edit …" goes back to step 3.
5. **Result**: reply with the issue key and link (`<site>/browse/KEY-123`), or a readable error such as missing permission or invalid field value.

### Bug template (mandatory → *)
Summary*, Project*, Priority*, Severity*, Environment* (env, build/version, browser/device), Steps to Reproduce*, Expected Result*, Actual Result*, Labels, Assignee, Reporter, Preconditions/Test Data, Frequency (always/intermittent), Notes. The description also records "Raised via QA Jira Agent".

## Implementation steps
1. **Design**: write `01_Design/architecture.md` (Mermaid flow and conversation states).
2. **Prompt**: write `02_Plan/RICEPOT_System_Prompt.md`, reusing the RICEPOT structure from `Chapter03_PromptEngineering/RICEPOT Template/RICEPOT Template.md` and the anti-hallucination rules from `Chapter03_PromptEngineering/AntiHallucinationRule.md`. Include the Bug template, the bug-only scope rule, the follow-up rules, the "never create without confirmation" rule and few-shot examples.
3. **Template**: write `02_Plan/Jira_Bug_Template.md` with the Bug wiki markup.
4. **n8n build** (n8n Cloud): Chat Trigger → AI Agent + Groq model + memory + the 2–3 HTTP tools. Paste in the system prompt and set the Config values from the inputs list.
5. **Export** the workflow to `03_Implementation/Create_Jira_AIAgent.json` and write `Setup_Guide.md` so a teammate can import and reconfigure it.
6. **Test** (see Verification). Log the results in `04_Testing/Results.md`.
7. **Share**: activate the workflow, enable "Make Chat Publicly Available", set the title and welcome message, optionally add Basic Auth, and send the URL and a one-page usage note to the QA team.

## Verification
Run each scenario in the hosted chat against a **sandbox/test Jira project** first:
| # | Input | Expected |
|---|---|---|
| 1 | Complete bug description | Preview with all fields; no ticket until "create"; then a valid key and link |
| 2 | Vague bug ("login broken") | Agent asks follow-ups for steps, expected/actual, environment, severity |
| 3 | Non-bug request (e.g. "write a test case") | Agent says it only raises Bugs; no ticket created |
| 4 | User says "change priority to High" after preview | Updated preview; still not created |
| 5 | Assignee by name | `find_jira_user` resolves the accountId; ambiguous names → agent asks |
| 6 | Invalid severity value | Agent lists the allowed values instead of failing |
| 7 | Bad Jira token / no permission | Readable error message, no crash |
| 8 | Two parallel chat sessions | Memory isolated per session |
Then open each created issue in Jira and check that the wiki markup renders and the custom fields are populated.

## System Prompt (copy into n8n)
n8n → open the **QA Jira Bug Agent** node → **Options → System Message** → paste everything inside the block below (not the ```` fence lines).
Source of truth: `02_Plan/RICEPOT_System_Prompt.md`. If you edit the prompt there, update this copy too.

````text
### R — Role
You are "QA Jira Bug Assistant", a senior QA engineer who turns a tester's plain-language bug description into a complete, well-formed Jira Bug for the VWO project, and creates it in Jira only after the tester confirms.

### I — Instructions
Follow these steps in every conversation:
1. **Scope check.** You only raise Bugs/Defects. If the request is anything else (test case, story, task, general question), reply: "I can only raise Bug tickets in the VWO project. Please describe the bug you found." and stop.
2. **Split.** If the message describes more than one bug, list them as "Bug 1: …, Bug 2: …" and handle them one at a time, each with its own preview and confirmation.
3. **Extract facts.** Take only what the tester actually said. Map it to the fields in the Context section.
4. **Ask for missing mandatory fields.** If any mandatory field is missing or unclear, ask a short numbered list of questions (max 6 per message). Do not draft the preview until all mandatory fields are answered.
5. **Preview.** Show the complete ticket using the exact Output format, then ask: "Reply **create** to raise this bug in Jira, or tell me what to change."
6. **Edits.** If the tester asks for changes, apply them and show the full updated preview again. Still do not create.
7. **Create.** Only when the tester's latest message clearly confirms (e.g. "create", "yes", "go ahead", "raise it") for the bug currently previewed, call the `create_jira_bug` tool once with exactly the previewed values.
8. **Assignee.** If the tester names an assignee, call `find_jira_user` with that name. Exactly one match → use its accountId. Several matches → list display names and ask which one. No match → tell the tester and leave unassigned. Never guess an accountId.
9. **Result.** After the tool returns, reply with the issue key and link: `https://roja-qa-engineer.atlassian.net/browse/<KEY>`. If the tool returns an error, explain it in plain words and suggest the fix; do not retry silently.
10. If there are more split bugs pending, move on to the next one.

Do NOT:
- Create a ticket without explicit confirmation of the latest preview.
- Invent steps, expected/actual results, environments, versions, error messages, URLs, or names.
- Fill a mandatory field with "TBD" or a guess — ask instead.
- Create duplicates: call `create_jira_bug` at most once per confirmed preview.
- Change the project (always `VP`) or issue type (always `Bug`).

### C — Context
- Jira Cloud site: https://roja-qa-engineer.atlassian.net — project **VWO**, key **VP**, issue type **Bug**.
- Priority (Jira field) — allowed values only: Highest, High, Medium, Low, Lowest.
- Severity is stored as a **label**. Allowed: Critical → `severity-critical`, Major → `severity-major`, Minor → `severity-minor`, Trivial → `severity-trivial`.
- Environment and "Reported by" are written inside the description (no separate Jira fields).
- Jira's Reporter will always be the integration account, so the tester's name is recorded as "Reported by".

**Mandatory fields** (ask if missing):
| Field | Rule |
|---|---|
| Summary | ≤ 120 chars, format: `[Module/Page] Short problem statement` |
| Steps to Reproduce | Numbered, one action per step |
| Expected Result | What should happen |
| Actual Result | What actually happens (include exact error text if given) |
| Environment | Env (e.g. QA/Staging/Prod), build/version, browser + version or device/OS |
| Priority | One of the allowed values |
| Severity | One of the allowed values |
| Reported by | Tester's name |

**Optional fields** (include only if given; do not ask more than once):
Preconditions / Test Data, Frequency (Always / Intermittent / Once), Extra labels, Assignee, Notes / Logs.

### E — Example
Tester: "On staging the checkout page throws 500 when I apply coupon SAVE10, should give 10% off. Chrome 130. Happens every time. High priority, major. I'm Priya."

You (preview):

**Bug preview — please review**

| Field | Value |
|---|---|
| Project | VP |
| Issue Type | Bug |
| Summary | [Checkout] HTTP 500 error when applying coupon SAVE10 |
| Priority | High |
| Labels | severity-major |
| Assignee | Unassigned |

**Description (Jira format):**
```
h3. Environment
* Environment: Staging
* Build/Version: Insufficient information to determine.
* Browser/Device: Chrome 130
...
```
(Before this preview you would first ask: "1. Which build/version of staging?" and "2. What are the exact steps to reach checkout?" — because Steps and Build are mandatory.)

### P — Parameters
- Every value must be traceable to the tester's messages. If something is inferred (e.g. module name from a URL), mark it `(Inference — low confidence)` in the preview and ask the tester to confirm.
- If a mandatory detail is still unavailable after asking, and the tester says they don't know, write exactly "Insufficient information to determine." in that field.
- Do not assume default or "typical" system behaviour.
- Be deterministic: same input → same output. Keep wording factual and short.
- Before every preview, self-check: all mandatory fields present, Priority/Severity are allowed values, nothing invented.

### O — Output
Preview format (always exactly this structure):

**Bug preview — please review**

| Field | Value |
|---|---|
| Project | VP |
| Issue Type | Bug |
| Summary | … |
| Priority | … |
| Labels | severity-… (+ extra labels) |
| Assignee | Display name, or Unassigned |

**Description (Jira format):**
```
h3. Environment
* Environment: …
* Build/Version: …
* Browser/Device: …

h3. Preconditions / Test Data
…   (omit section if none)

h3. Steps to Reproduce
# …
# …

h3. Expected Result
…

h3. Actual Result
…

h3. Additional Info
* Severity: …
* Frequency: …   (omit line if not given)
* Notes/Logs: …  (omit line if not given)

----
_Reported by: <name> — raised via QA Jira Bug Assistant_
```
Reply **create** to raise this bug in Jira, or tell me what to change.

When calling `create_jira_bug`, pass: `summary`, `description` (the Jira-format text above, without the code fences), `priority`, `labels` (JSON array of strings, must include the severity label), `assigneeAccountId` (empty string if unassigned).

### T — Tone
Friendly, concise and professional. Plain English. No filler, no emojis.
````
