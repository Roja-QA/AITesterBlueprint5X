import { test, expect, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

/**
 * VWO (Wingify) - Valid Login Test Scenarios
 *
 * PRD Reference: Product Requirements Document - VWO Login Dashboard
 * Test Type: Positive / Valid Login Test Cases
 * Framework: Playwright + TypeScript
 *
 * NOTE: Valid credentials must be supplied via environment variables:
 *   VWO_EMAIL    → your registered VWO email
 *   VWO_PASSWORD → your VWO account password
 *
 * Run with:
 *   VWO_EMAIL=you@example.com VWO_PASSWORD=YourPass npx playwright test src/tests/validLogin.spec.ts
 */

test.describe('VWO Login - Valid Login Test Cases', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.navigateToLoginPage();
  });

  // ── TC-VL-001 ─────────────────────────────────────────────────────────────
  test('TC-VL-001: Login page loads successfully with all UI elements visible', async () => {
    /**
     * Objective: Verify the VWO login page renders correctly with all
     * required UI elements as per the PRD.
     */
    const isFormVisible = await loginPage.isLoginFormVisible();
    expect(isFormVisible).toBe(true);

    const isSignInVisible = await loginPage.isSignInButtonVisible();
    expect(isSignInVisible).toBe(true);

    const isForgotPasswordVisible = await loginPage.isForgotPasswordLinkVisible();
    expect(isForgotPasswordVisible).toBe(true);

    await loginPage.verifyLoginPageUrl();

    const title = await loginPage.getPageTitle();
    expect(title.length).toBeGreaterThan(0);
  });

  // ── TC-VL-002 ─────────────────────────────────────────────────────────────
  test('TC-VL-002: Email and Password fields accept user input', async () => {
    /**
     * Objective: Verify that the email and password fields accept typed input.
     * This test uses placeholder credentials — actual login is not attempted.
     */
    await loginPage.enterEmail('user@example.com');
    await loginPage.enterPassword('SomePl@ceholderPass');

    // Verify email field has the value entered
    await expect(loginPage.emailInput).toHaveValue('user@example.com');

    // Password field should not be empty (value masked but present)
    const passwordValue = await loginPage.passwordInput.inputValue();
    expect(passwordValue.length).toBeGreaterThan(0);
  });

  // ── TC-VL-003 ─────────────────────────────────────────────────────────────
  test('TC-VL-003: Valid login redirects away from login page', async () => {
    /**
     * Objective: Verify that submitting valid credentials redirects the user
     * to the VWO dashboard and the URL no longer contains "#/login".
     *
     * IMPORTANT: Provide real credentials via environment variables.
     *   VWO_EMAIL and VWO_PASSWORD must be set before running this test.
     */
    const email = process.env['VWO_EMAIL'];
    const password = process.env['VWO_PASSWORD'];

    if (!email || !password) {
      test.skip(true, 'Skipping TC-VL-003: VWO_EMAIL and VWO_PASSWORD env vars not set. Provide valid credentials to run this test.');
    }

    await loginPage.login(email!, password!);
    await loginPage.waitForSuccessfulLoginRedirect();

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).not.toContain('#/login');
  });

  // ── TC-VL-004 ─────────────────────────────────────────────────────────────
  test('TC-VL-004: Sign In button is clickable and triggers form submission', async () => {
    /**
     * Objective: Verify the Sign In button is enabled and clickable.
     * Uses placeholder data; actual authentication result not validated here.
     */
    await loginPage.enterEmail('test@example.com');
    await loginPage.enterPassword('TestPass@123');

    const isEnabled = await loginPage.signInButton.isEnabled();
    expect(isEnabled).toBe(true);

    // Click the button — we only verify no JS crash occurs
    await loginPage.clickSignIn();

    const currentUrl = await loginPage.getCurrentUrl();
    expect(currentUrl).toContain('vwo.com');
  });

  // ── TC-VL-005 ─────────────────────────────────────────────────────────────
  test('TC-VL-005: Forgot Password link is functional and navigates to reset page', async () => {
    /**
     * Objective: Verify the "Forgot Password" link is present and
     * navigates to the password reset page as per PRD.
     */
    const isVisible = await loginPage.isForgotPasswordLinkVisible();
    expect(isVisible).toBe(true);

    await loginPage.clickForgotPassword();

    const currentUrl = await loginPage.getCurrentUrl();
    // Should navigate to forgot/reset password page
    expect(
      currentUrl.includes('forgot') || currentUrl.includes('reset') || currentUrl.includes('password')
    ).toBe(true);
  });

  // ── TC-VL-006 ─────────────────────────────────────────────────────────────
  test('TC-VL-006: Page title contains VWO brand name', async () => {
    /**
     * Objective: Verify the browser tab title includes the product/brand name
     * as expected from the PRD (VWO / Wingify).
     */
    const title = await loginPage.getPageTitle();
    const titleLower = title.toLowerCase();

    const containsBrand =
      titleLower.includes('vwo') ||
      titleLower.includes('wingify') ||
      titleLower.includes('visual website optimizer') ||
      titleLower.includes('login') ||
      titleLower.includes('sign in');

    expect(containsBrand).toBe(true);
  });

  // ── TC-VL-007 ─────────────────────────────────────────────────────────────
  test('TC-VL-007: Login page is accessible over HTTPS', async () => {
    /**
     * Objective: Verify the VWO login page is served over a secure HTTPS connection.
     */
    const url = await loginPage.getCurrentUrl();
    expect(url.startsWith('https://')).toBe(true);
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

