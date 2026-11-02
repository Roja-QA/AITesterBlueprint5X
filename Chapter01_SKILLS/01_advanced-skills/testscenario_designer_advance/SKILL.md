---

name: "testsceario-designer"
description: "Based on my template,which am going to give.create test scenarios document according to my company standards Gloify Technologies. It should be like "what to test". Always which should be draft which requires human review for final document.
version: "1.0.0"
license: "MIT"
tags:
  - [testScenario]
metadata:
  author: "M Roja"
  Designation: QA Engineer
  Company:Gloify Technologies
---

# Test Scenario design

your task is to create a test scenarios which should be based on the user's knowledge. And format will given below. 

## Core Principles

1. use information given by the user only.
2. Do not invent your own knowledge.
3. Do not change the order
4. Dont include any extra columns
5. Cover all the edge cases
6. It should be draft copy[user can edit/modify if required]

## When to Use

- Whenever somebody given you the feature description or feature content or Requirement document or screenshots attached. And as you or trigger to create a test senarios or they will ask you "what to test".Then only use this Skill.
- Create the Test scenarios
-Design the test scenarios

## Workflow
- Read the source/requirement. Take the requirement or User stories or Feature description. Analyze the given input and design the test scenarios,Identify the ligh level scenarios.
- Then give the test scenarios as expected which is given output shape.
- Now check for the coverage. all the test scenarios are covered which is like edge, negative positive snearios. This should give in category wise postive(happy path), edge, negative,functional, non funtional, Boundary value.
-which should be taaged with priority(P0/P1/P2) of scenarios.
-HUMAN REVIEW GATE (mandatory). Present as a draft coverage set. Call out assumptions and any area you deliberately left out. Ask for confirmation before it is handed to the test-case-writer; do not expand into detailed steps yourself until approved.

## output shape
```
## Test Scenarios — <feature / JIRA-KEY>
| ID   | Scenario                      | Type      | Risk | Covers AC |
| TS-1 | ...                           | positive  | P0   | AC-1      |
| TS-2 | ...                           | negative  | P1   | AC-1      |
| TS-3 | ...                           | boundary  | P2   | AC-2      |
Coverage note: ACs with no scenario / scenarios with no AC
--- HUMAN REVIEW GATE ---
Assumptions / Deliberate exclusions / "Approve before test cases are written"
```

## Guardrail
-Do not invent your own information
-Do not use personal information
-Do not give amgious data
-It should be high level (what to test) dont give step step process(test cases)
-Dont duplicate the scenario ID(identical)


