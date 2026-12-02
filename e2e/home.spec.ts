import { expect, test } from "@playwright/test";

test.describe("Home page", () => {
  test("loads with the right title, language and heading, without errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(
      "College Suggester: Find the Right College in India",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Find the right college, with free guidance",
      }),
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("shows the admission types on every screen, each opening a real page", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const section = page.locator('[data-section="admission_types"]');
    await expect(
      section.getByRole("heading", { name: "Admissions we help with" }),
    ).toBeVisible();

    // Four admission types and the counselling card: five links, none broken.
    const links = section.getByRole("link");
    await expect(links).toHaveCount(5);
    for (const href of await links.evaluateAll((all) =>
      all.map((a) => a.getAttribute("href") ?? ""),
    )) {
      if (href.startsWith("#")) {
        await expect(page.locator(href)).toHaveCount(1);
      } else {
        expect((await request.get(href)).status(), href).toBe(200);
      }
    }

    // The client's trust strip, as text.
    await expect(section.getByText("Pan-India admissions")).toBeVisible();
  });

  test("the highlights slider moves, pauses, and every slide leads somewhere real", async ({
    page,
    request,
    isMobile,
  }) => {
    await page.goto("/");
    const slider = page.getByRole("region", { name: "Highlights" });
    await expect(slider).toBeVisible();

    // Stopped first, so the test isn't racing the timer.
    await slider.getByRole("button", { name: "Pause the slides" }).click();
    await expect(
      slider.getByRole("button", { name: "Play the slides" }),
    ).toBeVisible();

    const dots = slider.getByRole("button", { name: /^Go to slide/ });
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await dots.nth(1).click();
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
    // Phones swipe (and have the dots); the arrows are for larger screens.
    const next = slider.getByRole("button", { name: "Next slide" });
    if (isMobile) {
      await expect(next).toBeHidden();
    } else {
      await next.click();
      await expect(dots.nth(2)).toHaveAttribute("aria-current", "true");
    }

    // Every call to action opens a page that exists (or the form on this page).
    for (const href of await slider
      .getByRole("link", { includeHidden: true })
      .evaluateAll((all) => all.map((a) => a.getAttribute("href") ?? ""))) {
      if (href.startsWith("#")) {
        await expect(page.locator(href)).toHaveCount(1);
      } else {
        expect((await request.get(href)).status(), href).toBe(200);
      }
    }
  });
});
