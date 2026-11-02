![Gloify — Innovation For You](../Chapter01_SKILLS/advanced-skills/testplan_creator_advance/misc/companylogo.png)

# Test Plan — VP-1: [VWO] Add Passkey and SSO Login Options to VWO Login Page

> **Status: DRAFT — pending human review.** This plan is not approved until a QA owner reviews it and resolves the blocking questions.
>
> **Company:** Gloify Technologies, a service-based company focused on delivering quality, user-friendly products. QA coverage includes smoke, regression, UI, functional, and non-functional testing. UAT includes smoke and basic-flow testing before a build is handed to the business team.

## 1. Scope & Objectives

**Objective:** Verify that users can find and use the new Passkey and SSO login options on the VWO login page, that successful authentication reaches the dashboard, and that failures are handled without exposing sensitive data.

**In scope**
- Visibility and placement of “Sign in using SSO” and “Sign in with Passkey” below “Sign in with Google.”
- Successful and failed SSO authentication, including the configured identity providers.
- Successful Passkey authentication, no-registered-passkey fallback, authentication failure, and unsupported browser/device handling.
- Ticket-called-out responsive UI, accessibility, and authentication security checks.
- Regression of the existing login options.

**Out of scope**
- Passkey registration, which the ticket assigns to a separate story.
- SSO provider configuration.

## 2. Gaps & Questions for the author

The checklist below assesses what is stated in VP-1. ⚠️ and ❌ items need clarification before sign-off.

| Checklist area | Finding | Question / impact |
|---|---|---|
| User goal and acceptance criteria | ✅ Present | The goal and observable high-level outcomes are described. |
| Happy paths | ✅ Present | Successful SSO and Passkey login, followed by dashboard redirect, are specified. |
| Error paths | ⚠️ Ambiguous | What exact errors or recovery actions should appear for invalid SSO credentials, SSO provider errors, and Passkey failures? |
| Empty/boundary conditions | ⚠️ Ambiguous | Should blank SSO credentials, cancelled Passkey prompts, expired sessions, or repeated failures have specific behavior? |
| Workflow/state transitions | ⚠️ Ambiguous | What are the expected steps and final states when the identity provider redirects back, the user cancels, or authentication times out? |
| Test data and preconditions | ❌ Missing | Which test accounts, configured identity providers, and registered Passkey accounts/devices are available? |
| Environment | ⚠️ Ambiguous | The definition of done mentions staging; what staging URL/build and feature-flag state should QA use? |
| Dependencies | ⚠️ Ambiguous | Which identity providers are configured, and which are in scope for “all configured identity providers”? |
| Performance | ❌ Missing | Are there response-time or capacity expectations for either login flow? |
| Security and authorization | ⚠️ Ambiguous | Which account/role types should be tested? What security requirements or approved checks apply to OAuth/SAML/WebAuthn, sessions, and repeated failures? |
| Sensitive-data handling | ⚠️ Ambiguous | Which application/network logs are in scope, and what sensitive values must never appear there? |
| Accessibility | ⚠️ Ambiguous | Accessibility is named as a test scenario, but no standard or acceptance threshold is specified. |
| Localization | ❌ Missing | Is localization in scope, and which locales should be verified? |
| Regression and compatibility | ⚠️ Ambiguous | Which existing login methods, browsers, devices, and viewport sizes form the required regression/support matrix? |
| Rollback / feature flag | ❌ Missing | Is the feature gated, and what is the expected behavior if it is disabled or rolled back? |
| Priority clarity | ⚠️ Ambiguous | Jira priority is **Medium**, while the description says **Priority: High**. Which priority should QA use? |
| Test documentation / sign-off | ⚠️ Ambiguous | Which QA owner is responsible for sign-off, and where should results and defects be recorded? |

## 3. Test Scenarios

