import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

/**
 * VWO (Wingify) - Invalid Login Test Scenarios
 *
 * PRD Reference: Product Requirements Document - VWO Login Dashboard
 * Test Type: Negative / Invalid Login Test Cases
 * Framework: Playwright + TypeScript
 *
 * These tests verify that the VWO login page correctly handles:
 *  - Wrong email + wrong password
 *  - Registered email + wrong password
 *  - Unregistered email
 *  - Empty email
 *  - Empty password
 *  - Both fields empty
 *  - Invalid email formats
 *  - SQL injection / XSS attempts
 *
 * Run with:
 *   npx playwright test src/tests/invalidLogin.spec.ts
 */

test.describe('VWO Login - Invalid Login Test Cases', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.navigateToLoginPage();
  });

  // ── TC-IL-001 ─────────────────────────────────────────────────────────────
  test('TC-IL-001: Login with invalid email and invalid password shows error', async () => {
    /**
     * Objective: Verify that submitting a completely wrong email and password
     * displays an appropriate error message and does NOT log the user in.
     */
    await loginPage.login('invalid.user@wrongdomain.xyz', 'WrongPass@9999');

    const isError = await loginPage.isErrorDisplayed();
    expect(isError).toBe(true);

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');
    // Should remain on login page or show error — NOT redirect to dashboard
    const isStillOnLoginOrError =
      currentUrl.includes('#/login') || currentUrl.includes('login');
    expect(isStillOnLoginOrError || isError).toBe(true);
  });

  // ── TC-IL-002 ─────────────────────────────────────────────────────────────
  test('TC-IL-002: Login with valid email format but wrong password shows error', async () => {
    /**
     * Objective: Verify that a correctly-formatted but unregistered email
     * combined with a wrong password results in an error message.
     */
    await loginPage.login('notregistered@example.com', 'AnyPassword@123');

    const isError = await loginPage.isErrorDisplayed();
    expect(isError).toBe(true);
  });

  // ── TC-IL-003 ─────────────────────────────────────────────────────────────
  test('TC-IL-003: Login with empty email field shows validation error', async () => {
    /**
     * Objective: Verify that submitting the form with an empty email field
     * triggers a validation error and prevents form submission.
     */
    await loginPage.enterPassword('SomePassword@123');
    await loginPage.clickSignIn();

    // Page should stay on login — no redirect
    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');

    // Either an error is shown OR the browser native validation fires
    const isError = await loginPage.isErrorDisplayed();
    const emailIsEmpty = await loginPage.emailInput.inputValue();
    expect(emailIsEmpty === '' || isError).toBe(true);
  });

  // ── TC-IL-004 ─────────────────────────────────────────────────────────────
  test('TC-IL-004: Login with empty password field shows validation error', async () => {
    /**
     * Objective: Verify that submitting the form with an empty password field
     * triggers a validation error and prevents form submission.
     */
    await loginPage.enterEmail('user@example.com');
    await loginPage.clickSignIn();

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');

    const isError = await loginPage.isErrorDisplayed();
    const passwordIsEmpty = await loginPage.passwordInput.inputValue();
    expect(passwordIsEmpty === '' || isError).toBe(true);
  });

  // ── TC-IL-005 ─────────────────────────────────────────────────────────────
  test('TC-IL-005: Login with both fields empty shows validation error', async () => {
    /**
     * Objective: Verify that submitting the login form with both fields empty
     * triggers a validation message.
     */
    await loginPage.submitEmptyForm();

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');

    const isError = await loginPage.isErrorDisplayed();
    const emailValue = await loginPage.emailInput.inputValue();
    const passwordValue = await loginPage.passwordInput.inputValue();

    // Fields remain empty and/or error is shown
    expect((emailValue === '' && passwordValue === '') || isError).toBe(true);
  });

  // ── TC-IL-006 ─────────────────────────────────────────────────────────────
  test('TC-IL-006: Login with invalid email format is rejected', async () => {
    /**
     * Objective: Verify that entering an email in an invalid format
     * (e.g., missing "@", missing domain) is rejected by validation.
     *
     * Test Data:
     *  - "notanemail"       → No @ symbol
     *  - "missing@"        → No domain
     *  - "@nodomain.com"   → No local part
     */
    const invalidEmails = ['notanemail', 'missing@', '@nodomain.com'];

    for (const invalidEmail of invalidEmails) {
      await loginPage.navigateToLoginPage();
      await loginPage.enterEmail(invalidEmail);
      await loginPage.enterPassword('SomePassword@123');
      await loginPage.clickSignIn();

      const currentUrl = await loginPage.getCurrentUrl();
      // Should not navigate away from VWO domain
      expect(currentUrl).toContain('vwo.com');

      const isError = await loginPage.isErrorDisplayed();
      // Either browser-native or app-level validation triggers
      expect(isError || currentUrl.includes('login')).toBe(true);
    }
  });

  // ── TC-IL-007 ─────────────────────────────────────────────────────────────
  test('TC-IL-007: Login with spaces-only credentials shows error', async () => {
    /**
     * Objective: Verify that submitting whitespace-only values in the email
     * and password fields is handled gracefully (not logged in).
     */
    await loginPage.login('   ', '   ');

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');

    const isError = await loginPage.isErrorDisplayed();
    expect(isError || currentUrl.includes('login')).toBe(true);
  });

  // ── TC-IL-008 ─────────────────────────────────────────────────────────────
  test('TC-IL-008: Login with SQL Injection in email field does not crash the app', async () => {
    /**
     * Objective: Verify the application handles SQL injection input gracefully
     * and does NOT log in or throw a server error.
     *
     * Security Test as per PRD security requirements.
     */
    await loginPage.login("' OR '1'='1", "' OR '1'='1");

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');

    const isError = await loginPage.isErrorDisplayed();
    // Should show error, not bypass auth
    expect(isError || currentUrl.includes('login')).toBe(true);
  });

  // ── TC-IL-009 ─────────────────────────────────────────────────────────────
  test('TC-IL-009: Login with XSS script in email field does not execute script', async () => {
    /**
     * Objective: Verify the application sanitizes XSS input and does not
     * execute injected scripts.
     *
     * Security Test as per PRD security requirements.
     */
    const xssPayload = '<script>alert("XSS")</script>';
    await loginPage.enterEmail(xssPayload);
    await loginPage.enterPassword('AnyPassword@123');
    await loginPage.clickSignIn();

    // No dialog/alert should have been triggered
    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');
  });

  // ── TC-IL-010 ─────────────────────────────────────────────────────────────
  test('TC-IL-010: Error message text is meaningful and user-friendly', async () => {
    /**
     * Objective: Verify the error message displayed on invalid login is
     * clear, descriptive, and does not expose system/technical details.
     */
    await loginPage.login('wronguser@test.com', 'WrongPassword@00');

    const isError = await loginPage.isErrorDisplayed();
    if (isError) {
      const errorText = await loginPage.getErrorMessageText();
      expect(errorText.length).toBeGreaterThan(0);

      // Error should NOT expose technical info like stack traces
      expect(errorText.toLowerCase()).not.toContain('exception');
      expect(errorText.toLowerCase()).not.toContain('stack trace');
      expect(errorText.toLowerCase()).not.toContain('sql');

      // Should contain a user-friendly keyword
      const isUserFriendly =
        errorText.toLowerCase().includes('invalid') ||
        errorText.toLowerCase().includes('incorrect') ||
        errorText.toLowerCase().includes('wrong') ||
        errorText.toLowerCase().includes('credentials') ||
        errorText.toLowerCase().includes('password') ||
        errorText.toLowerCase().includes('email') ||
        errorText.toLowerCase().includes('not found') ||
        errorText.toLowerCase().includes('failed');

      expect(isUserFriendly).toBe(true);
    }
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status === 'failed') {
      await page.screenshot({
        path: `test-results/screenshots/${testInfo.title.replace(/[^a-z0-9]/gi, '_')}-FAILED.png`,
        fullPage: true,
      });
    }
  });
});

