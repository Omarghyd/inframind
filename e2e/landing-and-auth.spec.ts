import { expect, test } from "@playwright/test";

test.describe("landing page", () => {
  test("renders header nav and feature sections", async ({ page }) => {
    await page.goto("/");

    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Start a knowledge-capture programme" })).toBeVisible();

    for (const title of [
      "Identify knowledge at risk",
      "Interview experts intelligently",
      "Capture judgement, not just documents",
      "Validate before use",
      "Make knowledge searchable",
      "Protect operational continuity",
    ]) {
      await expect(page.getByText(title)).toBeVisible();
    }
  });

  test("navigates to login and signup from the header", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation");

    await nav.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/");
    await nav.getByRole("link", { name: "Start a knowledge-capture programme" }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });
});

test.describe("login form", () => {
  test("renders email and password fields", async ({ page }) => {
    await page.goto("/login");

    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  });

  test("shows client-side validation errors on empty submission", async ({ page }) => {
    await page.goto("/login");

    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByText("Password is required")).toBeVisible();
  });

  test("links to signup", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });
});

test.describe("signup form", () => {
  test("renders full name, email, and password fields", async ({ page }) => {
    await page.goto("/signup");

    await expect(page.locator("#fullName")).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  });

  test("shows client-side validation errors on empty submission", async ({ page }) => {
    await page.goto("/signup");

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.locator("#fullName")).toBeVisible();
    const errorCount = await page.locator("p.text-destructive").count();
    expect(errorCount).toBeGreaterThan(0);
  });

  test("links to login", async ({ page }) => {
    await page.goto("/signup");
    await page.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
