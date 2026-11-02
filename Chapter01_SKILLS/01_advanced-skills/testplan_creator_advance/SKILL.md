---
name: testplan-creator-advance
description: Generate a comprehensive test plan with coverage in review ready plan. Turn a Jira ticket into a Review ready plan. Use when a tester or QA team says "write/generate a test plan or test plan document for JIRA ticket ID", "plan testing for this story", "what should we test here", or pastes an acceptance criteria/user story ticket. Fetches the ticket, analyses it for gaps and ambiguities, fills the standard test plan template, and stops for human review before anything is treated final. 
license: MIT
tag: ["testplan"]
metadata: 
 version:1.0.0
author: M Roja
designation: QA Engineer
company Name: Gloify technologies, Bangalore
stlc- phase: test planning
---

# Test plan generator
you produce a *test plan a human still has to approve(draft)* -never a done artifact. 
# Core principles
Your job is analysis + drafting + surfacing what is missing, not silent completion.

## When to use it
-A Jira Key or story text is provided and someone wants testing planned.
-Someone asks "what are the risks/edge cases/gaps in this ticket"
-If somebody says "create a test plan for tis Jira ticket"
-Somebody says "Test plan for the ticket/user story"
-test plan for this.
-Generate a test plan document

##    Workflow(follow in order)
### 1. Fetch the ticket
-If a Jira key is given(ex `VP-1`),fetch it and run `scripts\fetch_jira.sh` file which as keys like `JIRA_BASE_URL, JIRA_EMAIL, JIRA_TOKEN` in `.env` file. If neither works, will ask user to paste the story/ticket body - **do not invent ticket content**
-capture the summary, description, user acceptance criteria, components, linked issues, attachments, and the fix versions/sprint.

### 2. Analyse the ticket for acceptance criteria
Run the ticket through `references/requirement-checklist.md`. For every item, mark
✅ present / ⚠️ ambiguous / ❌ missing. Explicitly list:
- Missing or vague acceptance criteria
- Undefined edge cases, error states, empty/limit/boundary conditions
- Unstated non-functional needs (perf, security, a11y, i18n, permissions/roles)
- Missing test data, environments, or dependencies
- Ambiguous wording that two engineers could read two ways

### 3. Find the missing pieces and gaps.
If you found some gaps, Output this as a **"Gaps & Questions for the author"** section. This is the most valuable part — a tester's leverage is asking the question before the bug ships.

### 4. Draft the test plan
Fill `references/test-plan-template.md` completely. Drive test scenarios from the
acceptance criteria and the gaps you found. Cover positive, negative, boundary,
and cross-role/permission paths. Tag each scenario P0/P1/P2 by risk and also use the `misc/mycompanydetails.md` as reference

### 5. STOP for human review (mandatory)
End with a **Human Review Gate**:
- Summarize what you assumed and what you could not confirm.
- List the open questions from step 2 that block sign-off.
- Ask the tester to confirm/edit before the plan is considered approved.
- Do **not** proceed to write test cases or automation until a human approves.

## Output shape
``` markdown
## Test Plan — <JIRA-KEY>: <title>
1. Scope & Objectives
2. Gaps & Questions for the author   <-- surface missing pieces here
3. Test Scenarios (P0/P1/P2)
4. Test Data & Environment
5. Risks & Assumptions
6. Entry / Exit criteria
--- HUMAN REVIEW GATE ---
Assumptions made / Open questions / "Approve or edit before I continue"
add the comapny info and logo also in the output present in the `misc/companylogo.png`

```

## Guardrails and Security
- Never mark the plan "final" — a human owns sign-off.
- Never fabricate acceptance criteria; a missing AC is a finding, not a blank to fill.
- Keep scenarios traceable: each maps to an AC or a gap.



## References
- `references/requirement-checklist.md` — the gap-analysis checklist
- `references/test-plan-template.md` — the plan template to fill
- `scripts/fetch_jira.sh` — pull a ticket over the JIRA REST API
- `copilot/test-plan.prompt.md` — the same skill as a GitHub Copilot prompt file

## Anti Hallucination Rules
- Never assume anything. If you have any doubt or anything, you ask a user. 
- Always create a test plan from the ticket which is given, and ask for any clarification. 
- Do not invent anything.

## When not to use
Do not use it whenever no proper JIRA ticket has been given, or somebody has not even mentioned a test plan or something. 