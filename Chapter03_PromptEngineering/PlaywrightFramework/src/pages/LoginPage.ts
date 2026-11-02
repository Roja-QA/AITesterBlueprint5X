import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object Model for VWO (Wingify) Login Page
 * URL: https://app.vwo.com/#/login
 *
 * Covers elements based on the VWO Login Dashboard PRD:
 * - Email input
 * - Password input
 * - Sign In button
 * - Error message display
 * - Forgot Password link
 * - Page title verification
 */
export class LoginPage {
  readonly page: Page;

  // --- Locators ---
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;
  readonly errorMessage: Locator;
  readonly forgotPasswordLink: Locator;
  readonly pageHeading: Locator;
  readonly emailValidationError: Locator;
  readonly passwordValidationError: Locator;

  constructor(page: Page) {
    this.page = page;

    // Email/username field
    this.emailInput = page.locator('input[type="email"], input[name="username"], input[placeholder*="Email"], input[placeholder*="email"]').first();

    // Password field
    this.passwordInput = page.locator('input[type="password"]').first();

    // Sign In / Login button
    this.signInButton = page.locator(
      'button[type="submit"], button:has-text("Sign In"), button:has-text("Log In"), input[type="submit"]'
    ).first();

    // Error message container
    this.errorMessage = page.locator(
      '.error-message, .alert-danger, .login-error, [class*="error"], [class*="alert"]'
    ).first();

    // Forgot password link
    this.forgotPasswordLink = page.locator(
      'a:has-text("Forgot"), a:has-text("forgot"), a[href*="forgot"], a[href*="reset"]'
    ).first();

    // Page heading
    this.pageHeading = page.locator('h1, h2, .login-heading, [class*="heading"]').first();

    // Inline validation errors
    this.emailValidationError = page.locator('[class*="email-error"], [data-field="email"] .error, .field-error').first();
    this.passwordValidationError = page.locator('[class*="password-error"], [data-field="password"] .error').first();
  }

  // ─── Navigation ────────────────────────────────────────────────────────────

  /**
   * Navigate to the VWO login page
   */
  async navigateToLoginPage(): Promise<void> {
    await this.page.goto('https://app.vwo.com/#/login');
    await this.page.waitForLoadState('domcontentloaded');
    await this.page.waitForLoadState('networkidle');
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  /**
   * Enter email address in the email input field
   */
  async enterEmail(email: string): Promise<void> {
    await this.emailInput.waitFor({ state: 'visible' });
    await this.emailInput.clear();
    await this.emailInput.fill(email);
  }

  /**
   * Enter password in the password input field
   */
  async enterPassword(password: string): Promise<void> {
    await this.passwordInput.waitFor({ state: 'visible' });
    await this.passwordInput.clear();
    await this.passwordInput.fill(password);
  }

  /**
   * Click the Sign In button
   */
  async clickSignIn(): Promise<void> {
    await this.signInButton.waitFor({ state: 'visible' });
    await this.signInButton.click();
  }

  /**
   * Perform full login action with email and password
   */
  async login(email: string, password: string): Promise<void> {
    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickSignIn();
  }

  /**
   * Click the Forgot Password link
   */
  async clickForgotPassword(): Promise<void> {
    await this.forgotPasswordLink.waitFor({ state: 'visible' });
    await this.forgotPasswordLink.click();
  }

  /**
   * Submit login form with only email (empty password)
   */
  async submitWithEmailOnly(email: string): Promise<void> {
    await this.enterEmail(email);
    await this.clickSignIn();
  }

  /**
   * Submit login form with empty fields
   */
  async submitEmptyForm(): Promise<void> {
    await this.clickSignIn();
  }

  // ─── Assertions / Getters ──────────────────────────────────────────────────

  /**
   * Get the current page title
   */
  async getPageTitle(): Promise<string> {
    return this.page.title();
  }

  /**
   * Check if the login form is visible and ready
   */
  async isLoginFormVisible(): Promise<boolean> {
    try {
      await this.emailInput.waitFor({ state: 'visible', timeout: 10_000 });
      await this.passwordInput.waitFor({ state: 'visible', timeout: 10_000 });
      await this.signInButton.waitFor({ state: 'visible', timeout: 10_000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if an error message is displayed after failed login
   */
  async isErrorDisplayed(): Promise<boolean> {
    try {
      await this.errorMessage.waitFor({ state: 'visible', timeout: 10_000 });
      return await this.errorMessage.isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Get the text of the error message
   */
  async getErrorMessageText(): Promise<string> {
    await this.errorMessage.waitFor({ state: 'visible', timeout: 10_000 });
    return (await this.errorMessage.textContent() ?? '').trim();
  }

  /**
   * Check if the Sign In button is visible
   */
  async isSignInButtonVisible(): Promise<boolean> {
    try {
      return await this.signInButton.isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Check if Forgot Password link is visible
   */
  async isForgotPasswordLinkVisible(): Promise<boolean> {
    try {
      return await this.forgotPasswordLink.isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Get current URL (used to verify redirect after login)
   */
  async getCurrentUrl(): Promise<string> {
    return this.page.url();
  }

  /**
   * Wait for page to redirect away from login (successful login)
   */
  async waitForSuccessfulLoginRedirect(): Promise<void> {
    await this.page.waitForURL(
      (url) => !url.href.includes('#/login'),
      { timeout: 30_000 }
    );
  }

  /**
   * Verify the login page URL
   */
  async verifyLoginPageUrl(): Promise<void> {
    await expect(this.page).toHaveURL(/app\.vwo\.com/);
  }
}

