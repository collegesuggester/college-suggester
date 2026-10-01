import { expect, type Page, test } from "@playwright/test";

/**
 * Archiving, erasing and deleting leads, and moving or deleting a partner's
 * account. Accounts come from `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/**
 * A mobile number no other test uses: always 10 digits, so parallelIndex (one
 * digit, unlike workerIndex; see admin-add-lead.spec.ts) and one counter digit.
 */
let counter = 0;
function mobile() {
  counter += 1;
  return `7${String(Date.now()).slice(-7)}${test.info().parallelIndex}${counter % 10}`;
}

function stamp() {
  return `${String(Date.now()).slice(-6)}${test.info().workerIndex}`;
}

/** Adds a lead from the admin form; returns its code. */
async function addLead(
  page: Page,
  {
    name,
    phone,
    partnerCode,
  }: { name: string; phone: string; partnerCode?: string },
) {
  await page.goto("/admin/leads/new");
  await page.getByLabel("Student name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  if (partnerCode) {
    const select = page.getByLabel("Give to partner");
    const value = await select
      .locator("option", { hasText: partnerCode })
      .getAttribute("value");
    await select.selectOption(value!);
  }
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Add lead" }).click();
  const added = page.getByText(/Added as LD-\d+/);
  await expect(added).toBeVisible();
  return (await added.textContent())!.match(/LD-\d+/)![0];
}

