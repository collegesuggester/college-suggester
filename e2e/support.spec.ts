import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * Students' questions (R12): a student asks, their mentor answers, the
 * student reads the answer and closes the question; nobody else can open it.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};

/** A 10-digit mobile starting 9017… that no other test uses. */
function uniqueMobile() {
  return `9017${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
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

async function signInStudent(page: Page, phone: string) {
  await page.goto("/login/student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/student");
}

test("a student asks, their mentor answers, the student closes it", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const phone = uniqueMobile();
  const name = `Asker ${phone.slice(-4)}`;
  const subject = `Hostel fees ${phone.slice(-4)}`;

  // The student's enquiry, given to the test partner.
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
  const lead = new URL(page.url()).searchParams.get("ref") ?? "";
  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await signIn(adminPage, "/admin/login", ADMIN);
  await adminPage.goto(`/admin/leads/${lead}`);
  const option = adminPage
    .getByLabel("Partner")
    .locator("option", { hasText: "Test Partner" })
    .first();
  await adminPage
    .getByLabel("Partner")
    .selectOption((await option.getAttribute("value")) ?? "");
  await adminPage.getByRole("button", { name: "Assign" }).click();
  await expect(adminPage.getByText(/assigned to Test Partner/)).toBeVisible();

  // The student asks.
  await signInStudent(page, phone);
  await page.goto("/student/support");
  await expect(page.getByText("You haven't asked anything yet.")).toBeVisible();
  await page.getByLabel("What is it about?").fill(subject);
  await page
    .getByLabel("Your question", { exact: true })
    .fill("Is the hostel fee included?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page).toHaveURL(/\/student\/support\/TK-\d{6}$/);
  const code = page.url().match(/TK-\d{6}/)![0];
  await expect(page.getByRole("heading", { name: subject })).toBeVisible();
  await expect(page.getByText("Waiting for a reply")).toBeVisible();

  // Their mentor sees it waiting, and answers.
  const partner = await browser.newContext();
  const partnerPage = await partner.newPage();
  await signIn(partnerPage, "/partner/login", PARTNER);
  await partnerPage
    .getByRole("navigation", { name: "Partner sections" })
    .getByRole("link", { name: /Questions/ })
    .click();
  await partnerPage.getByRole("link", { name: new RegExp(subject) }).click();
  await expect(partnerPage).toHaveURL(
    new RegExp(`/partner/questions/${code}$`),
  );
  await partnerPage
    .getByLabel(/Your answer/)
    .fill("Yes, the hostel fee is included in the total.");
  await partnerPage.getByRole("button", { name: "Send answer" }).click();
  await expect(partnerPage.getByText("Sent.")).toBeVisible();
  await partner.close();

  // The admin sees it answered too.
  await adminPage.goto("/admin/support");
  await expect(
    adminPage.getByRole("listitem").filter({ hasText: code }),
  ).toContainText("Answered");
  await admin.close();

  // The student reads the answer and closes the question.
  await page.reload();
  const thread = page.getByRole("list", { name: "Conversation" });
  await expect(thread).toContainText("Yes, the hostel fee is included");
  await expect(page.getByText(`${code} · Answered`)).toBeVisible();
  await page.getByRole("button", { name: "Close question" }).click();
  await expect(page.getByRole("button", { name: "Open again" })).toBeVisible();

  // Another student gets "not found".
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signInStudent(otherPage, uniqueMobile());
  const response = await otherPage.goto(`/student/support/${code}`);
  expect(response?.status()).toBe(404);
  await other.close();
});
