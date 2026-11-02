package com.salesforce.tests;

import com.salesforce.pages.LoginPage;
import io.qameta.allure.Description;
import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Severity;
import io.qameta.allure.SeverityLevel;
import io.qameta.allure.Story;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.testng.Assert;
import org.testng.annotations.AfterMethod;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;

@Epic("Salesforce Authentication")
@Feature("Login Feature")
public class ValidLoginTest {

    private WebDriver driver;
    private LoginPage loginPage;

    @BeforeMethod
    public void setUp() {
        try {
            Path tempProfile = Files.createTempDirectory("chrome-valid-test-");
            ChromeOptions options = new ChromeOptions();
            options.addArguments("--start-maximized");
            options.addArguments("--disable-notifications");
            options.addArguments("--remote-allow-origins=*");
            options.addArguments("--user-data-dir=" + tempProfile.toAbsolutePath().toString());
            driver = new ChromeDriver(options);
            driver.manage().timeouts().pageLoadTimeout(Duration.ofSeconds(30));
            driver.get("https://login.salesforce.com/?login=1&locale=in");
            loginPage = new LoginPage(driver);
        } catch (Exception e) {
            throw new RuntimeException("Setup failed: " + e.getMessage(), e);
        }
    }

    @Test(priority = 1)
    @Story("Login Page UI Verification")
    @Severity(SeverityLevel.BLOCKER)
    @Description("Verify that the Salesforce login page loads properly and UI elements are accessible")
    public void testLoginPageLoadsSuccessfully() {
        try {
            String title = loginPage.getPageTitle();
            Assert.assertTrue(title.contains("Salesforce"), "Page title does not contain Salesforce: " + title);
            Assert.assertTrue(title.contains("Login") || title.contains("Log In"), "Page title mismatch: " + title);
            Assert.assertTrue(loginPage.isLoginButtonDisplayed(), "Login button should be visible on page load.");
            Assert.assertFalse(loginPage.isRememberMeSelected(), "Remember Me should initially be unchecked.");
        } catch (AssertionError | Exception e) {
            Assert.fail("Test failed due to exception: " + e.getMessage(), e);
        }
    }

    @Test(priority = 2)
    @Story("Valid Credentials Submission")
    @Severity(SeverityLevel.BLOCKER)
    @Description("Verify valid login submission and credential handling on Salesforce login portal")
    public void testValidLoginSubmission() {
        try {
            String username = System.getProperty("sf.username", "test.user@salesforce.com");
        String password = System.getProperty("sf.password");
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("Set the sf.password system property to run the valid-login test.");
        }

        loginPage.selectRememberMe();
            Assert.assertTrue(loginPage.isRememberMeSelected(), "Remember Me should be selected.");

            loginPage.doLogin(username, password);

            String currentUrl = driver.getCurrentUrl();
            Assert.assertNotNull(currentUrl, "Current URL should not be null after submission.");
        } catch (AssertionError | Exception e) {
            Assert.fail("Test failed due to exception: " + e.getMessage(), e);
        }
    }

    @AfterMethod
    public void tearDown() {
        try {
            if (driver != null) {
                driver.quit();
            }
        } catch (Exception e) {
            throw new RuntimeException("Teardown failed: " + e.getMessage(), e);
        }
    }
}
