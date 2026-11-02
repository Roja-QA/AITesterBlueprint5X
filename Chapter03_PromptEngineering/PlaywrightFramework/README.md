# Wingify (VWO) - Playwright TypeScript Automation Framework

Automated login tests for [VWO (Visual Website Optimizer)](https://app.vwo.com) using **Playwright** and **TypeScript**.

## 📁 Project Structure

```
PlaywrightFramework/
├── src/
│   ├── pages/
│   │   └── LoginPage.ts          # Page Object Model for VWO Login Page
│   ├── tests/
│   │   ├── validLogin.spec.ts        # Valid / Positive Login Test Cases (TC-VL-001 to TC-VL-007)
│   │   ├── invalidLogin.spec.ts      # Invalid / Negative Login Test Cases (TC-IL-001 to TC-IL-010)
│   │   └── focusedInvalidLogin.spec.ts # Focused login checks (TC-FOCUSED-001 to TC-FOCUSED-004)
│   └── utils/
│       └── TestHelper.ts             # Reusable utility helpers
├── test-results/                 # Screenshots & JUnit XML reports (auto-generated)
├── playwright-report/            # HTML report (auto-generated)
├── playwright.config.ts          # Playwright configuration
├── tsconfig.json                 # TypeScript configuration
├── package.json                  # Dependencies & scripts
└── README.md
```

## ⚙️ Setup

### Prerequisites
- Node.js >= 18
- npm or pnpm

### Install Dependencies

```bash
cd PlaywrightFramework
npm install
npx playwright install
```

## 🚀 Running Tests

### Run all tests
```bash
npm test
```

### Run only Valid Login tests
```bash
npm run test:valid
```

### Run only Invalid Login tests
```bash
npm run test:invalid
```

### Run in headed mode (see the browser)
```bash
npm run test:headed
```

### View HTML report
```bash
npm run test:report
```

## 🔐 Providing Valid Credentials

For `TC-VL-003` (valid login redirect), provide credentials via environment variables:

```bash
# Windows PowerShell
$env:VWO_EMAIL="you@example.com"; $env:VWO_PASSWORD="YourRealPassword"; npx playwright test src/tests/validLogin.spec.ts

# macOS / Linux
VWO_EMAIL=you@example.com VWO_PASSWORD=YourRealPassword npx playwright test src/tests/validLogin.spec.ts
```

> **Note:** Never hardcode credentials. This framework intentionally uses environment variables for credential injection.

`focusedInvalidLogin.spec.ts` uses `VWO_EMAIL` (defaulting to `you@example.com`). Its credential-submission case is skipped unless `VWO_PASSWORD` is set.

## 🧪 Test Cases Summary

### ✅ Valid Login Tests (`validLogin.spec.ts`)

| ID | Test Case | Type |
|----|-----------|------|
| TC-VL-001 | Login page loads with all UI elements | UI Verification |
| TC-VL-002 | Email & Password fields accept input | Input Validation |
| TC-VL-003 | Valid login redirects to dashboard | Auth (requires creds) |
| TC-VL-004 | Sign In button is clickable | UI Action |
| TC-VL-005 | Forgot Password link navigates to reset page | Navigation |
| TC-VL-006 | Page title contains VWO brand name | UI Verification |
| TC-VL-007 | Login page served over HTTPS | Security |

### ❌ Invalid Login Tests (`invalidLogin.spec.ts`)

| ID | Test Case | Type |
|----|-----------|------|
| TC-IL-001 | Invalid email + invalid password → error | Negative |
| TC-IL-002 | Valid format email + wrong password → error | Negative |
| TC-IL-003 | Empty email field → validation error | Boundary |
| TC-IL-004 | Empty password field → validation error | Boundary |
| TC-IL-005 | Both fields empty → validation error | Boundary |
| TC-IL-006 | Invalid email format rejected | Format Validation |
| TC-IL-007 | Spaces-only input rejected | Boundary |
| TC-IL-008 | SQL Injection in email field | Security |
| TC-IL-009 | XSS script in email field | Security |
| TC-IL-010 | Error message is user-friendly | UX Verification |
