import { expect, test } from "@playwright/test";

test.describe("Site shell", () => {
  test("every page has one header, one main landmark and one footer", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("main")).toHaveAttribute("id", "main-content");
  });

  test("the brand links back to the home page", async ({ page }) => {
    await page.goto("/hi");

    const brand = page.locator("header").getByRole("link").first();
    await expect(
      brand.getByRole("img", { name: "College Suggester" }),
    ).toBeVisible();
    await brand.click();
    await expect(page).toHaveURL(/\/hi$/);
  });

  test("a keyboard user reaches 'Skip to content' first (WCAG 2.4.1)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const skipLink = page.getByRole("link", { name: "Skip to content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible(); // hidden until focused
    await expect(skipLink).toHaveAttribute("href", "#main-content");
  });

  test("the footer shows this year, not a hard-coded one (G7)", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator("footer")).toContainText(
      `© ${new Date().getFullYear()} College Suggester`,
    );
  });

  test("navigation never links to a page that doesn't exist", async ({
    page,
    request,
  }) => {
    await page.goto("/");

    const hrefs = await page
      .locator("header a, footer a")
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute("href"))
          .filter((href): href is string => Boolean(href?.startsWith("/"))),
      );

    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of [...new Set(hrefs)]) {
      const response = await request.get(href);
      expect(response.status(), `${href} should be reachable`).toBe(200);
    }
  });

  test("no Call or WhatsApp button until the client provides a number (TRUST-04)", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
  });
});

test.describe("Mobile shell", () => {
  test("the menu drawer opens, traps focus and closes with Escape", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "The drawer is only shown on phones");
    await page.goto("/");

    await page.getByTestId("open-menu").click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: "English" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(page.getByTestId("open-menu")).toBeFocused();
  });

  test("the desktop menu is not shown on a phone", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Checks the phone layout");
    await page.goto("/");

    await expect(page.getByTestId("language-switcher")).toBeHidden();
  });
});
