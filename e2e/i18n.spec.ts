import { expect, test } from "@playwright/test";

import { openLanguageSwitcher } from "./helpers/navigation";

const LANGUAGES = [
  { locale: "en", path: "/", name: "English" },
  { locale: "hi", path: "/hi", name: "हिन्दी" },
  { locale: "bn", path: "/bn", name: "বাংলা" },
  { locale: "or", path: "/or", name: "ଓଡ଼ିଆ" },
] as const;

test.describe("Language routing", () => {
  for (const { locale, path, name } of LANGUAGES) {
    test(`${path} is served in ${locale} with hreflang and canonical tags`, async ({
      page,
    }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);

      await expect(page.locator("html")).toHaveAttribute("lang", locale);

      await openLanguageSwitcher(page);
      await expect(
        page.getByRole("link", { name, exact: true }),
      ).toHaveAttribute("aria-current", "page");

      // Google hreflang alternates: all 4 languages + x-default
      for (const hreflang of ["en", "hi", "bn", "or", "x-default"]) {
        await expect(
          page.locator(`head link[rel="alternate"][hreflang="${hreflang}"]`),
        ).toHaveCount(1);
      }
      const canonical = await page
        .locator('head link[rel="canonical"]')
        .getAttribute("href");
      expect(new URL(canonical ?? "").pathname).toBe(path);
    });
  }

  test("/en redirects to / so each page has one address", async ({ page }) => {
    await page.goto("/en");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Browser language is not used to redirect (I18N-02)", () => {
  test.use({ locale: "hi-IN" }); // browser sends Accept-Language: hi-IN

  test("a Hindi browser still gets English at /", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Language choice is remembered", () => {
  test("choosing Hindi sticks; switching back to English sticks too", async ({
    page,
  }) => {
    await page.goto("/");
    await openLanguageSwitcher(page);
    await page.getByRole("link", { name: "हिन्दी", exact: true }).click();
    await expect(page).toHaveURL(/\/hi$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");

    // Coming back to "/" later opens Hindi (explicit choice remembered)
    await page.goto("/");
    await expect(page).toHaveURL(/\/hi$/);

    // Switching back to English
    await openLanguageSwitcher(page);
    await page.getByRole("link", { name: "English", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Not found", () => {
  test("unknown English page returns 404 with an English message", async ({
    page,
  }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
  });

  test("unknown Hindi page returns 404 with a Hindi message", async ({
    page,
  }) => {
    const response = await page.goto("/hi/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(
      page.getByRole("heading", { level: 1, name: "पेज नहीं मिला" }),
    ).toBeVisible();
  });

  test("logged-in areas are not handled by language routing", async ({
    request,
  }) => {
    // The admin panel is English only and outside language routing: asking for
    // it in a language is a plain 404, never a rewrite to the panel.
    const inHindi = await request.get("/hi/admin", { maxRedirects: 0 });
    expect(inHindi.status()).toBe(404);

    // And /admin itself goes to its own sign-in page, not through next-intl.
    const panel = await request.get("/admin", { maxRedirects: 0 });
    expect(panel.status()).toBeGreaterThanOrEqual(300);
    expect(panel.headers()["location"]).toContain("/admin/login");
  });
});
