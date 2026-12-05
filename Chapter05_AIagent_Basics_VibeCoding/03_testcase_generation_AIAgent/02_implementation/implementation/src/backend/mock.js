// Starts the backend with mocked Jira data (fixtures/MOCK-*.json). Results are flagged "mocked" in the UI.
process.env.MOCK_JIRA = '1';
const { startServer } = await import('./server.js');
startServer();
