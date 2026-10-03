import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * Sales the client pays partners for, and payments made outside the website
 * (Phase 2: "Send payment link"; ADM-03). Bought with the practice gateway.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};

/** A 10-digit mobile starting 9015… that no other test uses. */
function uniqueMobile() {
  return `9015${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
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

async function verify(page: Page, phone: string) {
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
}

test("a student who buys through a partner's link becomes that partner's sale", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);

  // The partner copies their Standard link.
  const partner = await browser.newContext();
  const partnerPage = await partner.newPage();
  await signIn(partnerPage, "/partner/login", PARTNER);
  await partnerPage
    .getByText("Payment links: send a student a plan to buy")
    .click();
  const links = partnerPage.getByRole("list", { name: "Payment links" });
  const standard = links
    .getByRole("listitem")
    .filter({ hasText: "Standard ·" });
  const url = (await standard.locator("span.truncate").textContent())!.trim();
  expect(url).toMatch(/\/checkout\/standard\?ref=PT-\d{3,}$/);
  const path = new URL(url).pathname + new URL(url).search;

  // A new student opens it, signs in, and comes back to the same checkout.
  const phone = uniqueMobile();
  const name = `Link Student ${phone.slice(-4)}`;
  await page.goto(path);
  await expect(page).toHaveURL((u) => u.pathname === "/login/student");
  await verify(page, phone);
  await expect(page).toHaveURL(
    (u) => u.pathname === "/checkout/standard" && u.searchParams.has("ref"),
  );
  await page.getByLabel("Student's name").fill(name);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Continue to pay ₹5,000" }).click();
  await expect(page).toHaveURL(/\/student\/orders\/ORD-\d{4}-\d{6}$/);
  const code = page.url().match(/ORD-\d{4}-\d{6}/)![0];
  await page.getByRole("button", { name: "Pay ₹5,000" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome to College Suggester!" }),
  ).toBeVisible();

  // The student is now the partner's, marked as their sale.
  await partnerPage.reload();
  const row = partnerPage.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText("Paid · Standard · your sale")).toBeVisible();
  await partner.close();

  // The admin sees who the sale is credited to.
  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await signIn(adminPage, "/admin/login", ADMIN);
  await adminPage.goto(`/admin/payments?q=${code}`);
  await expect(
    adminPage.getByRole("listitem").filter({ hasText: code }),
  ).toContainText(/sale credited to PT-\d{3,}/);
  await admin.close();
});

test("the admin records an offline payment and completes the plan", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const phone = uniqueMobile();
  const name = `Cash Student ${phone.slice(-4)}`;

  // The student only ever enquired; they paid at the office.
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
  const form = adminPage.locator("details", {
    hasText: "+ Record an offline payment",
  });
  await form.locator("summary").click();
  await form.getByLabel("Plan").selectOption({ index: 1 });
  await form.getByLabel("Amount received (₹)").fill("4,500");
  await form.getByLabel("Paid by").selectOption({ label: "Cash" });
  await form.getByLabel("Reference (optional)").fill("Receipt 117");
  await form.getByRole("button", { name: "Record payment" }).click();
  await expect(form.getByText(/Recorded as ORD-\d{4}-\d{6}/)).toBeVisible();

  const orders = adminPage.getByRole("list", { name: "Orders" });
  await expect(orders).toContainText("Paid");
  await expect(orders).toContainText("₹4,500");
  await expect(orders).toContainText("Offline, cash");
  await expect(
    adminPage.getByText(
      /Offline payment recorded: ₹4,500 by Cash \(Receipt 117\)/,
    ),
  ).toBeVisible();

  // The plan is finished: mark it completed.
  await orders
    .getByLabel(/Plan status for/)
    .selectOption({ label: "Plan completed" });
  await orders.getByRole("button", { name: "Update plan" }).click();
  await expect(orders.getByText("Saved.")).toBeVisible();
  await adminPage.reload();
  await expect(
    adminPage
      .getByRole("list", { name: "Orders" })
      .locator("span", { hasText: "Plan completed" }),
  ).toBeVisible();
  await admin.close();

  // The student signs in for the first time and finds the plan there.
  await page.goto("/login/student");
  await verify(page, phone);
  await expect(page).toHaveURL((u) => u.pathname === "/student");
  await page.goto("/student/subscription");
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.getByText("₹4,500")).toBeVisible();
});
