import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * Buying a plan (PAY-01, PAY-03): choose a plan → verify the mobile number →
 * your details → pay → "Welcome to College Suggester!".
 *
 * The browser tests run the practice gateway: no money moves, and the order
 * page offers "pay" and "fail" buttons instead of a payment window.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

/** A 10-digit mobile starting 9010… that no other test uses. */
function uniqueMobile() {
  return `9010${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

const onPath = (pathname: string) => (url: URL) => url.pathname === pathname;

/** From the plans page to the details step, signing in on the way. */
async function chooseStandardAndSignIn(page: Page, phone: string) {
  await page.goto("/plans");
  await page.locator('a[href$="/checkout/standard"]').first().click();

  // Not signed in yet: the OTP sign-in first, then straight back.
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/login/student" &&
      url.searchParams.get("next") === "/checkout/standard",
  );
  await expect(
    page.getByText("Verify your mobile number to continue with your plan."),
  ).toBeVisible();
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL(onPath("/checkout/standard"));
}

async function fillDetails(page: Page, name: string) {
  await page.getByLabel("Student's name").fill(name);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Continue to pay ₹5,000" }).click();
  await expect(page).toHaveURL(/\/student\/orders\/ORD-\d{4}-\d{6}$/);
}

test.describe("Buying a plan", () => {
  test("choose → sign in → details → pay → welcome, and the lead shows Paid", async ({
    page,
  }) => {
    // The whole journey, then an admin sign-in: longer than one page's test.
    test.setTimeout(90_000);
    const phone = uniqueMobile();
    await chooseStandardAndSignIn(page, phone);

    // The verified number is shown, not asked for again.
    await expect(
      page.getByText(`+91 ${phone.slice(0, 5)} ${phone.slice(5)}`),
    ).toBeVisible();
    await fillDetails(page, "Priya Nayak");
    const code = page.url().match(/ORD-\d{4}-\d{6}/)![0];

    await expect(
      page.getByRole("heading", { name: "Complete your payment" }),
    ).toBeVisible();
    await expect(page.getByText(/Practice mode: no money moves/)).toBeVisible();
    await page.getByRole("button", { name: "Pay ₹5,000" }).click();

    await expect(
      page.getByRole("heading", { name: "Welcome to College Suggester!" }),
    ).toBeVisible();
    await expect(page.getByText(code, { exact: true })).toBeVisible();
    await expect(page.getByText("Standard", { exact: true })).toBeVisible();
    await expect(page.getByText("Your mentor is being assigned")).toBeVisible();

    // The dashboard greets them by the name they gave, and the enquiry shows the plan.
    await page.getByRole("link", { name: "Go to my dashboard" }).click();
    await expect(
      page.getByRole("heading", { name: "Welcome, Priya Nayak" }),
    ).toBeVisible();
    await expect(page.getByText("Plan active")).toBeVisible();

    // The admin sees the payment in the lead's history.
    await page.getByRole("button", { name: "Sign out" }).click();
    // Let the sign-out finish, or it lands after the next page and replaces it.
    await expect(page).toHaveURL(onPath("/login/student"));
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await page.goto(`/admin?q=${phone}`);
    await page
      .getByRole("listitem")
      .filter({ hasText: "Priya Nayak" })
      .getByRole("link")
      .first()
      .click();
    await expect(
      page.getByText(`Paid for Standard online (${code})`),
    ).toBeVisible();
  });

  test("a declined payment can be tried again", async ({ page }) => {
    await chooseStandardAndSignIn(page, uniqueMobile());
    await fillDetails(page, "Retry Student");

    await page
      .getByRole("button", { name: "Simulate a failed payment" })
      .click();
    await expect(
      page.getByText(/didn't go through and no money was taken/),
    ).toBeVisible();

    await page.getByRole("button", { name: "Pay ₹5,000" }).click();
    await expect(
      page.getByRole("heading", { name: "Welcome to College Suggester!" }),
    ).toBeVisible();
  });

  test("the details need the consent tick", async ({ page }) => {
    await chooseStandardAndSignIn(page, uniqueMobile());
    await page.getByLabel("Student's name").fill("No Consent");
    await page.getByRole("button", { name: "Continue to pay ₹5,000" }).click();

    await expect(
      page.getByText("Please tick the box so we can contact you."),
    ).toBeVisible();
    await expect(page).toHaveURL(onPath("/checkout/standard"));
    // What they typed is still there.
    await expect(page.getByLabel("Student's name")).toHaveValue("No Consent");
  });

  test("an order is visible only to the student who made it", async ({
    page,
    browser,
  }) => {
    await chooseStandardAndSignIn(page, uniqueMobile());
    await fillDetails(page, "Owner Student");
    const orderPath = new URL(page.url()).pathname;

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await chooseStandardAndSignIn(otherPage, uniqueMobile());
    const response = await otherPage.goto(orderPath);
    expect(response?.status()).toBe(404);
    await other.close();
  });

  test("an unknown plan is not found", async ({ page }) => {
    const response = await page.goto("/checkout/no-such-plan");
    expect(response?.status()).toBe(404);
  });
});
