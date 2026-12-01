import { expect, type Page, test } from "@playwright/test";

/**
 * The JEE Main candidate count, set from the admin Settings page and read by
 * the college list. Accounts come from `npm run db:fixtures`.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

/** Phones fold the college list's filters behind "Filters": open them. */
async function openFilters(page: Page) {
  await page.waitForLoadState("networkidle");
  const filters = page.locator("#university-filters");
  if (!(await filters.evaluate((d) => (d as HTMLDetailsElement).open))) {
    await filters.locator("summary").click();
  }
}

test.describe("Settings", () => {
  test("the JEE percentile box appears once a count is set, and goes when it is cleared", async ({
    page,
  }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(EDITOR.email);
    await page.getByLabel("Password").fill(EDITOR.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole("link", { name: "Settings" }).click();
    await expect(
      page.getByRole("heading", { name: "JEE Main candidates" }),
    ).toBeVisible();

    // Start from empty, so the test doesn't depend on what ran before.
    await page.getByLabel("Candidates who appeared").fill("");
    await page.getByLabel("Year of this count").fill("");
    await page.getByLabel("Source").fill("");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/hidden until a count is set/)).toBeVisible();
    await page.goto("/universities");
    await expect(page.getByLabel("My JEE Main percentile")).toHaveCount(0);

    // A count needs its year and its official source.
    await page.goto("/admin/settings");
    await page.getByLabel("Candidates who appeared").fill("13,00,000");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText("Say which year this count is for."),
    ).toBeVisible();
    await expect(page.getByText(/Source is required/)).toBeVisible();

    await page.getByLabel("Year of this count").fill("2025");
    await page.getByLabel("Source").fill("https://jeemain.nta.nic.in/result");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/Students can now search/)).toBeVisible();

    await page.goto("/universities");
    await openFilters(page);
    await expect(page.getByLabel("My JEE Main percentile")).toBeVisible();

    // Cleared again: the box goes.
    await page.goto("/admin/settings");
    await page.getByLabel("Candidates who appeared").fill("");
    await page.getByLabel("Year of this count").fill("");
    await page.getByLabel("Source").fill("");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(/hidden until a count is set/)).toBeVisible();
    await page.goto("/universities");
    await expect(page.getByLabel("My JEE Main percentile")).toHaveCount(0);
  });
});
