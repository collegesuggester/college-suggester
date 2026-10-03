import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * My applications (DASH-02): the admin records an application on the lead,
 * the student's partner moves it along, and the student follows it.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};
const UNIVERSITY = "Test Institute of Technology";

/** A 10-digit mobile starting 9013… that no other test uses. */
function uniqueMobile() {
  return `9013${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

async function signIn(
  page: Page,
  path: "/admin/login" | "/partner/login",
  who: typeof ADMIN,
) {
  await page.goto(path);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test("an application is recorded, moved along, and followed by the student", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const phone = uniqueMobile();
  const name = `Applicant ${phone.slice(-4)}`;

  // The student's enquiry: the lead everyone works on.
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
  const code = new URL(page.url()).searchParams.get("ref") ?? "";

  // The admin gives it to the test partner and records an application.
  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await signIn(adminPage, "/admin/login", ADMIN);
  await adminPage.goto(`/admin/leads/${code}`);
  const option = adminPage
    .getByLabel("Partner")
    .locator("option", { hasText: "Test Partner" })
    .first();
  await adminPage
    .getByLabel("Partner")
    .selectOption((await option.getAttribute("value")) ?? "");
  await adminPage.getByRole("button", { name: "Assign" }).click();
  await expect(adminPage.getByText(/assigned to Test Partner/)).toBeVisible();

  const add = adminPage.locator("details", { hasText: "+ Add an application" });
  await add.locator("summary").click();
  await add.getByLabel("University").selectOption({ label: UNIVERSITY });
  await add.getByLabel("Course (optional)").fill("B.Tech CSE");
  await add.getByLabel("Application status").selectOption({ label: "Applied" });
  await add
    .getByLabel("Note for the student (optional)")
    .fill("Interview on 12 Oct");
  await add.getByRole("button", { name: "Add application" }).click();
  await expect(add.getByText("Added.")).toBeVisible();
  const recorded = adminPage
    .getByRole("list", { name: "Applications" })
    .getByRole("listitem");
  await expect(recorded).toContainText(`${UNIVERSITY}, B.Tech CSE`);
  await expect(recorded).toContainText("Applied");
  // It is in the lead's history too.
  await expect(
    adminPage.getByText(
      `Application added: ${UNIVERSITY}, B.Tech CSE: Applied`,
    ),
  ).toBeVisible();
  await admin.close();

  // The partner moves it to "Offer received" from their sheet.
  const partner = await browser.newContext();
  const partnerPage = await partner.newPage();
  await signIn(partnerPage, "/partner/login", PARTNER);
  const row = partnerPage.getByRole("listitem").filter({ hasText: name });
  await row.getByText("Applications (1)").click();
  const item = row
    .getByRole("list", { name: "Applications" })
    .getByRole("listitem");
  await item.getByRole("button", { name: "Change" }).click();
  await item
    .getByLabel("Application status")
    .selectOption({ label: "Offer received" });
  await item.getByRole("button", { name: "Save" }).click();
  await expect(item.getByText("Saved.")).toBeVisible();
  await partner.close();

  // The student signs in and sees where it has got to, with the note.
  await page.goto("/login/student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/student");

  await page.goto("/student/applications");
  const mine = page
    .getByRole("list", { name: "My applications" })
    .getByRole("listitem");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText(UNIVERSITY);
  await expect(mine).toContainText("B.Tech CSE");
  await expect(mine).toContainText("Offer received");
  await expect(mine).toContainText(
    "Note from your mentor: Interview on 12 Oct",
  );
});

test("a student with no applications is pointed to My colleges", async ({
  page,
}) => {
  const phone = uniqueMobile();
  await page.goto("/login/student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/student");

  await page.goto("/student/applications");
  await expect(page.getByText("No applications yet.")).toBeVisible();
  await expect(
    page
      .locator("section", { hasText: "No applications yet." })
      .getByRole("link", { name: "My colleges" }),
  ).toBeVisible();
});
