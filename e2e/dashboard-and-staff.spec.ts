import { expect, type Page, test } from "@playwright/test";

/**
 * The dashboard (A1) and staff accounts (A21). Accounts come from
 * `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const SUPER = { email: "super@example.test", password: "test-super-password" };
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

test.describe("Dashboard", () => {
  test("shows what needs attention, to staff who may see leads", async ({
    page,
  }) => {
    await signIn(page, ADMIN);
    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    for (const label of [
      "Leads today",
      "Not assigned yet",
      "Assigned, not contacted",
      "Partner applications waiting",
      "Call and WhatsApp taps today",
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(
      page.getByRole("heading", { name: /Where leads came from/ }),
    ).toBeVisible();
  });

  test("is closed to a content editor, who never sees student details", async ({
    page,
  }) => {
    await signIn(page, EDITOR);
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    expect((await page.request.get("/admin/dashboard")).status()).toBe(404);
  });
});

test.describe("Staff accounts", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "Creates accounts: one project is enough");
  });

  test("an Admin can't manage staff, and has no menu link for it", async ({
    page,
  }) => {
    await signIn(page, ADMIN);
    await expect(page.getByRole("link", { name: "Staff" })).toHaveCount(0);
    expect((await page.request.get("/admin/users")).status()).toBe(404);
  });

  test("a Super Admin adds an editor with a one-time password, then suspends them", async ({
    page,
    browser,
  }) => {
    const email = `new-editor-${String(Date.now()).slice(-7)}@example.test`;
    await signIn(page, SUPER);
    await page.getByRole("link", { name: "Staff" }).click();

    // Only the two everyday roles are offered.
    await expect(page.locator("#staff-role")).toBeVisible();
    const roles = await page.locator("#staff-role option").allTextContents();
    expect(roles).toHaveLength(2);
    expect(roles.join(" ")).not.toContain("Super Admin");

    await page.getByLabel("Name").fill("New Editor");
    await page.getByLabel("Email").fill("nope");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(`Account created for ${email}.`)).toBeVisible();
    const password = (await page.locator("dd.font-mono").textContent())!.trim();
    expect(password.length).toBeGreaterThanOrEqual(20);

    // An email already in use is refused.
    await page.getByLabel("Name").fill("Same Again");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByText("That email already has an account."),
    ).toBeVisible();

    // They sign in with it, and are asked to choose their own.
    const context = await browser.newContext();
    const editorPage = await context.newPage();
    await signIn(editorPage, { email, password });
    await expect(editorPage).toHaveURL(/\/admin\/change-password$/);

    // Suspended: locked out on their next request.
    await page.goto("/admin/users");
    const row = page.getByRole("listitem").filter({ hasText: email });
    await row.getByRole("button", { name: /Suspend/ }).click();
    await expect(row.getByText(/signed out everywhere/)).toBeVisible();
    await editorPage.goto("/admin");
    await expect(editorPage).toHaveURL(/\/admin\/login$/);
    await context.close();

    // Nobody suspends themselves: there is no button on their own row.
    const own = page.getByRole("listitem").filter({ hasText: SUPER.email });
    await expect(own.getByRole("button")).toHaveCount(0);
  });
});
