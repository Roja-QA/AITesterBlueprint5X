package com.salesforce.pages;

import io.qameta.allure.Step;
import org.openqa.selenium.StaleElementReferenceException;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.PageFactory;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

public class LoginPage {

    private final WebDriver driver;
    private final WebDriverWait wait;

    @FindBy(xpath = "//input[@id='username']")
    private WebElement usernameInput;

    @FindBy(xpath = "//input[@id='password']")
    private WebElement passwordInput;

    @FindBy(xpath = "//input[@id='Login']")
    private WebElement loginButton;

    @FindBy(xpath = "//input[@id='rememberUn']")
    private WebElement rememberMeCheckbox;

    @FindBy(xpath = "//div[@id='error']")
    private WebElement errorMessage;

    @FindBy(xpath = "//a[contains(., 'Log In with Username')]")
    private WebElement switchToUsernameLink;

    public LoginPage(WebDriver driver) {
        this.driver = driver;
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(15));
        PageFactory.initElements(driver, this);
        ensureLoginForm();
    }

    private void ensureLoginForm() {
        try {
            if (switchToUsernameLink.isDisplayed()) {
                switchToUsernameLink.click();
            }
        } catch (Exception ignored) {
        }
    }

    @Step("Entering username: {0}")
    public void enterUsername(String username) {
        try {
            ensureLoginForm();
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(usernameInput));
            element.clear();
            element.sendKeys(username);
        } catch (Exception e) {
            throw new RuntimeException("Failed to enter username: " + e.getMessage(), e);
        }
    }

    @Step("Verifying password input display status")
    public boolean isPasswordDisplayed() {
        try {
            return passwordInput.isDisplayed();
        } catch (Exception e) {
            return false;
        }
    }

    @Step("Entering password")
    public void enterPassword(String password) {
        try {
            if (!isPasswordDisplayed()) {
                clickLogin();
            }
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(passwordInput));
            element.clear();
            element.sendKeys(password);
        } catch (Exception e) {
            throw new RuntimeException("Failed to enter password: " + e.getMessage(), e);
        }
    }

    @Step("Clicking login button")
    public void clickLogin() {
        try {
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.elementToBeClickable(loginButton));
            element.click();
        } catch (Exception e) {
            throw new RuntimeException("Failed to click login button: " + e.getMessage(), e);
        }
    }

    @Step("Selecting Remember Me checkbox")
    public void selectRememberMe() {
        try {
            ensureLoginForm();
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.elementToBeClickable(rememberMeCheckbox));
            if (!element.isSelected()) {
                element.click();
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to select remember me checkbox: " + e.getMessage(), e);
        }
    }

    @Step("Deselecting Remember Me checkbox")
    public void deselectRememberMe() {
        try {
            ensureLoginForm();
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.elementToBeClickable(rememberMeCheckbox));
            if (element.isSelected()) {
                element.click();
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to deselect remember me checkbox: " + e.getMessage(), e);
        }
    }

    @Step("Checking Remember Me status")
    public boolean isRememberMeSelected() {
        try {
            ensureLoginForm();
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(rememberMeCheckbox));
            return element.isSelected();
        } catch (Exception e) {
            return false;
        }
    }

    @Step("Executing login with username: {0}")
    public void doLogin(String user, String pass) {
        try {
            enterUsername(user);
            if (!isPasswordDisplayed()) {
                clickLogin();
            }
            enterPassword(pass);
            clickLogin();
        } catch (Exception e) {
            throw new RuntimeException("Failed to execute login: " + e.getMessage(), e);
        }
    }

    @Step("Retrieving error message")
    public String getErrorMessage() {
        try {
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(errorMessage));
            return element.getText().trim();
        } catch (Exception e) {
            throw new RuntimeException("Failed to retrieve error message: " + e.getMessage(), e);
        }
    }

    @Step("Verifying error message display status")
    public boolean isErrorMessageDisplayed() {
        try {
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(errorMessage));
            return element.isDisplayed();
        } catch (Exception e) {
            return false;
        }
    }

    @Step("Retrieving page title")
    public String getPageTitle() {
        try {
            return driver.getTitle();
        } catch (Exception e) {
            throw new RuntimeException("Failed to get page title: " + e.getMessage(), e);
        }
    }

    @Step("Verifying login button display status")
    public boolean isLoginButtonDisplayed() {
        try {
            ensureLoginForm();
            WebElement element = wait.ignoring(StaleElementReferenceException.class)
                    .until(ExpectedConditions.visibilityOf(loginButton));
            return element.isDisplayed();
        } catch (Exception e) {
            return false;
        }
    }
}
