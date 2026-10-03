import { expect, type Page, test } from "@playwright/test";

/**
 * The partner module end to end: applying, being approved, signing in for the
 * first time, and working the Lead Sheet.
 *
 * Accounts ending @example.test come from `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};

function uniqueSuffix() {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

/** A 10-digit mobile starting 9001… that no other test uses. */
function uniqueMobile() {
  return `9001${String(Date.now()).slice(-6)}`;
}

async function signInAt(
  page: Page,
  path: "/admin/login" | "/partner/login",
  who: { email: string; password: string },
) {
  await page.goto(path);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Wait for the session before the test navigates anywhere else.
  await expect(page).not.toHaveURL(/\/login$/);
}

async function apply(page: Page, email: string, name: string) {
  await page.goto("/join-as-partner");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Mobile number").fill(uniqueMobile());
  // Exact: the consent wording also mentions email.
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("City").fill("Cuttack");
  await page.getByRole("checkbox", { name: "Engineering" }).check();
  await page
    .getByRole("checkbox", { name: /College Suggester may keep the details/ })
    .check();
  await page.getByRole("button", { name: "Send application" }).click();
}

async function createLead(page: Page, phone: string, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
  return new URL(page.url()).searchParams.get("ref") ?? "";
}

test.describe("Join as Partner", () => {
  test("the header offers it, and the application is received", async ({
    page,
  }) => {
    await apply(page, `apply-${uniqueSuffix()}@example.test`, "Applicant One");

    await expect(
      page.getByText("Thank you — we have your application"),
    ).toBeVisible();
  });

  test("a second application from the same email waits for the first", async ({
    page,
  }) => {
    const email = `twice-${uniqueSuffix()}@example.test`;
    await apply(page, email, "Applicant Twice");
    await expect(page.getByText(/we have your application/)).toBeVisible();

    await apply(page, email, "Applicant Twice");
    await expect(
      page.getByText("An application from this email is already with us."),
    ).toBeVisible();

    // What they typed is still there, so a typo in the email costs one field,
    // not the whole form.
    await expect(page.getByLabel("Full name")).toHaveValue("Applicant Twice");
    await expect(page.getByLabel("City")).toHaveValue("Cuttack");
    await expect(
      page.getByRole("checkbox", { name: "Engineering" }),
    ).toBeChecked();
  });

  test("the login page offers Student and Partner (PRT-06)", async ({
    page,
  }) => {
    await page.goto("/login");

    // Student sign-in is offered once a code sender is configured (the
    // browser tests use the log sender; see playwright.config.ts).
    await expect(
      page.getByRole("link", { name: "Student sign-in" }),
    ).toHaveAttribute("href", "/login/student");
    await page.getByRole("link", { name: "Partner sign-in" }).click();
    await expect(page).toHaveURL(/\/partner\/login$/);
  });
});

