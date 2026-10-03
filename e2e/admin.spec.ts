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

    // The email stays; only the password has to be typed again.
    await expect(page.getByLabel("Email")).toHaveValue(ADMIN.email);
    await expect(page.getByLabel("Password")).toHaveValue("");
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

    await page.getByLabel("Status", { exact: true }).selectOption("contacted");
    await page.getByLabel("Add a remark").fill("Called, wants B.Tech CSE.");
    await page.getByLabel("Next follow-up").fill("2026-10-15");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Saved.")).toBeVisible();
    // A saved remark leaves the box empty, so it can't be sent twice.
    await expect(page.getByLabel("Add a remark")).toHaveValue("");
    await page.reload();

    // The history keeps who did what, and the remark can't be edited away.
    await expect(page.getByText("Status: New → Contacted")).toBeVisible();
    // Shown twice on purpose: in the history, and as the latest remark.
    await expect(
      page.getByText("Called, wants B.Tech CSE.").first(),
    ).toBeVisible();
    await expect(page.getByText("Test Admin").first()).toBeVisible();
  });

  test("filtering by status narrows the list and stays in the address", async ({
    page,
  }) => {
    // Unique per run: a fixed number becomes an old repeat enquiry on a
    // database that has seen earlier runs, and falls off the first page.
    const stamp = String(Date.now());
    const name = `Filter Test ${stamp}`;
    await createLead(page, `9007${stamp.slice(-6)}`, name);
    await signIn(page, ADMIN);

    await page.getByRole("link", { name: /^New/ }).click();
    await expect(page).toHaveURL(/status=new/);

    // The search keeps the status that is already on.
    await page.getByLabel("Search leads").fill(name);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/status=new/);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });

  test("an unknown lead code is a real 404", async ({ page }) => {
    await signIn(page, ADMIN);
    const response = await page.goto("/admin/leads/LD-000000");
    expect(response?.status()).toBe(404);
  });

  test("searching by name finds that student, not every lead", async ({
    page,
  }) => {
    // Regression: stripping the digits out of a name left an empty phone
    // search, and every number "contains" an empty string.
    const name = `Findable ${Date.now()}`;
    await createLead(page, `9002${String(Date.now()).slice(-6)}`, name);
    await signIn(page, ADMIN);

    await page.getByLabel("Search leads").fill(name);
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page.getByText("1 shown")).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });
});

test.describe("Searching the inbox", () => {
  async function search(page: Page, text: string) {
    await page.getByLabel("Search leads").fill(text);
    await page.getByRole("button", { name: "Search" }).click();
  }

  test("finds a name whatever order the words are typed in", async ({
    page,
  }) => {
    const stamp = String(Date.now());
    const name = `Kaushal Order${stamp}`;
    await createLead(page, `9004${stamp.slice(-6)}`, name);
    await signIn(page, ADMIN);

    await search(page, `order${stamp}   kaushal`);

    await expect(page.getByText("1 shown")).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });

  test("finds a number however it is written", async ({ page }) => {
    const stamp = String(Date.now()).slice(-6);
    const mobile = `9005${stamp}`;
    const name = `Number Format ${stamp}`;
    await createLead(page, mobile, name);
    await signIn(page, ADMIN);

    // With a trunk zero and a space, as it is often read out.
    await search(page, `0${mobile.slice(0, 5)} ${mobile.slice(5)}`);
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    // With the country code and a dash.
    await search(page, `+91 ${mobile.slice(0, 5)}-${mobile.slice(5)}`);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });

  test("finds a lead code typed without its zeros", async ({ page }) => {
    const name = `Short Code ${Date.now()}`;
    const code = await createLead(
      page,
      `9006${String(Date.now()).slice(-6)}`,
      name,
    );
    await signIn(page, ADMIN);

    // LD-000042 → "ld 42"
    await search(page, `ld ${Number(code.slice(3))}`);

    await expect(page.getByText("1 shown")).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });

  test("asks for more digits rather than guessing", async ({ page }) => {
    await signIn(page, ADMIN);

    await search(page, "98");

    await expect(page.getByText("0 shown")).toBeVisible();
    await expect(page.getByText("Type a few more digits")).toBeVisible();
  });
});

test.describe("Who is working each lead", () => {
  function uniqueMobile() {
    return `9003${String(Date.now()).slice(-6)}`;
  }

  test("an unassigned lead says so in the inbox", async ({ page }) => {
    const name = `Nobody Yet ${Date.now()}`;
    await createLead(page, uniqueMobile(), name);
    await signIn(page, ADMIN);

    await page.getByLabel("Search leads").fill(name);
    await page.getByRole("button", { name: "Search" }).click();

    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row.getByText("Unassigned")).toBeVisible();
  });

  test("an assigned lead shows the partner's name and code in the inbox", async ({
    page,
  }) => {
    const name = `Given Out ${Date.now()}`;
    const code = await createLead(page, uniqueMobile(), name);
    await signIn(page, ADMIN);

    await page.goto(`/admin/leads/${code}`);
    const option = page
      .getByLabel("Partner")
      .locator("option", { hasText: "Test Partner" })
      .first();
    await page
      .getByLabel("Partner")
      .selectOption((await option.getAttribute("value")) ?? "");
    await page.getByRole("button", { name: "Assign" }).click();
    await expect(page.getByText(/assigned to Test Partner/)).toBeVisible();

    await page.goto("/admin");
    await page.getByLabel("Search leads").fill(name);
    await page.getByRole("button", { name: "Search" }).click();

    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row.getByText("Test Partner")).toBeVisible();
    await expect(row.getByText(/PT-\d+/)).toBeVisible();
    await expect(row.getByText("Unassigned")).toHaveCount(0);
  });

  test("the list narrows to the leads nobody is working", async ({ page }) => {
    await signIn(page, ADMIN);

    await page.getByLabel("Assigned to").selectOption("unassigned");
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/assignee=unassigned/);
    // Every row shown is unassigned; none names a partner. (Scoped to the rows:
    // the filter's own options list the partners' codes.)
    await expect(page.getByRole("listitem").getByText(/PT-\d+/)).toHaveCount(0);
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
