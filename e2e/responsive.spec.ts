import { expect, test } from "@playwright/test";

/**
 * Most students open the site on a phone. These guard the things that make a
 * site feel broken there: sideways scrolling on a small screen, and form
 * fields under 16px, which make Safari on iPhone zoom the page in when one is
 * tapped (src/app/globals.css). Both measured, not eyeballed.
 */
const PAGES = [
  "/",
  "/universities",
  "/universities/test-institute-of-technology-bhubaneswar",
  "/courses",
  "/courses/engineering/btech-cse",
  "/compare/test-global-university-pune-vs-test-institute-of-technology-bhubaneswar",
  "/college-finder",
  "/plans",
  "/admission",
  "/join-as-partner",
  "/login/student",
  "/hi",
];

test.describe("Small phones (320px wide)", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
  });
  test.beforeEach(({ isMobile }, testInfo) => {
    // The viewport is fixed above, so one project is enough.
    test.skip(
      testInfo.project.name !== "mobile-chrome" || !isMobile,
      "Runs once, in the phone project",
    );
  });

  for (const path of PAGES) {
    test(`${path} fits the screen, and its fields don't make iPhones zoom`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const sideways = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(sideways, "the page scrolls sideways").toBe(0);

      const small = await page
        .locator(
          'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea',
        )
        .evaluateAll((fields) =>
          fields
            .filter(
              (field) =>
                (field as HTMLElement).offsetParent !== null &&
                parseFloat(getComputedStyle(field).fontSize) < 16,
            )
            .map((field) => field.getAttribute("name") ?? field.id),
        );
      expect(small, "fields with text under 16px").toEqual([]);
    });
  }
});

test.describe("The college list", () => {
  test("phones see the colleges first; the filters open with one tap", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "The phone layout");
    await page.goto("/universities");
    await page.waitForLoadState("networkidle");

    const filters = page.locator("#university-filters");
    await expect(filters).not.toHaveJSProperty("open", true);
    await expect(page.getByLabel("State", { exact: true })).toBeHidden();

    await filters.locator("summary").click();
    await expect(page.getByLabel("State", { exact: true })).toBeVisible();
  });

  test("a computer shows the filters beside the results", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The desktop layout");
    await page.goto("/universities");
    await page.waitForLoadState("networkidle");
    await expect(page.getByLabel("State", { exact: true })).toBeVisible();
  });
});
