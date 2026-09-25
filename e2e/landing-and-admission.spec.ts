import { expect, type Page, test } from "@playwright/test";

/**
 * The Admission page and campaign landing pages (LP-01…03), from the admin
 * panel to a visitor's enquiry. Accounts come from `npm run db:fixtures`.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

function stamp() {
  return `${String(Date.now()).slice(-7)}${test.info().workerIndex}`;
}

test.describe("Admission page", () => {
  test("shows the year from settings, its sections and the enquiry form", async ({
    page,
  }) => {
    await page.goto("/admission");
    await expect(
      page.getByRole("heading", { name: /^Admission \d{4}$/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Colleges taking applications" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Dates to remember" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Need help with your application?" }),
    ).toBeVisible();
  });

  test("is in the header menu", async ({ page, isMobile }) => {
    test.skip(isMobile, "The desktop menu");
    await page.goto("/");
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Admission 2026" }),
    ).toBeVisible();
  });
});

test.describe("Landing pages", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Creates shared content: one project is enough");
  });

  test("an address the website already uses is refused", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/content/landing-pages/new");
    await page.getByLabel("Web address").fill("universities");
    await page.getByLabel("Headline", { exact: true }).fill("Should not work");
    await page.getByRole("button", { name: "Create page" }).click();
    await expect(page.getByText(/belongs to another page/)).toBeVisible();
  });

  test("created hidden, published, and every lead it brings is counted against it", async ({
    page,
    browser,
  }) => {
    const slug = `e2e-campaign-${stamp()}`;
    const headline = `B.Tech admissions ${stamp()}`;
    await signIn(page);
    await page.goto("/admin/content/landing-pages/new");
    await page.getByLabel("Web address").fill(slug);
    await page.getByLabel("Headline", { exact: true }).fill(headline);
    await page
      .getByLabel("Reasons")
      .fill("Free counselling\nFees checked against official notices");
    await page.getByRole("button", { name: "Create page" }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}\\?created=1$`));
    await expect(
      page.getByText(/It is hidden until you publish/),
    ).toBeVisible();

    // Hidden: an ad can't land on it yet.
    expect((await page.request.get(`/${slug}`)).status()).toBe(404);

    await page.getByRole("button", { name: "Publish on the website" }).click();
    await expect(
      page.getByText(/Published\. Your ad can point at it/),
    ).toBeVisible();

    // A visitor sees the headline, the reasons and the form.
    const visitor = await browser.newContext();
    const visitorPage = await visitor.newPage();
    await visitorPage.goto(`/${slug}?utm_source=instagram&utm_campaign=sept`);
    await expect(
      visitorPage.getByRole("heading", { name: headline }),
    ).toBeVisible();
    await expect(
      visitorPage.getByText("Free counselling").first(),
    ).toBeVisible();

    const phone = `8${String(Date.now()).slice(-9)}`;
    await visitorPage.getByRole("button", { name: "Find my colleges" }).click();
    await visitorPage.getByLabel("Your name").fill("Landing Visitor");
    await visitorPage.getByLabel("Mobile number").fill(phone);
    await visitorPage
      .getByRole("checkbox", { name: /College Suggester/ })
      .check();
    await visitorPage
      .getByRole("button", { name: "Get free counselling" })
      .click();
    await expect(visitorPage).toHaveURL(/\/thank-you\?ref=LD-\d+/);
    await visitor.close();

    // The admin's list counts the enquiry against this page.
    await page.goto("/admin/content/landing-pages");
    const row = page.getByRole("listitem").filter({ hasText: `/${slug}` });
    await expect(row.getByText(/1 enquiry/)).toBeVisible();

    // Hidden again.
    await page.goto(`/admin/content/landing-pages/${slug}`);
    await page.getByRole("button", { name: "Hide from the website" }).click();
    await expect(page.getByText("Hidden.", { exact: true })).toBeVisible();
    expect((await page.request.get(`/${slug}`)).status()).toBe(404);
  });
});
