import { expect, type Page, test } from "@playwright/test";
import readXlsxFile from "read-excel-file/node";

/**
 * An admin adding one lead by hand (LEAD-08b). Accounts come from
 * `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/**
 * A mobile number no other test uses. parallelIndex, not workerIndex: it stays
 * one digit (workers: 4), while workerIndex grows past 9 when a failed test
 * restarts its worker, which would make the number 11 digits long.
 */
function uniqueMobile() {
  return `9${String(Date.now()).slice(-8)}${test.info().parallelIndex}`;
}

test.describe("Add a lead", () => {
  test("needs the consent tick, then adds the lead and gives it to a partner", async ({
    page,
  }) => {
    const mobile = uniqueMobile();
    const name = `Walk In ${mobile}`;
    await signIn(page, ADMIN);
    await page.getByRole("link", { name: "Add a lead" }).click();
    await expect(page).toHaveURL(/\/admin\/leads\/new$/);

    await page.getByLabel("Student name").fill(name);
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByLabel("Course interested in").fill("B.Tech CSE");
    await page.getByLabel("12th %").fill("72.5");
    await page
      .getByLabel("Where did this lead come from?")
      .selectOption("walk_in");
    await page.getByLabel("Give to partner").selectOption({ index: 1 });

    // No consent, no lead.
    await page.getByRole("button", { name: "Add lead" }).click();
    await expect(
      page.getByText("Confirm that the student agreed to be contacted."),
    ).toBeVisible();
    // What was typed is still there.
    await expect(page.getByLabel("Student name")).toHaveValue(name);

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Add lead" }).click();
    await expect(page.getByText(/Added as LD-\d+/)).toBeVisible();
    // Ready for the next call.
    await expect(page.getByLabel("Student name")).toHaveValue("");

    // The same number again is never a second lead, and stays with the partner.
    await page.getByLabel("Student name").fill(`${name} again`);
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Add lead" }).click();
    await expect(
      page.getByText(/already in the CRM as LD-\d+, with Test Partner/),
    ).toBeVisible();

    // The lead is in the inbox, source and partner as entered.
    await page.goto(`/admin?q=${mobile}`);
    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row).toBeVisible();
    await expect(row.getByText("Test Partner")).toBeVisible();
  });

  test("a content editor can't add leads", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(EDITOR.email);
    await page.getByLabel("Password").fill(EDITOR.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => !url.pathname.endsWith("/login"));
    await page.goto("/admin/leads/new");
    await expect(page.getByText("Your account can’t add leads.")).toBeVisible();
  });
});

test.describe("Export to Excel", () => {
  test("downloads the leads on screen, with formulas made harmless", async ({
    page,
  }) => {
    const mobile = uniqueMobile();
    const name = `=1+1 Export ${mobile}`;
    await signIn(page, ADMIN);
    await page.goto("/admin/leads/new");
    await page.getByLabel("Student name").fill(name);
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Add lead" }).click();
    await expect(page.getByText(/Added as LD-\d+/)).toBeVisible();

    // The button on the inbox carries the search that is on screen.
    await page.goto(`/admin?q=${mobile}`);
    const href = await page
      .getByRole("link", { name: "Export to Excel" })
      .getAttribute("href");
    expect(href).toContain(`q=${mobile}`);

    const response = await page.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("spreadsheetml");
    expect(response.headers()["content-disposition"]).toMatch(
      /attachment; filename="leads-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    expect(response.headers()["cache-control"]).toBe("no-store");

    const sheets = await readXlsxFile(await response.body());
    const rows = sheets[0]!.data;
    expect(rows[0]![0]).toBe("Lead ID");
    // Only the one lead searched for, and its name can't run as a formula.
    expect(rows).toHaveLength(2);
    expect(rows[1]![2]).toBe(`'${name}`);
  });

  test("is closed to partners and to anyone signed out", async ({
    browser,
    playwright,
  }) => {
    const signedOut = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    expect((await signedOut.get("/admin/leads/export")).status()).toBe(403);
    await signedOut.dispose();

    // A partner holds "leads.read" for their own leads, but never exports.
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/partner/login");
    await page.getByLabel("Email").fill("partner@example.test");
    await page
      .getByLabel("Password", { exact: true })
      .fill("test-partner-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    expect((await page.request.get("/admin/leads/export")).status()).toBe(403);
    await context.close();
  });
});
