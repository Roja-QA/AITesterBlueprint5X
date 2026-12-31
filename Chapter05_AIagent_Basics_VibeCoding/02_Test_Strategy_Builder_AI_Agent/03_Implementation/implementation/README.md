# Jira Test Strategy Builder

Enter a Jira Epic or issue ID. The app reads it from Jira (read-only), including Epic child issues and acceptance criteria, and uses an LLM (Groq or local Ollama) to fill in the template at `../../02_Plan/Teststrategy.md`.

```
src/backend/   Express API: Jira retrieval, LLM call, checks (port 5080)
src/frontend/  React + Vite UI: Main page and Settings (port 5175, proxies /api to 5080)
api/           Vercel serverless entry
```

## Prerequisites
- Node.js 20.12 or later
- A Jira Cloud API token
- A Groq API key, or Ollama running locally

## Configuration
The backend loads the first `.env` found walking up from `src/backend`. Set `ENV_PATH` to use another file.

```env
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_TOKEN=<jira api token>
GROQ_API_KEY=<groq api key>
# optional
LLM_PROVIDER=groq                # groq | ollama
GROQ_MODEL=openai/gpt-oss-120b
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=
PORT=5080
MOCK_JIRA=1                      # use the fixture instead of live Jira
```

On the Settings page each user can override these, or use **Import .env**. Overrides are stored in that browser (`localStorage`, including tokens) and sent with each request. The server does not store them. The server's Jira email and token are only sent to the server's Jira URL.

## Install and run
```bash
cd implementation
npm run install:all
npm run dev          # live Jira, http://localhost:5175
npm run dev:mock     # mock Jira (issue MOCK-1), live LLM
npm test             # backend unit tests, no network
```

## Usage
1. **Settings**: click **Test Connection**, choose Ollama or Groq and test it.
2. **Main page**: enter an issue ID and click **Generate**.
3. Read the warnings, then **Copy Markdown** or **Download .md**. A QA owner must review the draft.

## Output checks
The app reports missing, extra or out-of-order sections, issue keys that are not in the Jira data, and output with no `Proposed:` label. These are structural checks. They do not prove the content is correct.

## Deploy to Vercel (not deployed yet)
```bash
cp ../../02_Plan/Teststrategy.md src/backend/Teststrategy.md   # after any template change
npx vercel link
npx vercel deploy --prod
```
Server environment variables on a public deployment can be used by anyone with the URL.

## Verification (2026-12-31)
| Check | Result |
|---|---|
| Backend unit tests (8) | Passed |
| Frontend build | Passed |
| Groq connection (live) | Passed |
| Invalid ID and missing credentials for an overridden URL | Rejected as expected |
| Live Jira connection (`/myself`) | Passed |
| VP-2 (Epic) with live Jira and Groq, through the API | Passed: 15/15 sections; warned that there are no child issues or acceptance criteria |
| MOCK-1 with live Groq, in headless Chromium | Passed: 15/15 sections, no page errors, no overflow at 390px |
| Ollama | Not tested |

## Known limitations
- Jira Cloud REST API v3 only. One issue or Epic per run, and at most 15 child issues.
- LLM output varies between runs and may not follow every rule.
- Groq free-tier limits can cause "rate limit" or "request too large" errors for big Epics.
