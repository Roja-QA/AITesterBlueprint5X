import { Page } from '@playwright/test';

/**
 * TestHelper Utility - Wingify (VWO) Playwright Automation
 *
 * Provides reusable helper methods used across test files:
 * - Screenshot capture
 * - Wait utilities
 * - Environment variable helpers
 */
export class TestHelper {

  /**
   * Get environment variable value.
   * Throws a clear error if the variable is not set.
   */
  static getEnvVar(name: string): string {
    const value = process.env[name];
    if (!value) {
      throw new Error(
        `Environment variable "${name}" is not set. ` +
        `Please provide it before running the tests.\n` +
        `Example: ${name}=yourvalue npx playwright test`
      );
    }
    return value;
  }

  /**
   * Get environment variable value, returning undefined if not set.
   * Use this when the variable is optional.
   */
  static getOptionalEnvVar(name: string): string | undefined {
    return process.env[name];
  }

  /**
   * Wait for a specified number of milliseconds.
   * Use sparingly — prefer Playwright's built-in waitFor methods.
   */
  static async waitMs(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Take a full-page screenshot and save to test-results/screenshots/
   */
  static async takeScreenshot(page: Page, name: string): Promise<void> {
    const safeName = name.replace(/[^a-z0-9]/gi, '_');
    await page.screenshot({
      path: `test-results/screenshots/${safeName}-${Date.now()}.png`,
      fullPage: true,
    });
  }

  /**
   * Format a date as YYYY-MM-DD string (useful for test run naming)
   */
  static getTodayDate(): string {
    return new Date().toISOString().split('T')[0]!;
  }
}

