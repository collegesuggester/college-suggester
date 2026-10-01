import { expect, type Page, test } from "@playwright/test";
import writeXlsxFile from "write-excel-file/node";

/**
 * Importing outside leads from a sheet (LEAD-05, 08, 08a). Test sheets are
 * built in memory. Accounts come from `npm run db:fixtures`.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

const XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/**
 * A mobile number no other test uses. parallelIndex stays one digit, unlike
 * workerIndex (see admin-add-lead.spec.ts).
 */
function mobile(seed: number) {
  return `8${String(Date.now()).slice(-7)}${test.info().parallelIndex}${seed}`;
}

async function sheet(rows: string[][], fileName = "leads.xlsx") {
  const buffer = await writeXlsxFile([
    {
      sheet: "Leads",
      data: rows.map((row) => row.map((value) => ({ value }))),
    },
  ]).toBuffer();
  return { name: fileName, mimeType: XLSX, buffer };
}

async function upload(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
  { consent = true }: { consent?: boolean } = {},
) {
  await page.goto("/admin/leads/import");
  await page.locator("#lead-file").setInputFiles(file);
  if (consent)
    await page
      .getByRole("checkbox", { name: /agreed to be contacted/ })
      .check();
  await page.getByRole("button", { name: "Check the sheet" }).click();
}

const HEADINGS = ["Student Name *", "Mobile Number *", "Source", "Remarks"];

