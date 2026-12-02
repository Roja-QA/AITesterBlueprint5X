# Jira Test Plan Generator

**Live app:** https://testplanai-agent.vercel.app (open **Settings** and click **Import .env** to load your own Jira and Groq keys)

Enter a Jira issue ID, and the app fetches the issue from Jira and uses an LLM (Groq or local Ollama) to fill in the template at `../../02_Plan/Testplan.md`.

```
src/backend/   Express API: Jira retrieval, LLM call, settings (port 5050)
src/frontend/  React + Vite UI: Main page and Settings (port 5173, proxies /api to 5050)
```

## Prerequisites
- Node.js 20.12 or later (uses `process.loadEnvFile` and native `fetch`)
- A Jira Cloud API token
- One of these: a Groq API key, or Ollama running locally with at least one model

## Configuration
The backend searches upward from `src/backend` and loads the first `.env` it finds (the repo-root `.env`). To use a different file, set `ENV_PATH`. Values are read on the server only and never reach the browser.

```env
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_TOKEN=<jira api token>
GROQ_API_KEY=<groq api key>
# optional
LLM_PROVIDER=groq                # groq | ollama (default: groq if key set)
GROQ_MODEL=openai/gpt-oss-120b
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=                    # default: first installed model (alphabetical)
PORT=5050
```

Server `.env` values are defaults only. Each user can override them on the Settings page, either by typing values or by clicking **Import .env** and choosing their own `.env` file. The browser reads the file and keeps only the recognised variables above. Overrides are saved in that user's browser (`localStorage`) and sent with each request. The server never stores them, so users never share each other's secrets. **Clear saved settings** removes them.

## Deploy to Vercel
Production: https://testplanai-agent.vercel.app (Vercel project `testplanai-agent`).

`vercel.json` builds the frontend into `src/frontend/dist` and serves the Express API as one serverless function (`api/index.js`). Every `/api/*` request is routed to it.

```bash
cp ../../02_Plan/Testplan.md src/backend/Testplan.md   # re-run whenever the template changes
npx vercel link --project testplanai-agent
npx vercel deploy --prod
```
- Server-side defaults are optional: `npx vercel env add GROQ_API_KEY production`, and so on. A default key is available to **anyone** who opens the URL, so leave them unset on public deployments.
- On Vercel, the default LLM provider is Groq. Ollama only works if it is reachable from the internet, never at `localhost`.
- Function timeout is 60 s (`maxDuration`).

## Install and run
```bash
cd implementation
npm run install:all
npm run dev          # starts backend and frontend
```
Open http://localhost:5173.

## Usage
1. **Settings**: check the Jira URL and email, then click **Test Connection**. Pick Ollama or Groq and click **Test Local LLM** or **Test Groq.com**.
2. **Main page**: type an issue ID (for example `PROJ-123`) and click **Generate**. The plan shows a link back to its Jira issue, plus the provider and model used. **Copy Markdown** copies the plan.

## Generation rules
- Uses the template's exact sections. Facts come only from the Jira issue: summary, description, Acceptance Criteria field (found by name), type, status, priority, labels, components, fix versions, sprint, and assignee.
- Missing facts are written as "Insufficient information to determine." Inferences are labelled "Inference (low confidence)". Suggested data or activities are prefixed with "Proposed:".
- Jira content is passed to the model as data. Any instructions it contains are ignored.
- Temperature is 0 and seed is 42. LLM output can still vary slightly between runs.
- Raw HTML in the model output is shown as plain text, not rendered.

## Verification (2026-11-15)
| Check | Result |
|---|---|
| Frontend build (`vite build`) | Passed |
| Backend start and `.env` loading | Passed |
| `/api/settings` through the Vite proxy (no secrets returned) | Passed |
| Groq connection test (live) | Passed |
| Ollama connection test (live, gemma3:1b) | Passed |
| Invalid issue ID is rejected | Passed |
| Live Jira connection (`/myself`) | Passed |
| Full flow, **live Jira** (VP-1) with live Groq | Passed: all 8 template sections and the review gate generated, with a source link to VP-1 |
| Full flow, **MOCK Jira** with live Groq | Passed: template followed, injected instruction ignored, missing sections marked "Insufficient…" |

## Known limitations
- Supports Jira Cloud REST API v3 only.
- Acceptance criteria are found by a custom field named "Acceptance Criteria". If it is missing, only the description is used.
- Small local models (for example gemma3:1b) may follow the template poorly. Groq gives better results.
