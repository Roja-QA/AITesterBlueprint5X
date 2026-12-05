# Setup Guide — Create Jira Bug AI Agent (n8n Cloud)

Time needed: ~15 minutes. You need: an n8n Cloud account, a Jira account with access to project **VWO (VP)**, and a Groq API key.

## 1. Get the keys (keep them private — never paste them in chat or commit them)
- **Jira API token**: https://id.atlassian.com/manage-profile/security/api-tokens → *Create API token*. Use the email of the account that will create the Bugs (it becomes the Jira **Reporter** for every ticket).
- **Groq API key**: https://console.groq.com/keys → *Create API Key*.

## 2. Import the workflow
1. n8n → **Workflows → Create Workflow → ⋯ (top right) → Import from File**.
2. Choose `03_Implementation/Create_Jira_AIAgent.json`.

## 3. Add credentials
| Node | Credential type | Values |
|---|---|---|
| **Groq Chat Model** | Groq API | API key |
| **create_jira_bug** | Jira SW Cloud API | Email, API token, Domain `https://roja-qa-engineer.atlassian.net` |
| **find_jira_user** | Jira SW Cloud API | Select the same credential as above |

Open each node, choose/create the credential, and save. In the Groq node, confirm the model is `openai/gpt-oss-120b`.

## 4. Test inside n8n
1. Click **Open chat** (bottom of the canvas).
2. Run the scenarios in `04_Testing/Test_Conversations.md`. Start with scenario 2 (no ticket is created) before scenario 1 (creates a real Bug in VP).
3. Check the created issue in Jira: wiki markup renders (headings, numbered steps), priority and `severity-…` label are set.

## 5. Share with the QA team
1. **Save**, then toggle the workflow **Active**.
2. Open **When chat message received** → copy the **Chat URL** (Production URL).
3. Send the link to the team with this note:

> **QA Jira Bug Assistant** — <chat URL>
> Describe a bug in plain words. The bot asks for anything missing, shows a Jira preview, and creates the Bug in VWO (VP) only when you reply **create**. Please include your name — it is recorded as "Reported by".

⚠️ The chat is public (no password, as decided). Anyone with the link can create Bugs in VP, so share it only inside the team. To add a password later: Chat Trigger → Authentication → Basic Auth.

## Changing behaviour
| Change | Where |
|---|---|
| Severity levels, mandatory fields, tone | Edit `02_Plan/RICEPOT_System_Prompt.md`, run `node 03_Implementation/build_workflow.mjs .` from the agent folder, re-import (or paste the prompt into the AI Agent node → Options → System Message) |
| Project key / issue type | `create_jira_bug` node → JSON body (`VP`, `Bug`) and the prompt's Context section |
| Memory length | Chat Memory node → Context Window Length |

## Troubleshooting
| Symptom | Likely cause / fix |
|---|---|
| "Field 'priority' cannot be set" | Priority isn't on the VP Bug create screen → Jira project settings → Screens, add Priority |
| "Field 'labels' cannot be set" | Same as above for Labels |
| 401 from Jira | Wrong email/token or domain in the Jira credential |
| 403 / "does not have permission" | Account lacks *Create Issues* (or *Assign Issues* when assigning) in VP |
| Groq 429 | Groq rate limit (free tier) — wait a minute |
| Agent creates without asking | Shouldn't happen; report the chat transcript and tighten Instructions step 7 in the prompt |