test.describe("Import leads", () => {
  test("checks a sheet, reports every kind of row, then imports it", async ({
    page,
  }) => {
    const fresh = mobile(1);
    const existing = mobile(2);
    const stamp = String(Date.now()).slice(-6);
    await signIn(page);

    // A student already in the CRM, with a partner.
    await page.goto("/admin/leads/new");
    await page.getByLabel("Student name").fill(`Already Here ${stamp}`);
    await page.getByLabel("Mobile number").fill(existing);
    await page.getByLabel("Give to partner").selectOption({ index: 1 });
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Add lead" }).click();
    await expect(page.getByText(/Added as LD-\d+/)).toBeVisible();

    const file = await sheet([
      HEADINGS,
      [`Vendor Lead ${stamp}`, fresh, "", "Called back"],
      ["Bad Number", "98765432", "", ""],
      [`Vendor Lead again ${stamp}`, fresh, "", ""],
      [`Renamed ${stamp}`, existing, "Google", ""],
      ["Wrong Source", mobile(3), "TikTok", ""],
    ]);

    // Nothing is read until the admin confirms the students agreed.
    await upload(page, file, { consent: false });
    await expect(
      page.getByText("Confirm that these students agreed to be contacted."),
    ).toBeVisible();

    await page.locator("#lead-file").setInputFiles(file);
    await page
      .getByLabel("Where did these leads come from?")
      .selectOption("facebook");
    await page.getByLabel("Campaign", { exact: true }).fill("Sept ads");
    await page.getByRole("checkbox", { name: /Test Partner/ }).check();
    await page
      .getByRole("checkbox", { name: /agreed to be contacted/ })
      .check();
    await page.getByRole("button", { name: "Check the sheet" }).click();

    // The preview says what would happen and saves nothing.
    await expect(page).toHaveURL(/\/admin\/leads\/import\/[0-9a-f-]{36}$/);
    const counts = page.locator("dl");
    await expect(
      counts.getByText("New leads").locator("xpath=.."),
    ).toContainText("1");
    await expect(
      counts.getByText("Already in the CRM").locator("xpath=.."),
    ).toContainText("1");
    await expect(
      counts.getByText("Kept with their partner").locator("xpath=.."),
    ).toContainText("1");
    await expect(
      counts.getByText("Invalid rows").locator("xpath=.."),
    ).toContainText("2");
    await expect(
      counts.getByText("Repeated in the sheet").locator("xpath=.."),
    ).toContainText("1");
    await expect(
      page.getByText("Mobile number has 8 digits (it needs 10)."),
    ).toBeVisible();
    await expect(
      page.getByText(/Source "TikTok" isn't one of the sources/),
    ).toBeVisible();
    await expect(page.getByText(/They keep the student/)).toBeVisible();

    await page.goto(`/admin?q=${fresh}`);
    await expect(page.getByText(`Vendor Lead ${stamp}`)).toHaveCount(0);

    // Back to the preview and confirm.
    await page.goBack();
    await page.getByRole("button", { name: "Import the leads" }).click();
    await expect(
      page.getByText(
        /Imported: 1 new lead, 1 already in the CRM \(1 kept with their partner\)/,
      ),
    ).toBeVisible();

    // The new lead is in the inbox, given to the chosen partner.
    await page.goto(`/admin?q=${fresh}`);
    const row = page
      .getByRole("listitem")
      .filter({ hasText: `Vendor Lead ${stamp}` });
    await expect(row).toBeVisible();
    await expect(row.getByText("Test Partner")).toBeVisible();

    // It is in the history, and can't be applied twice.
    await page.goto("/admin/leads/import");
    await expect(page.getByText("Imported").first()).toBeVisible();
  });

  test("recognises other sheets' column names and lets the admin match the rest", async ({
    page,
  }) => {
    const stamp = String(Date.now()).slice(-6);
    const csv = `Full Name,Contact No.,Ad Name,Hobby\nCsv Student ${stamp},${mobile(4)},Reels,Cricket\n`;
    await signIn(page);
    await upload(page, {
      name: "vendor.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });

    // "Full Name" and "Contact No." were recognised; "Hobby" is left over.
    await expect(page).toHaveURL(/\/admin\/leads\/import\/[0-9a-f-]{36}$/);
    await expect(page.getByLabel("Student name *")).toHaveValue("0");
    await expect(page.getByLabel("Mobile number *")).toHaveValue("1");
    await expect(
      page.getByLabel("Campaign", { exact: true }).first(),
    ).toHaveValue("2");
    await expect(page.getByText(/Not matched yet: Hobby/)).toBeVisible();

    // Match the leftover column to Remarks and update the check.
    await page.getByLabel("Remarks").selectOption("3");
    await page.getByRole("button", { name: "Update the check" }).click();
    await expect(page.getByLabel("Remarks")).toHaveValue("3");
    await expect(page.getByText(/Not matched yet/)).toHaveCount(0);

    await page.getByRole("button", { name: "Import the leads" }).click();
    await expect(page.getByText(/Imported: 1 new lead/)).toBeVisible();
  });

  test("a sheet with no name or number column can't be imported until it is matched", async ({
    page,
  }) => {
    await signIn(page);
    await upload(
      page,
      await sheet(
        [
          ["Kid", "Digits"],
          ["Someone", mobile(5)],
        ],
        "odd.xlsx",
      ),
    );
    await expect(
      page.getByText(/Match the student name and mobile number column/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Import the leads" }),
    ).toHaveCount(0);

    await page.getByLabel("Student name *").selectOption("0");
    await page.getByLabel("Mobile number *").selectOption("1");
    await page.getByRole("button", { name: "Update the check" }).click();
    await expect(
      page.getByRole("button", { name: "Import the leads" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page).toHaveURL(/\/admin\/leads\/import$/);
  });

  test("a Google Sheets link that isn't Google's is refused", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/admin/leads/import");
    await page
      .getByLabel("Or a Google Sheets link")
      .fill("https://evil.example/spreadsheets/d/abc");
    await page
      .getByRole("checkbox", { name: /agreed to be contacted/ })
      .check();
    await page.getByRole("button", { name: "Check the sheet" }).click();
    await expect(page.getByText(/isn't a Google Sheets link/)).toBeVisible();
  });

  test("the template downloads, for admins only", async ({
    page,
    playwright,
  }) => {
    const signedOut = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    expect((await signedOut.get("/admin/leads/import/template")).status()).toBe(
      404,
    );
    await signedOut.dispose();

    await signIn(page);
    const response = await page.request.get("/admin/leads/import/template");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("spreadsheetml");
  });
});
