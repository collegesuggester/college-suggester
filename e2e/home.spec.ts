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

  test("shows the brand banner from tablet width up; phones never download it", async ({
    page,
    isMobile,
  }) => {
    const fetched: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("brand-banner")) fetched.push(request.url());
    });
    await page.goto("/");
    // Its words are in the picture, so the alt text carries them.
    const banner = page.getByRole("img", {
      name: /College Suggester Consultancy/,
    });

    if (isMobile) {
      await expect(banner).toBeHidden();
      // Lazy and hidden: scrolling past where it would be fetches nothing.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForLoadState("networkidle");
      expect(fetched).toEqual([]);
      return;
    }

    await banner.scrollIntoViewIfNeeded();
    await expect(banner).toBeVisible();
    await expect
      .poll(() =>
        banner.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
      )
      .toBe(true);
  });
});
