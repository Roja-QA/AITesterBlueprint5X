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
public class InvalidLoginTest {

    private WebDriver driver;
    private LoginPage loginPage;

    @BeforeMethod
    public void setUp() {
        try {
            Path tempProfile = Files.createTempDirectory("chrome-invalid-test-");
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
    @Story("Invalid Credentials Verification")
    @Severity(SeverityLevel.CRITICAL)
    @Description("Verify error message is displayed when logging in with invalid username and password")
    public void testInvalidCredentialsError() {
        try {
            loginPage.doLogin("invalid.user@example.com", "InvalidPass123!");
            Assert.assertTrue(loginPage.isErrorMessageDisplayed(), "Error message was not displayed for invalid login.");
            String actualError = loginPage.getErrorMessage();
            Assert.assertTrue(actualError.toLowerCase().contains("username") || actualError.toLowerCase().contains("password"), "Unexpected error message content: " + actualError);
        } catch (AssertionError | Exception e) {
            Assert.fail("Test failed due to exception: " + e.getMessage(), e);
        }
    }

    @Test(priority = 2)
    @Story("Remember Me Checkbox Verification")
    @Severity(SeverityLevel.MINOR)
    @Description("Verify Remember Me checkbox can be toggled on login page")
    public void testRememberMeCheckbox() {
        try {
            Assert.assertFalse(loginPage.isRememberMeSelected(), "Remember Me checkbox should initially be unchecked.");
            loginPage.selectRememberMe();
            Assert.assertTrue(loginPage.isRememberMeSelected(), "Remember Me checkbox should be checked after selection.");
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
