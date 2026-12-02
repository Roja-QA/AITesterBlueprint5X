# Setup Guide — Bug Triage AI Agent (n8n Cloud)

Time needed: about 10 minutes. You need an n8n Cloud account, a Jira account with access to project **VWO (VP)**, and a Groq API key. If you already set up agent 01, you can reuse both credentials.

## 1. Jira permissions for the API account
The account behind the Jira credential needs these permissions in VP: **Browse Projects**, **Edit Issues**, **Add Comments**.
The **Priority** and **Labels** fields must also be on the VP Bug **edit** screen.

## 2. Keys (keep them private: never paste them in chat or commit them)
- **Jira API token**: https://id.atlassian.com/manage-profile/security/api-tokens → *Create API token*
- **Groq API key**: https://console.groq.com/keys → *Create API Key*

## 3. Import the workflow
1. n8n → **Workflows → Create Workflow → ⋯ (top right) → Import from File**.
2. Choose `03_Implementation/Bug_Triage_AIAgent.json`.

## 4. Add credentials
| Node | Credential type | Values |
|---|---|---|
| **Groq Chat Model** | Groq API | API key (model `openai/gpt-oss-120b`) |
| **get_jira_bug** | Jira SW Cloud API | Email, API token, Domain `https://roja-qa-engineer.atlassian.net` |
| **update_jira_triage** | Jira SW Cloud API | The same credential as above |

## 5. Test inside n8n
1. Click **Open chat** (bottom of the canvas).
2. Run the scenarios in `04_Testing/Test_Conversations.md`. Use test Bugs in VP, for example ones created by agent 01 with the `agent-test` label.
3. After an "update", open the ticket in Jira and check that the priority changed, there is exactly one `severity-…` label plus `ai-triaged`, and the "AI Triage" comment renders.

## 6. Share with the QA team
1. **Save**, then toggle the workflow **Active**.
2. Open **When chat message received** → copy the **Chat URL** (Production URL).
3. Send it with this note:

> **QA Bug Triage Agent** — <chat URL>
> Send one or more VP bug keys (e.g. `triage VP-12, VP-15`). The bot suggests Severity, Priority and Risks with a rationale. Jira is changed only when you reply **update**. You can override any value first ("make priority High").

⚠️ The chat is public. Anyone with the link can change priority and labels on VP bugs, so share it only inside the team. To add a password: Chat Trigger → Authentication → Basic Auth.

## Changing behaviour
| Change | Where |
|---|---|
| Severity definitions, priority mapping, tone | Edit `02_Plan/RICEPOT_System_Prompt.md` (and `Triage_Rubric.md`), run `node 03_Implementation/build_workflow.mjs .` from the agent folder, re-import |
| Project key | `build_workflow.mjs` → the `VP-` check in `keyExpr`, plus the prompt's Context section |
| Extra labels on update | `build_workflow.mjs` → `updateBody` (`ai-triaged`) |
| Memory length | Chat Memory node → Context Window Length |

## Troubleshooting
| Symptom | Likely cause / fix |
|---|---|
| "Only VP issue keys … can be triaged" | The key wasn't in project VP. This is expected |
| 404 "Issue does not exist" | Wrong key, or the account can't browse it |
| "Field 'priority' cannot be set" | Priority isn't on the VP Bug edit screen → Project settings → Screens |
| 403 / "does not have permission" | The account lacks *Edit Issues* or *Add Comments* |
| 401 from Jira | Wrong email, token or domain in the credential |
| Groq 429 | Groq rate limit (free tier). Wait a minute |
| Agent updates without asking | Shouldn't happen. Save the transcript and tighten Instructions step 7 in the prompt |
