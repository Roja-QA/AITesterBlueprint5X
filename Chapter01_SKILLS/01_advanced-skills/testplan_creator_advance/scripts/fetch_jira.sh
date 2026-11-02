#!/usr/bin/env bash
# Fetch a Jira issue as JSON. Usage: ./fetch_jira.sh <ISSUE-KEY>
# Requires JIRA_BASE_URL, JIRA_EMAIL, and JIRA_TOKEN environment variables.
set -euo pipefail

KEY="${1:?Usage: fetch_jira.sh <ISSUE-KEY>}"
: "${JIRA_BASE_URL:?Set JIRA_BASE_URL to your Jira site URL}"
: "${JIRA_EMAIL:?Set JIRA_EMAIL to your Atlassian account email}"
: "${JIRA_TOKEN:?Set JIRA_TOKEN to your Atlassian API token}"

if ! command -v curl >/dev/null 2>&1; then
  printf 'Error: curl is required but was not found in PATH.\n' >&2
  exit 1
fi

if ! command -v jq >/dev/null 2>&1; then
  printf 'Error: jq is required but was not found in PATH.\n' >&2
  exit 1
fi

if [[ ! "$JIRA_BASE_URL" =~ ^https://[^[:space:]]+$ ]]; then
  printf 'Error: JIRA_BASE_URL must be an HTTPS Jira site URL.\n' >&2
  exit 2
fi

if [[ ! "$KEY" =~ ^[A-Za-z][A-Za-z0-9_]*-[0-9]+$ ]]; then
  printf 'Error: invalid Jira issue key: %s\n' "$KEY" >&2
  exit 2
fi

escape_curl_config_value() {
  local value=$1
  value=${value//\\/\\\\}
  value=${value//\"/\\\"}
  printf '%s' "$value"
}

printf 'user = "%s:%s"\n' \
  "$(escape_curl_config_value "$JIRA_EMAIL")" \
  "$(escape_curl_config_value "$JIRA_TOKEN")" \
  | curl --config - --fail --silent --show-error \
  --connect-timeout 10 --max-time 30 \
  --header "Accept: application/json" \
  "${JIRA_BASE_URL%/}/rest/api/3/issue/${KEY}?fields=summary,description,issuetype,priority,components,labels,fixVersions,issuelinks,attachment" \
  | jq '{
      key: .key,
      summary: .fields.summary,
      type: .fields.issuetype.name,
      priority: .fields.priority.name,
      components: [.fields.components[]?.name],
      labels: .fields.labels,
      fixVersions: [.fields.fixVersions[]?.name],
      description: .fields.description,
      links: [.fields.issuelinks[]? | {type: .type.name, key: (.inwardIssue.key // .outwardIssue.key)}],
      attachments: [.fields.attachment[]? | .filename]
    }'
