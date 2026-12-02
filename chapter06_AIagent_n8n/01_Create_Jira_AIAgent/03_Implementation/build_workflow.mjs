// Builds the n8n workflow JSON, embedding the system prompt from RICEPOT_System_Prompt.md.
// Usage (from 01_Create_Jira_AIAgent): node 03_Implementation/build_workflow.mjs .
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const md = fs.readFileSync(path.join(root, '02_Plan/RICEPOT_System_Prompt.md'), 'utf8');
const m = md.match(/<!-- PROMPT START -->\r?\n([\s\S]*?)\r?\n<!-- PROMPT END -->/);
if (!m) throw new Error('Prompt markers not found');
const systemMessage = m[1].trim();
if (systemMessage.includes('{{')) throw new Error('Prompt must not contain {{ (n8n expression syntax)');

const JIRA = 'https://roja-qa-engineer.atlassian.net';

const createBody = `={{ JSON.stringify({ fields: Object.assign({
  project: { key: 'VP' },
  issuetype: { name: 'Bug' },
  summary: $fromAI('summary', 'Bug summary in the format [Module/Page] problem statement, max 120 characters', 'string'),
  description: $fromAI('description', 'Full Jira wiki markup description exactly as shown in the confirmed preview, without code fences', 'string'),
  priority: { name: $fromAI('priority', 'Exactly one of: Highest, High, Medium, Low, Lowest', 'string') },
  labels: [].concat($fromAI('labels', 'JSON array of label strings without spaces. Must include exactly one severity label: severity-critical, severity-major, severity-minor or severity-trivial', 'json'))
}, (a => a ? { assignee: { accountId: a } } : {})($fromAI('assigneeAccountId', 'Jira accountId returned by find_jira_user, or an empty string if unassigned', 'string'))) }) }}`;

const workflow = {
  name: 'Create Jira Bug AI Agent (VWO - VP)',
  nodes: [
    {
      id: 'b1f0c001-0000-4000-8000-000000000001',
      name: 'When chat message received',
      type: '@n8n/n8n-nodes-langchain.chatTrigger',
      typeVersion: 1.1,
      position: [0, 0],
      webhookId: 'b1f0c001-0000-4000-8000-0000000000aa',
      parameters: {
        public: true,
        initialMessages: 'Hi! I am the QA Jira Bug Assistant for the VWO project.\nDescribe the bug you found (what you did, what you expected, what happened, environment). I will ask for anything missing, show you a preview, and create the Bug in Jira only when you reply "create".',
        options: {
          title: 'QA Jira Bug Assistant',
          subtitle: 'Raise well-formed Bugs in the VWO (VP) Jira project',
          inputPlaceholder: 'Describe the bug...',
        },
      },
    },
    {
      id: 'b1f0c001-0000-4000-8000-000000000002',
      name: 'QA Jira Bug Agent',
      type: '@n8n/n8n-nodes-langchain.agent',
      typeVersion: 1.7,
      position: [300, 0],
      parameters: { options: { systemMessage, maxIterations: 10 } },
    },
    {
      id: 'b1f0c001-0000-4000-8000-000000000003',
      name: 'Groq Chat Model',
      type: '@n8n/n8n-nodes-langchain.lmChatGroq',
      typeVersion: 1,
      position: [160, 260],
      parameters: { model: 'openai/gpt-oss-120b', options: { temperature: 0 } },
    },
    {
      id: 'b1f0c001-0000-4000-8000-000000000004',
      name: 'Chat Memory',
      type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
      typeVersion: 1.3,
      position: [320, 260],
      parameters: { contextWindowLength: 15 },
    },
    {
      id: 'b1f0c001-0000-4000-8000-000000000005',
      name: 'create_jira_bug',
      type: 'n8n-nodes-base.httpRequestTool',
      typeVersion: 4.2,
      position: [480, 260],
      parameters: {
        toolDescription: 'Creates ONE Bug in the VWO Jira project (key VP). Call ONLY after the tester has explicitly confirmed the latest preview with "create" (or yes/go ahead). Returns the new issue key.',
        method: 'POST',
        url: `${JIRA}/rest/api/2/issue`,
        authentication: 'predefinedCredentialType',
        nodeCredentialType: 'jiraSoftwareCloudApi',
        sendBody: true,
        specifyBody: 'json',
        jsonBody: createBody,
        options: {},
      },
    },
    {
      id: 'b1f0c001-0000-4000-8000-000000000006',
      name: 'find_jira_user',
      type: 'n8n-nodes-base.httpRequestTool',
      typeVersion: 4.2,
      position: [640, 260],
      parameters: {
        toolDescription: 'Searches Jira users by name or email to find the accountId of the assignee the tester named. Returns a list of users with accountId and displayName.',
        method: 'GET',
        url: `${JIRA}/rest/api/3/user/search`,
        authentication: 'predefinedCredentialType',
        nodeCredentialType: 'jiraSoftwareCloudApi',
        sendQuery: true,
        queryParameters: {
          parameters: [
            { name: 'query', value: "={{ $fromAI('name', 'Name or email of the person the tester wants to assign the bug to', 'string') }}" },
            { name: 'maxResults', value: '10' },
          ],
        },
        options: {},
      },
    },
  ],
  connections: {
    'When chat message received': { main: [[{ node: 'QA Jira Bug Agent', type: 'main', index: 0 }]] },
    'Groq Chat Model': { ai_languageModel: [[{ node: 'QA Jira Bug Agent', type: 'ai_languageModel', index: 0 }]] },
    'Chat Memory': { ai_memory: [[{ node: 'QA Jira Bug Agent', type: 'ai_memory', index: 0 }]] },
    create_jira_bug: { ai_tool: [[{ node: 'QA Jira Bug Agent', type: 'ai_tool', index: 0 }]] },
    find_jira_user: { ai_tool: [[{ node: 'QA Jira Bug Agent', type: 'ai_tool', index: 0 }]] },
  },
  settings: { executionOrder: 'v1' },
  pinData: {},
};

const out = path.join(root, '03_Implementation/Create_Jira_AIAgent.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(workflow, null, 2) + '\n');
console.log('Wrote', out, `(${systemMessage.length} chars of system prompt)`);
