import { expect, type Page, test } from "@playwright/test";

/**
 * The admin panel, end to end.
 *
 * Accounts come from `npm run db:fixtures` and exist only there — the real
 * first account is created with `npm run admin:create`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

async function signIn(
  page: Page,
  who: { email: string; password: string },
  { expectPanel = true } = {},
) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Wait for the session to exist before the test does anything else,
  // otherwise the next navigation races the sign-in.
  if (expectPanel) await expect(page).toHaveURL(/\/admin$/);
}

/** Sends an enquiry through the website, so there is a lead to work on. */
async function createLead(page: Page, phone: string, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);

  const url = new URL(page.url());
  return url.searchParams.get("ref") ?? "";
}

test.describe("Signing in", () => {
  test("the panel is closed to people who aren't signed in", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("a lead's page is closed too, not just the list", async ({ page }) => {
    await page.goto("/admin/leads/LD-000001");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("says no without saying which part was wrong", async ({ page }) => {
    await signIn(
      page,
      { email: ADMIN.email, password: "not-the-password" },
      { expectPanel: false },
    );

    await expect(
      page.getByText("That email and password don't match an account."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("gives the same answer for an account that doesn't exist", async ({
    page,
  }) => {
    await signIn(
      page,
      { email: "nobody@example.test", password: "not-the-password" },
      { expectPanel: false },
    );

    await expect(
      page.getByText("That email and password don't match an account."),
    ).toBeVisible();
  });

  test("lets the client's team in", async ({ page }) => {
    await signIn(page, ADMIN);

    await expect(page).toHaveURL(/\/admin$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Leads" }),
    ).toBeVisible();
    await expect(page.getByText("Test Admin")).toBeVisible();
  });

  test("keeps the panel out of search results", async ({ page }) => {
    await signIn(page, ADMIN);

    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });

  test("signing out closes the door again", async ({ page }) => {
    await signIn(page, ADMIN);
    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});

test.describe("Working a lead", () => {
  test("a new enquiry appears in the inbox and can be worked", async ({
    page,
  }) => {
    const code = await createLead(page, "9000000031", "Inbox Test");
    await signIn(page, ADMIN);

    // It is findable by the code from the alert email.
    await page.getByLabel("Search leads").fill(code);
    await page.getByRole("button", { name: "Search" }).click();
    // Exact: the row's checkbox is labelled "Select Inbox Test".
    await expect(page.getByText("Inbox Test", { exact: true })).toBeVisible();

    await page
      .getByRole("link", { name: /Inbox Test/ })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Inbox Test" }),
    ).toBeVisible();

    // What the student agreed to is on the page, as evidence.
    await expect(
      page.getByText(/College Suggester and its counsellors may contact me/),
    ).toBeVisible();

    await page.getByLabel("Status").selectOption("contacted");
    await page.getByLabel("Add a remark").fill("Called, wants B.Tech CSE.");
    await page.getByLabel("Next follow-up").fill("2026-10-15");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();

    // The history keeps who did what, and the remark can't be edited away.
    await expect(page.getByText("Status: new → contacted")).toBeVisible();
    // Shown twice on purpose: in the history, and as the latest remark.
    await expect(
      page.getByText("Called, wants B.Tech CSE.").first(),
    ).toBeVisible();
    await expect(page.getByText("Test Admin").first()).toBeVisible();
  });

  test("filtering by status narrows the list and stays in the address", async ({
    page,
  }) => {
    await createLead(page, "9000000032", "Filter Test");
    await signIn(page, ADMIN);

    await page.getByRole("link", { name: /^New/ }).click();
    await expect(page).toHaveURL(/status=new/);
    await expect(page.getByText("Filter Test", { exact: true })).toBeVisible();
  });

  test("an unknown lead code is a real 404", async ({ page }) => {
    await signIn(page, ADMIN);
    const response = await page.goto("/admin/leads/LD-000000");
    expect(response?.status()).toBe(404);
  });
});

test.describe("A content editor", () => {
  test("can sign in but cannot see students' details (docs/03 §2)", async ({
    page,
  }) => {
    await signIn(page, EDITOR);

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText(/doesn.t have access to leads/)).toBeVisible();
  });

  test("cannot open a lead by guessing its address", async ({ page }) => {
    const code = await createLead(page, "9000000033", "Editor Block Test");
    await signIn(page, EDITOR);

    const response = await page.goto(`/admin/leads/${code}`);
    expect(response?.status()).toBe(404);
  });
});