| ID | Priority | Type | Scenario | Maps to |
|---|---|---|---|---|
| TS-01 | P0 | Positive / UI | Open the login page and verify both new buttons are visible and positioned below “Sign in with Google.” | AC: UI Visibility |
| TS-02 | P0 | Positive | Sign in with valid SSO credentials for each configured, in-scope identity provider; verify authentication succeeds and the user reaches the dashboard. | AC: SSO Login Flow; Compatibility |
| TS-03 | P0 | Positive | Sign in with a registered Passkey on a supported browser/device; verify authentication succeeds and the user reaches the dashboard. | AC: Passkey Login Flow; Compatibility |
| TS-04 | P1 | Negative | Submit invalid SSO credentials and verify authentication is rejected with the agreed error and recovery behavior. | AC: SSO Login Flow; Error Handling |
| TS-05 | P1 | Negative | Cause or simulate an SSO provider/authentication failure and verify the agreed error is displayed without exposing sensitive data. | AC: Error Handling; Security |
| TS-06 | P1 | Negative / Boundary | Attempt Passkey login for an account with no registered Passkey; verify the specified fallback or guidance is displayed and no unintended login occurs. | AC: Passkey Login Flow |
| TS-07 | P1 | Negative | Fail Passkey verification (including cancelling the prompt, if that behavior is confirmed); verify the agreed failure/retry behavior and that the user is not authenticated. | AC: Error Handling; clarification needed |
| TS-08 | P1 | Compatibility | Attempt Passkey login on a browser/device confirmed as unsupported; verify the unsupported-browser/device message and fallback behavior. | AC: Error Handling; Compatibility |
| TS-09 | P1 | Security | Exercise both login flows and verify sensitive credentials, tokens, and authentication data are not exposed in the UI or in the agreed application/network logs. | AC: Security |
| TS-10 | P1 | Regression | Verify existing login methods, including Google login, remain available and their existing login behavior is not regressed. | Regression surface; existing methods are referenced in the ticket |
| TS-11 | P2 | UI / Accessibility | Check responsive layout and accessibility of the two buttons and relevant login/error states against the agreed device matrix and accessibility standard. | Ticket test scenarios; clarification needed |
| TS-12 | P2 | Negative / Boundary | Verify agreed behavior for blank SSO fields, authentication timeout, repeated failures, and interrupted/cancelled flows. | Gap: boundary conditions and state transitions |
| TS-13 | P2 | Configuration | Verify the documented behavior with the feature enabled and disabled or rolled back, if a feature flag/rollback path exists. | Gap: rollback / feature-flag behavior |

**Priority note:** P0/P1/P2 assignments above are provisional test-risk ordering. Confirm whether the ticket’s High or Jira’s Medium priority controls scheduling.

## 4. Test Data & Environment

- **Environment:** Staging is mentioned in the definition of done, but the staging URL/build and feature-flag configuration are not provided.
- **Accounts:** Valid SSO account(s), invalid SSO credentials, and account(s) with and without a registered Passkey are needed. Confirm that these test accounts are provisioned and safe to use.
- **Identity providers:** Use each configured provider confirmed as in scope; provider names and test access are not specified in the ticket.
- **Passkey devices/browsers:** Use the approved supported and unsupported browser/device matrix once provided.
- **Roles / permissions:** Not specified. Confirm which user/account types and authorization boundaries to cover.
- **Existing login methods:** Use available test accounts to verify regression of current login options, including Google login.

## 5. Risks & Assumptions

- **Assumptions made:** None about provider names, supported browsers/devices, exact error copy, security thresholds, or performance targets. Scenario details dependent on those decisions remain provisional.
- **Risks:**
  - Identity-provider availability or test-account setup may block SSO coverage.
  - Passkey behavior depends on browser/device support and registered credentials.
  - Undefined error, accessibility, security, and compatibility expectations may produce inconsistent pass/fail decisions.
  - The conflicting ticket priority may lead to incorrect test scheduling.
- **Known ticket constraints:** Passkey registration and SSO provider configuration are out of scope.
- **Jira details:** No components, labels, fix versions, linked issues, or attachments were returned for this issue.

## 6. Entry / Exit criteria

- **Entry:**
  - The candidate build is available in the agreed staging environment.
  - In-scope SSO providers and test accounts are available.
  - Passkey accounts and supported/unsupported device-browser combinations are identified.
  - The open questions that affect expected results are answered or explicitly accepted as unresolved by the QA owner.
- **Exit:**
  - All agreed in-scope scenarios have recorded results.
  - Acceptance criteria are verified, or failures are documented with defects.
  - No critical or high defects remain open, consistent with the ticket’s definition of done.
  - QA sign-off is recorded; any exclusions and unresolved risks are documented.

## 7. Resource Allocation

- **QA owner / tester:** TBD
- **Developer or identity-provider support:** TBD, as needed for integration failures and test setup.
- **Business/UAT reviewer:** TBD

## 8. Timelines, Sprint Details

- **Sprint / target release:** Not provided in the ticket.
- **Test start / completion dates:** TBD after the staging build, test accounts, and provider/device matrix are confirmed.
- **UAT:** The ticket calls for deployment to staging and QA sign-off; a UAT schedule is not specified.

---
## HUMAN REVIEW GATE

- **I assumed:** No ticket details beyond the Jira record were assumed. Priorities on scenarios are provisional.
- **I could not confirm:** Staging build/URL, providers in scope, test accounts, browser/device support matrix, exact error behavior, security/performance/accessibility standards, and schedule.
- **Open questions blocking sign-off:** Resolve the priority conflict and confirm the test environment, SSO providers, supported devices/browsers, test accounts, and expected error/fallback behavior.
- **Approve or edit this draft before test cases or automation are written.**
