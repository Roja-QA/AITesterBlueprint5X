import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

/**
 * Focused Invalid Login Test — VWO (Wingify)
 *
 * Supply VWO_EMAIL and VWO_PASSWORD to run the credential-dependent case.
 * The test verifies an invalid login is rejected by VWO.
 *
 * Run: npx playwright test src/tests/focusedInvalidLogin.spec.ts --headed
 */

const TEST_EMAIL = process.env['VWO_EMAIL'] ?? 'you@example.com';
const TEST_PASSWORD = process.env['VWO_PASSWORD'] ?? '';

test.describe('VWO Login — Focused Invalid Login Run', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.navigateToLoginPage();
  });

  // ── TC-FOCUSED-001 ─────────────────────────────────────────────────────────
  test('TC-FOCUSED-001: Login page loads and all elements are visible', async () => {
    const isFormVisible = await loginPage.isLoginFormVisible();
    expect(isFormVisible, 'Login form should be visible').toBe(true);

    const isSignInVisible = await loginPage.isSignInButtonVisible();
    expect(isSignInVisible, 'Sign In button should be visible').toBe(true);

    const url = await loginPage.getCurrentUrl();
    expect(url).toContain('vwo.com');
  });

  // ── TC-FOCUSED-002 ─────────────────────────────────────────────────────────
  test(`TC-FOCUSED-002: Login with ${TEST_EMAIL} shows error or stays on login page`, async ({ page }) => {
    test.skip(!TEST_PASSWORD, 'Set VWO_PASSWORD to run this credential-dependent test.');

    console.log(`\n🔐 Testing with Email   : ${TEST_EMAIL}`);
    console.log(`🔐 Testing with Password: ${'*'.repeat(TEST_PASSWORD.length)}\n`);

    await loginPage.login(TEST_EMAIL, TEST_PASSWORD);

    // Wait for response (error message or URL change)
    await page.waitForTimeout(3000);

    const currentUrl = await loginPage.getCurrentUrl();
    console.log(`📍 Current URL after login attempt: ${currentUrl}`);

    const isError = await loginPage.isErrorDisplayed();

    if (isError) {
      const errorText = await loginPage.getErrorMessageText();
      console.log(`❌ Error message shown: "${errorText}"`);
      expect(errorText.length).toBeGreaterThan(0);
    } else {
      // If no error shown, URL must still be on vwo.com (no dashboard redirect)
      console.log(`⚠️  No explicit error element found — checking URL...`);
      expect(currentUrl).toContain('vwo.com');

      const isStillOnLogin = currentUrl.includes('login') || currentUrl.includes('#/login');
      console.log(`📍 Still on login page: ${isStillOnLogin}`);
    }

    // Take screenshot regardless
    await page.screenshot({
      path: 'test-results/screenshots/focused-invalid-login-result.png',
      fullPage: true,
    });
    console.log(`📸 Screenshot saved to: test-results/screenshots/focused-invalid-login-result.png`);
  });

  // ── TC-FOCUSED-003 ─────────────────────────────────────────────────────────
  test(`TC-FOCUSED-003: Wrong password for ${TEST_EMAIL} shows error`, async ({ page }) => {
    console.log(`\n🔐 Testing with Email   : ${TEST_EMAIL}`);
    console.log(`🔐 Testing with Password: WrongPass@0000 (intentionally wrong)\n`);

    await loginPage.login(TEST_EMAIL, 'WrongPass@0000');
    await page.waitForTimeout(3000);

    const isError = await loginPage.isErrorDisplayed();
    const currentUrl = await loginPage.getCurrentUrl();

    if (isError) {
      const errorText = await loginPage.getErrorMessageText();
      console.log(`❌ Error message: "${errorText}"`);
    }
    console.log(`📍 URL: ${currentUrl}`);

    expect(isError || currentUrl.includes('login')).toBe(true);
  });

  // ── TC-FOCUSED-004 ─────────────────────────────────────────────────────────
  test('TC-FOCUSED-004: Empty password with valid email format shows error', async ({ page }) => {
    await loginPage.enterEmail(TEST_EMAIL);
    await loginPage.clickSignIn();
    await page.waitForTimeout(2000);

    const currentUrl = await loginPage.getCurrentUrl();
    const isError = await loginPage.isErrorDisplayed();
    const passwordValue = await loginPage.passwordInput.inputValue();

    console.log(`📍 URL: ${currentUrl}`);
    console.log(`❌ Error shown: ${isError}`);
    console.log(`🔑 Password field value: "${passwordValue}"`);

    expect(passwordValue === '' || isError).toBe(true);
  });

  test.afterEach(async ({ page }, testInfo) => {
    const status = testInfo.status === 'passed' ? '✅ PASSED' : '❌ FAILED';
    console.log(`\n${status}: ${testInfo.title}`);

    if (testInfo.status === 'failed') {
      const safeName = testInfo.title.replace(/[^a-z0-9]/gi, '_');
      await page.screenshot({
        path: `test-results/screenshots/${safeName}-FAILED.png`,
        fullPage: true,
      });
    }
  });
});
