import { expect, test } from "@playwright/test";

test.describe("Home page", () => {
  test("loads with the right title, language and heading, without errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("College Suggester");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Find the right college, with free guidance",
      }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