/** A partner made through the real flow: apply, verify documents, approve. */
async function newPartner(page: Page, name: string) {
  await page.goto("/join-as-partner");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Mobile number").fill(mobile());
  await page
    .getByLabel("Email", { exact: true })
    .fill(`${stamp()}@example.test`);
  await page.getByLabel("City").fill("Cuttack");
  await page.getByRole("checkbox", { name: "Engineering" }).check();
  await page
    .getByRole("checkbox", { name: /College Suggester may keep the details/ })
    .check();
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText(/we have your application/)).toBeVisible();

  await page.goto("/admin/partners");
  await page
    .getByRole("link", { name: new RegExp(name) })
    .first()
    .click();
  await page.getByRole("button", { name: "Documents verified" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Approve and create account" })
    .click();
  const approved = page.getByText(/Approved as PT-\d+/);
  await expect(approved).toBeVisible();
  return (await approved.textContent())!.match(/PT-\d+/)![0];
}

test.describe("Archive and restore", () => {
  test("an archived lead leaves the inbox, shows in Archived, and comes back", async ({
    page,
  }) => {
    const name = `Archive Me ${stamp()}`;
    const phone = mobile();
    await signIn(page);
    const code = await addLead(page, { name, phone });

    await page.goto(`/admin/leads/${code}`);
    await page.getByLabel(/Archive: hide/).fill("Duplicate enquiry");
    await page.getByRole("button", { name: "Archive this lead" }).click();
    await expect(page.getByText(/1 lead archived/)).toBeVisible();

    await page.goto(`/admin?q=${phone}`);
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);

    await page.goto(`/admin?q=${phone}&archived=1`);
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    await page.goto(`/admin/leads/${code}`);
    await expect(page.getByText("Archived", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Restore to the inbox" }).click();
    await expect(page.getByText(/1 lead restored/)).toBeVisible();

    await page.goto(`/admin?q=${phone}`);
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  });
});

test.describe("Erase a student's details", () => {
  test("clears the name and number, keeps the lead, and frees the number", async ({
    page,
  }) => {
    const name = `Erase Me ${stamp()}`;
    const phone = mobile();
    await signIn(page);
    const code = await addLead(page, { name, phone });

    await page.goto(`/admin/leads/${code}`);
    await page
      .getByRole("button", { name: /Erase the student.s details…/ })
      .click();

    // Not without the confirmation.
    await page
      .getByRole("button", { name: /^Erase the student.s details$/ })
      .click();
    await expect(
      page.getByText("Confirm that this can't be undone."),
    ).toBeVisible();

    await page
      .getByLabel("Note about the erase request")
      .fill("Asked by email");
    await page.getByRole("checkbox", { name: /can.t be undone/ }).check();
    await page
      .getByRole("button", { name: /^Erase the student.s details$/ })
      .click();
    await expect(page.getByText(/details were erased/)).toBeVisible();

    await page.goto(`/admin/leads/${code}`);
    await expect(
      page.getByRole("heading", { name: /Erased at the student/ }),
    ).toBeVisible();
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);

    // The number is free again: the same student can enquire as a new lead.
    const again = await addLead(page, { name: `Back ${stamp()}`, phone });
    expect(again).not.toBe(code);
  });
});

test.describe("Delete as spam", () => {
  test("removes junk for good, but never a lead a partner has held", async ({
    page,
  }) => {
    const junk = `Junk ${stamp()}`;
    const kept = `Kept ${stamp()}`;
    const junkPhone = mobile();
    const keptPhone = mobile();
    await signIn(page);
    const junkCode = await addLead(page, { name: junk, phone: junkPhone });
    const keptCode = await addLead(page, {
      name: kept,
      phone: keptPhone,
      partnerCode: "PT-001",
    });

    // A lead a partner holds can't be deleted: the page says why.
    await page.goto(`/admin/leads/${keptCode}`);
    await expect(
      page.getByText(/A partner has held this student/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Delete as spam…" }),
    ).toHaveCount(0);

    // Junk: two steps, and the second asks for the confirmation.
    await page.goto(`/admin/leads/${junkCode}`);
    await page.getByRole("button", { name: "Delete as spam…" }).click();
    await page.getByRole("button", { name: "Delete this lead" }).click();
    await expect(
      page.getByText("Confirm that this can't be undone."),
    ).toBeVisible();
    await page.getByRole("checkbox", { name: /can.t be undone/ }).check();
    // Wait for the server to answer before leaving the page.
    await Promise.all([
      page.waitForResponse(
        (response) => response.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Delete this lead" }).click(),
    ]);

    await page.goto(`/admin?q=${junkPhone}`);
    await expect(page.getByText(junk, { exact: true })).toHaveCount(0);
    const gone = await page.request.get(`/admin/leads/${junkCode}`);
    expect(gone.status()).toBe(404);
  });

  test("from the inbox, skips the leads a partner has held", async ({
    page,
  }) => {
    const label = stamp();
    await signIn(page);
    const free = await addLead(page, {
      name: `Bulk Free ${label}`,
      phone: mobile(),
    });
    await addLead(page, {
      name: `Bulk Held ${label}`,
      phone: mobile(),
      partnerCode: "PT-001",
    });

    await page.goto(`/admin?q=Bulk`);
    // Only this test's two leads.
    const rows = page
      .getByRole("listitem")
      .filter({ hasText: `Bulk` })
      .filter({ hasText: label });
    await expect(rows).toHaveCount(2);
    for (const box of await rows.getByRole("checkbox").all()) await box.check();

    await page.getByRole("button", { name: "Delete as spam…" }).click();
    await page
      .getByRole("checkbox", { name: /Delete the selected leads/ })
      .check();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText(/1 lead deleted\. 1 skipped/)).toBeVisible();

    expect((await page.request.get(`/admin/leads/${free}`)).status()).toBe(404);
  });
});

test.describe("A partner's account", () => {
  test("one that never did anything can be deleted", async ({ page }) => {
    await signIn(page);
    const code = await newPartner(page, `Unused Partner ${stamp()}`);

    await page.goto(`/admin/partners/${code}`);
    await expect(
      page.getByText(/never held a lead or signed in/),
    ).toBeVisible();
    await page.getByRole("button", { name: "Delete this partner" }).click();
    await expect(
      page.getByText("Confirm that this can't be undone."),
    ).toBeVisible();
    await page.getByRole("checkbox", { name: /can.t be undone/ }).check();
    await page.getByRole("button", { name: "Delete this partner" }).click();
    await expect(page).toHaveURL(/\/admin\/partners$/);

    expect((await page.request.get(`/admin/partners/${code}`)).status()).toBe(
      404,
    );
  });

  test("one that holds leads must move them first; after that it is suspended, not deleted", async ({
    page,
  }) => {
    const partnerName = `Leaving Partner ${stamp()}`;
    const leadName = `Held Lead ${stamp()}`;
    const phone = mobile();
    await signIn(page);
    const partnerCode = await newPartner(page, partnerName);
    await addLead(page, { name: leadName, phone, partnerCode });

    await page.goto(`/admin/partners/${partnerCode}`);
    await expect(page.getByText(/They still hold leads/)).toBeVisible();

    await page.getByLabel(/Give all 1 lead to/).selectOption("unassigned");
    await page.getByRole("button", { name: "Move the leads" }).click();
    await expect(
      page.getByText(/1 lead moved back to unassigned/),
    ).toBeVisible();

    // The lead is unassigned now, with the move in its history.
    await page.goto(`/admin?assignee=unassigned&q=${phone}`);
    await expect(page.getByText(leadName, { exact: true })).toBeVisible();

    // They worked on a lead, so the account stays on record.
    await page.goto(`/admin/partners/${partnerCode}`);
    await expect(page.getByText(/part of the record/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Delete this partner" }),
    ).toHaveCount(0);
  });
});