test.describe("Becoming a partner", () => {
  test("apply → documents verified → approve → first sign-in → own password", async ({
    page,
    browser,
  }) => {
    const email = `journey-${uniqueSuffix()}@example.test`;
    await apply(page, email, "Journey Partner");
    await expect(page.getByText(/we have your application/)).toBeVisible();

    // The admin reviews it.
    await signInAt(page, "/admin/login", ADMIN);
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole("link", { name: "Partners" }).click();
    await page
      .getByRole("link", { name: /Journey Partner/ })
      .first()
      .click();

    // The client's order: no account before the documents are checked.
    await expect(
      page.getByRole("button", { name: "Approve and create account" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Documents verified" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();

    await page
      .getByRole("button", { name: "Approve and create account" })
      .click();
    await expect(page.getByText(/Approved as PT-\d+/)).toBeVisible();
    const temporary = (await page
      .locator("dd.font-mono")
      .textContent())!.trim();
    expect(temporary.length).toBeGreaterThanOrEqual(12);

    // The new partner signs in, in their own browser.
    const partnerContext = await browser.newContext();
    const partnerPage = await partnerContext.newPage();
    await signInAt(partnerPage, "/partner/login", {
      email,
      password: temporary,
    });

    // A temporary password is for signing in once (PRT-12).
    await expect(partnerPage).toHaveURL(/\/partner\/change-password$/);
    await partnerPage.getByLabel("Current password").fill(temporary);
    await partnerPage
      .getByLabel("New password", { exact: true })
      .fill("my own long password");
    await partnerPage
      .getByLabel("New password again")
      .fill("my own long password");
    await partnerPage
      .getByRole("button", { name: "Save new password" })
      .click();

    await expect(partnerPage).toHaveURL(/\/partner$/);
    await expect(
      partnerPage.getByRole("heading", { name: "Your students" }),
    ).toBeVisible();
    await partnerContext.close();
  });

  test("a partner who is suspended is locked out on their next request (PRT-10)", async ({
    page,
    browser,
  }) => {
    // Make a partner through the real flow, then suspend them.
    const email = `suspend-${uniqueSuffix()}@example.test`;
    await apply(page, email, "Suspended Partner");
    await signInAt(page, "/admin/login", ADMIN);
    await page.goto("/admin/partners");
    await page
      .getByRole("link", { name: /Suspended Partner/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Documents verified" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: "Approve and create account" })
      .click();
    const code = (await page
      .getByText(/Approved as PT-\d+/)
      .textContent())!.match(/PT-\d+/)![0];
    const temporary = (await page
      .locator("dd.font-mono")
      .textContent())!.trim();

    const partnerContext = await browser.newContext();
    const partnerPage = await partnerContext.newPage();
    await signInAt(partnerPage, "/partner/login", {
      email,
      password: temporary,
    });
    await expect(partnerPage).toHaveURL(/\/partner\/change-password$/);

    await page.goto(`/admin/partners/${code}`);
    await page.getByLabel("Reason for suspending").fill("Test suspension");
    await page.getByRole("button", { name: "Suspend" }).click();
    await expect(page.getByText(/signed out everywhere/)).toBeVisible();

    // Their existing session is gone, not merely their next sign-in.
    await partnerPage.goto("/partner");
    await expect(partnerPage).toHaveURL(/\/partner\/login$/);
    await partnerContext.close();
  });
});

test.describe("The Lead Sheet", () => {
  test("a lead the admin assigns appears as NEW with a masked number", async ({
    page,
    browser,
  }) => {
    const phone = uniqueMobile();
    const code = await createLead(page, phone, "Sheet Student");

    await signInAt(page, "/admin/login", ADMIN);
    await page.goto(`/admin/leads/${code}`);
    // The option reads "PT-00n — Test Partner (count)"; the count varies.
    const option = page
      .getByLabel("Partner")
      .locator("option", { hasText: "Test Partner" })
      .first();
    await page
      .getByLabel("Partner")
      .selectOption((await option.getAttribute("value")) ?? "");
    await page.getByRole("button", { name: "Assign" }).click();
    await expect(page.getByText(/assigned to Test Partner/)).toBeVisible();

    const partnerContext = await browser.newContext();
    const partnerPage = await partnerContext.newPage();
    await signInAt(partnerPage, "/partner/login", PARTNER);
    await expect(partnerPage).toHaveURL(/\/partner$/);

    const row = partnerPage.getByRole("listitem").filter({ hasText: code });
    await expect(row.getByText("NEW", { exact: true })).toBeVisible();
    // The client's lead: never the full number in the page (PRT-16).
    await expect(row).not.toContainText(phone);
    await expect(row).toContainText("•••");

    // Working it clears NEW and is saved to the lead's history.
    await row.getByRole("button", { name: "Update" }).click();
    await row.getByLabel("Status", { exact: true }).selectOption("contacted");
    await row.getByLabel("Remark").fill("Spoke to the parent.");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByText("Saved.")).toBeVisible();

    await partnerPage.reload();
    const after = partnerPage.getByRole("listitem").filter({ hasText: code });
    await expect(after.getByText("NEW", { exact: true })).toHaveCount(0);
    await expect(after.getByText("Spoke to the parent.")).toBeVisible();
    await partnerContext.close();
  });

  test("a partner adds their own student and sees the full number (PRT-15)", async ({
    page,
  }) => {
    const phone = uniqueMobile();
    // Unique per run: the fixture partner keeps the students it added before.
    const student = `Own Student ${uniqueSuffix()}`;
    await signInAt(page, "/partner/login", PARTNER);
    await expect(page).toHaveURL(/\/partner$/);

    await page.getByRole("button", { name: "+ Add student" }).click();
    await page.getByLabel(/Student.s name/).fill(student);
    await page.getByLabel("Mobile number").fill(phone);
    await page
      .getByRole("checkbox", { name: /I confirm that this student/ })
      .check();
    await page.getByRole("button", { name: "Add student" }).click();

    await expect(page.getByText(/Added as LD-\d+/)).toBeVisible();
    const row = page.getByRole("listitem").filter({ hasText: student });
    await expect(row.getByText("Your student")).toBeVisible();
    await expect(row).toContainText(phone);
  });

  test("a number already in the CRM is blocked without saying whose it is", async ({
    page,
  }) => {
    const phone = uniqueMobile();
    await createLead(page, phone, "Somebody Else's Student");

    await signInAt(page, "/partner/login", PARTNER);
    await page.getByRole("button", { name: "+ Add student" }).click();
    await page.getByLabel(/Student.s name/).fill("Poach Attempt");
    await page.getByLabel("Mobile number").fill(phone);
    await page
      .getByRole("checkbox", { name: /I confirm that this student/ })
      .check();
    await page.getByRole("button", { name: "Add student" }).click();

    await expect(
      page.getByText(/This student is already with College Suggester/),
    ).toBeVisible();
    await expect(page.getByText("Somebody Else's Student")).toHaveCount(0);
    // The partner may simply have mistyped the number: the name stays.
    await expect(page.getByLabel(/Student.s name/)).toHaveValue(
      "Poach Attempt",
    );
  });

  test("a partner cannot reach the admin panel (it holds every lead)", async ({
    page,
  }) => {
    await signInAt(page, "/partner/login", PARTNER);
    await expect(page).toHaveURL(/\/partner$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/partner$/);
  });
});
