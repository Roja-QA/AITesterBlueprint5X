// Builds the n8n workflow JSON, embedding the system prompt from RICEPOT_System_Prompt.md.
// Usage (from 02_Bug_Triage_AIAgent): node 03_Implementation/build_workflow.mjs .
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root) throw new Error('Usage: node 03_Implementation/build_workflow.mjs <agent folder>');
const md = fs.readFileSync(path.join(root, '02_Plan/RICEPOT_System_Prompt.md'), 'utf8');
const m = md.match(/<!-- PROMPT START -->\r?\n([\s\S]*?)\r?\n<!-- PROMPT END -->/);
if (!m) throw new Error('Prompt markers not found');
const systemMessage = m[1].trim();
if (systemMessage.includes('{{')) throw new Error('Prompt must not contain {{ (n8n expression syntax)');

const JIRA = 'https://roja-qa-engineer.atlassian.net';

// Issue key from the LLM, normalised and restricted to project VP.
const keyExpr = `(k => { k = String(k).trim().toUpperCase(); if (!/^VP-\\d+$/.test(k)) throw new Error('Only VP issue keys (e.g. VP-12) can be triaged. Got: ' + k); return k; })($fromAI('issueKey', 'Jira issue key in project VP, e.g. VP-12', 'string'))`;

const getUrl = `={{ '${JIRA}/rest/api/2/issue/' + ${keyExpr} }}`;
const updateUrl = getUrl;

// One atomic edit: set priority, replace the severity label, tag ai-triaged, add the triage comment.
const updateBody = `={{ (() => {
  const SEV = ['critical', 'major', 'minor', 'trivial'];
  const PRI = ['Highest', 'High', 'Medium', 'Low', 'Lowest'];
  const sev = String($fromAI('severity', 'Suggested severity, exactly one of: critical, major, minor, trivial (lower case)', 'string')).trim().toLowerCase();
  const pri = String($fromAI('priority', 'Suggested priority, exactly one of: Highest, High, Medium, Low, Lowest', 'string')).trim();
  if (!SEV.includes(sev)) throw new Error('Invalid severity: ' + sev + '. Allowed: ' + SEV.join(', '));
  if (!PRI.includes(pri)) throw new Error('Invalid priority: ' + pri + '. Allowed: ' + PRI.join(', '));
  return JSON.stringify({
    fields: { priority: { name: pri } },
    update: {
      labels: SEV.filter(s => s !== sev).map(s => ({ remove: 'severity-' + s })).concat([{ add: 'severity-' + sev }, { add: 'ai-triaged' }]),
      comment: [{ add: { body: $fromAI('comment', 'Triage comment in Jira wiki markup, exactly as defined in the Output section, without code fences', 'string') } }]
    }
  });
})() }}`;

const workflow = {
  name: 'Bug Triage AI Agent (VWO - VP)',
  nodes: [
    {
      id: 'b2f0c002-0000-4000-8000-000000000001',
      name: 'When chat message received',
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      typeVersion: 1.1,
      position: [0, 0],
      webhookId: 'b2f0c002-0000-4000-8000-0000000000aa',
      parameters: {
        public: true,
        initialMessages: 'Hi! I am the QA Bug Triage Agent for the VWO project.\nSend me one or more Bug keys (e.g. "triage VP-12, VP-15"). I will read each ticket and suggest Severity, Priority and Risks. Jira is updated only when you reply "update". Tell me your name if you want it on the triage comment.',
        options: {
          title: 'QA Bug Triage Agent',
          subtitle: 'Suggest Severity, Priority and Risks for VWO (VP) Bugs',
          inputPlaceholder: 'e.g. triage VP-12',
        },
      },
    },
    {
      id: 'b2f0c002-0000-4000-8000-000000000002',
      name: 'QA Bug Triage Agent',
      type: '@n8n/n8n-nodes-langchain.agent',
      typeVersion: 1.7,
      position: [300, 0],
      parameters: { options: { systemMessage, maxIterations: 10 } },
    },
    {
      id: 'b2f0c002-0000-4000-8000-000000000003',
      name: 'Groq Chat Model',
      type: '@n8n/n8n-nodes-langchain.lmChatGroq',
      typeVersion: 1,
      position: [160, 260],
      parameters: { model: 'openai/gpt-oss-120b', options: { temperature: 0 } },
    },
    {
      id: 'b2f0c002-0000-4000-8000-000000000004',
      name: 'Chat Memory',
      type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
      typeVersion: 1.3,
      position: [320, 260],
      parameters: { contextWindowLength: 15 },
    },
    {
      id: 'b2f0c002-0000-4000-8000-000000000005',
      name: 'get_jira_bug',
      type: 'n8n-nodes-base.httpRequestTool',
      typeVersion: 4.2,
      position: [480, 260],
      parameters: {
        toolDescription: 'Fetches ONE Jira issue from project VP by key (read-only). Returns summary, description (wiki markup), issue type, status, current priority, labels, reporter and created date.',
        method: 'GET',
        url: getUrl,
        authentication: 'predefinedCredentialType',
        nodeCredentialType: 'jiraSoftwareCloudApi',
        sendQuery: true,
        queryParameters: {
          parameters: [
            { name: 'fields', value: 'summary,description,issuetype,status,priority,labels,reporter,created' },
          ],
        },
        options: {},
      },
    },
    {
      id: 'b2f0c002-0000-4000-8000-000000000006',
      name: 'update_jira_triage',
      type: 'n8n-nodes-base.httpRequestTool',
      typeVersion: 4.2,
      position: [640, 260],
      parameters: {
        toolDescription: 'Applies the triage to ONE VP Bug: sets Priority, replaces the severity-* label, adds the ai-triaged label and posts the triage comment. Call ONLY after the user has explicitly confirmed the latest triage card with "update". An empty response means success.',
        method: 'PUT',
        url: updateUrl,
        authentication: 'predefinedCredentialType',
        nodeCredentialType: 'jiraSoftwareCloudApi',
        sendBody: true,
        specifyBody: 'json',
        jsonBody: updateBody,
        options: {},
      },
    },
  ],
  connections: {
    'When chat message received': { main: [[{ node: 'QA Bug Triage Agent', type: 'main', index: 0 }]] },
    'Groq Chat Model': { ai_languageModel: [[{ node: 'QA Bug Triage Agent', type: 'ai_languageModel', index: 0 }]] },
    'Chat Memory': { ai_memory: [[{ node: 'QA Bug Triage Agent', type: 'ai_memory', index: 0 }]] },
    get_jira_bug: { ai_tool: [[{ node: 'QA Bug Triage Agent', type: 'ai_tool', index: 0 }]] },
    update_jira_triage: { ai_tool: [[{ node: 'QA Bug Triage Agent', type: 'ai_tool', index: 0 }]] },
  },
  settings: { executionOrder: 'v1' },
  pinData: {},
};

const out = path.join(root, '03_Implementation/Bug_Triage_AIAgent.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(workflow, null, 2) + '\n');
console.log('Wrote', out, `(${systemMessage.length} chars of system prompt)`);
