import { expect, type Page, test } from "@playwright/test";

/**
 * The activity log (A22): every change in the panel is recorded with who did
 * it and what changed, and only admins can read it. Accounts come from
 * `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};

async function signIn(
  page: Page,
  who: { email: string; password: string },
  landing: RegExp = /\/admin$/,
) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(landing);
}

/** Unique per test run and worker, so parallel tests never share a record. */
function unique(prefix: string) {
  return `${prefix}-${Date.now()}-${test.info().workerIndex}`;
}

test.describe("Activity log", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Reads a shared log: one project is enough");
  });

  test("an editor's changes are recorded, with what changed", async ({
    browser,
  }) => {
    const slug = unique("activity-uni");
    const name = `Activity Test University ${slug}`;

    // The editor adds a university and changes its PIN code.
    const editor = await browser.newPage();
    await signIn(editor, EDITOR);
    await editor.goto("/admin/universities/new");
    await editor.getByLabel("Official name").fill(name);
    await editor.getByLabel("Type of institution").selectOption("private");
    await editor.getByLabel("State", { exact: true }).selectOption("odisha");
    await editor.getByLabel("City", { exact: true }).fill("Bhubaneswar");
    await editor.getByLabel("Official website").fill("www.example.ac.in");
    await editor.getByLabel("Web address").fill(slug);
    await editor.getByRole("button", { name: "Add university" }).click();
    await expect(editor).toHaveURL(/\?created=1$/);
    await editor.getByLabel("PIN code").fill("751024");
    await editor.getByRole("button", { name: "Save", exact: true }).click();
    await expect(editor.getByText("Saved.", { exact: true })).toBeVisible();

    // An editor can't read the log: no menu link, and no page.
    await expect(
      editor.getByRole("navigation", { name: "Admin sections" }),
    ).not.toContainText("Activity");
    const response = await editor.goto("/admin/activity");
    expect(response?.status()).toBe(404);
    await editor.close();

    // The admin sees both changes, newest first, with before and after.
    const admin = await browser.newPage();
    await signIn(admin, ADMIN);
    await admin
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link", { name: "Activity" })
      .click();
    await expect(
      admin.getByRole("heading", { name: "Activity" }),
    ).toBeVisible();
    await admin.getByLabel("Search").fill(slug);
    await admin.getByRole("button", { name: "Show" }).click();

    const entries = admin
      .getByRole("list", { name: "Activity entries" })
      .getByRole("listitem");
    await expect(entries).toHaveCount(2);
    await expect(entries.nth(0)).toContainText(`Edited ${name}: pincode.`);
    await expect(entries.nth(0)).toContainText("Test Editor");
    await expect(entries.nth(1)).toContainText(`Added ${name} (hidden).`);

    await entries.nth(0).getByText("Details").click();
    const row = entries.nth(0).getByRole("row", { name: /Pincode/ });
    await expect(row).toContainText("—");
    await expect(row).toContainText("751024");

    // The same entries from the university's own History link.
    await entries
      .nth(0)
      .getByRole("link", { name: "Full history of this record" })
      .click();
    await expect(admin.getByRole("heading", { name: /History/ })).toContainText(
      name,
    );
    await expect(
      admin
        .getByRole("list", { name: "Activity entries" })
        .getByRole("listitem"),
    ).toHaveCount(2);
    await admin.close();
  });

  test("sign-ins, and failed ones, are recorded", async ({ page }) => {
    // A wrong password first, then the right one.
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await signIn(page, ADMIN);

    await page.goto("/admin/activity?area=account&q=Test%20Admin");
    await expect(
      page.getByText("Failed sign-in for Test Admin: wrong password.").first(),
    ).toBeVisible();
    await expect(page.getByText("Test Admin signed in.").first()).toBeVisible();
  });

  test("a partner is kept out of the log", async ({ page }) => {
    await signIn(page, PARTNER, /\/partner/);
    await page.goto("/admin/activity");
    await expect(page).toHaveURL(/\/partner/);
  });
});
