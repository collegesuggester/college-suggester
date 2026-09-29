import { expect, type Page, test } from "@playwright/test";

/**
 * The Settings page (contact, admission year, homepage numbers, tracking IDs)
 * and the SEO files (robots.txt, sitemap.xml, structured data).
 *
 * The tests that save settings run on one project only, and never store a
 * contact number: other tests assert the site shows no Call button until the
 * client provides one (TRUST-04).
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe("Settings", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Saves shared settings: one project is enough");
  });

  test("checks contact numbers, homepage numbers and the year before saving", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/admin/settings");

    await page.getByLabel("Phone number").fill("12");
    await page.getByLabel("Email", { exact: true }).fill("not-an-email");
    await page.getByRole("button", { name: "Save contact details" }).click();
    await expect(
      page.getByText(/isn.t a number people can dial/),
    ).toBeVisible();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    await page.getByRole("textbox", { name: "Admission year" }).fill("abc");
    await page.getByRole("button", { name: "Save year" }).click();
    await expect(page.getByText(/Enter the year as a number/)).toBeVisible();

    // A number without words means nothing.
    await page.getByLabel("Number 1").fill("2,000+");
    await page.getByRole("button", { name: "Save numbers" }).click();
    await expect(page.getByText("Add the words for this row.")).toBeVisible();
  });

  test("tracking IDs switch the scripts on and off, and reject anything odd", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/admin/settings");

    // An ID that could carry script text is refused.
    await page.getByLabel("Google Tag Manager ID").fill("GTM-1');alert(1)//");
    await page.getByRole("button", { name: "Save tracking" }).click();
    await expect(
      page.getByText("A Google Tag Manager ID looks like GTM-ABC1234."),
    ).toBeVisible();

    await page.getByLabel("Google Tag Manager ID").fill("GTM-E2E1234");
    await page.getByLabel("Meta Pixel ID").fill("123456789012345");
    await page.getByLabel("Google Ads ID").fill("AW-123456789");
    await page.getByLabel("Google Ads conversion label").fill("AbCd_1234");
    await page.getByRole("button", { name: "Save tracking" }).click();
    await expect(
      page.getByText("Saved. Tracking is live on the site."),
    ).toBeVisible();

    // Read the page's HTML directly: no third-party script is fetched.
    const on = await (await page.request.get("/")).text();
    expect(on).toContain("GTM-E2E1234");
    expect(on).toContain("123456789012345");
    expect(on).toContain("AW-123456789");

    // Cleared: nothing third-party is loaded.
    for (const label of [
      "Google Tag Manager ID",
      "Meta Pixel ID",
      "Google Ads ID",
      "Google Ads conversion label",
    ]) {
      await page.getByLabel(label).fill("");
    }
    await page.getByRole("button", { name: "Save tracking" }).click();
    // The "Saved" message is still on screen from the first save, so it can't
    // tell us this save has finished: re-read the page until the scripts go.
    await expect
      .poll(async () => (await page.request.get("/")).text())
      .not.toContain("googletagmanager");
    const off = await (await page.request.get("/")).text();
    expect(off).not.toContain("fbevents");
  });
});

test.describe("Search engines", () => {
  test("robots.txt keeps private areas out and names the sitemap", async ({
    request,
  }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /partner");
    expect(robots).toContain("Sitemap:");
  });

  test("the sitemap lists pages in every language with their translations", async ({
    request,
  }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const xml = await response.text();
    expect(xml).toContain("/universities</loc>");
    expect(xml).toContain("/hi/universities</loc>");
    expect(xml).toContain('hreflang="bn"');
    expect(xml).toContain('hreflang="x-default"');
    // Hidden universities never appear.
    expect(xml).not.toContain("kiit-bhubaneswar");
  });

  test("the homepage describes the organisation for search engines", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain("application/ld+json");
    expect(html).toContain('"@type":"Organization"');
    expect(html).toContain('"@type":"WebSite"');
  });
});
