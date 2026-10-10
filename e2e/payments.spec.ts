import { expect, type Page, test } from "@playwright/test";
import readXlsxFile from "read-excel-file/node";

import { latestOtpFor } from "./helpers/otp";

/**
 * After buying (PAY, DASH-02): the student's My subscription and Payment
 * history, and the admin's Payments page and export. Plans are bought with
 * the practice gateway: no money moves.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

/** A 10-digit mobile starting 9011… that no other test uses. */
function uniqueMobile() {
  return `9011${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

/** Signs in with an SMS code, buys Standard, and returns the order code. */
async function buyStandard(page: Page, phone: string, name: string) {
  await page.goto("/checkout/standard");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/checkout/standard");

  await page.getByLabel("Student's name").fill(name);
  // With an email, paying also sends a receipt (written to the server log
  // in the tests, since no email provider is set up).
  await page
    .getByLabel("Email for your receipt (optional)")
    .fill(`student${phone}@example.test`);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Continue to pay ₹5,000" }).click();
  await expect(page).toHaveURL(/\/student\/orders\/ORD-\d{4}-\d{6}$/);
  const code = page.url().match(/ORD-\d{4}-\d{6}/)![0];
  await page.getByRole("button", { name: "Pay ₹5,000" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome to College Suggester!" }),
  ).toBeVisible();
  return code;
}

async function signInStaff(
  page: Page,
  who: typeof ADMIN,
  path: "/admin/login" | "/partner/login" = "/admin/login",
) {
  await page.goto(path);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test.describe("The student's payments", () => {
  test("a student with no plan is shown the plans", async ({ page }) => {
    const phone = uniqueMobile();
    await page.goto("/login/student");
    await page.getByLabel("Mobile number").fill(phone);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/student");

    await page.goto("/student/subscription");
    await expect(
      page.getByText("You haven't bought a plan yet."),
    ).toBeVisible();
    await page.goto("/student/payments");
    await expect(page.getByText("No payments yet.")).toBeVisible();
  });

  test("My subscription and Payment history show what was bought", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const code = await buyStandard(page, uniqueMobile(), "History Student");

    await page.goto("/student/subscription");
    await expect(page.getByRole("heading", { name: "Standard" })).toBeVisible();
    await expect(page.getByText("Active", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: code })).toBeVisible();

    await page.goto("/student/payments");
    const row = page.getByRole("link", { name: new RegExp(code) });
    await expect(row).toContainText("Paid");
    await expect(row).toContainText("₹5,000");
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/student/orders/${code}$`));
  });
});

test.describe("The admin's Payments page", () => {
  test("lists the order with the money collected, and exports it", async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000);
    const phone = uniqueMobile();
    const name = `=1+1 Payer ${phone.slice(-4)}`;
    const student = await browser.newContext();
    const code = await buyStandard(await student.newPage(), phone, name);
    await student.close();

    await signInStaff(page, ADMIN);
    await page.getByRole("link", { name: "Payments" }).first().click();
    await expect(page).toHaveURL(/\/admin\/payments$/);

    await page.getByLabel("Search").fill(code);
    await page.getByRole("button", { name: "Show" }).click();
    const order = page.getByRole("listitem").filter({ hasText: code });
    await expect(order).toContainText("Paid");
    await expect(order).toContainText("₹5,000");
    await expect(order).toContainText("Standard");
    await expect(page.getByText("Collected").locator("..")).toContainText(
      "₹5,000",
    );

    // The lead's page shows the order too.
    await order.getByRole("link", { name: /LD-\d+/ }).click();
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    await expect(page.getByText(code, { exact: true })).toBeVisible();

    // The export is exactly this view, safe to open in Excel.
    await page.goto(`/admin/payments?q=${code}`);
    const href = await page
      .getByRole("link", { name: "Export to Excel" })
      .getAttribute("href");
    const response = await page.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-disposition"]).toMatch(
      /attachment; filename="payments-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    expect(response.headers()["cache-control"]).toBe("no-store");
    const rows = (await readXlsxFile(await response.body()))[0]!.data;
    expect(rows[0]![0]).toBe("Order ID");
    expect(rows).toHaveLength(2);
    expect(rows[1]![0]).toBe(code);
    expect(rows[1]![5]).toBe(5000);
    // Nothing refunded: an empty cell.
    expect([null, ""]).toContain(rows[1]![6]);
    expect(rows[1]![11]).toBe(`'${name}`);
  });

  test("is closed to content editors and to anyone signed out", async ({
    page,
    playwright,
  }) => {
    const signedOut = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    expect((await signedOut.get("/admin/payments/export")).status()).toBe(403);
    await signedOut.dispose();

    await signInStaff(page, EDITOR);
    await expect(page.getByRole("link", { name: "Payments" })).toHaveCount(0);
    const response = await page.goto("/admin/payments");
    expect(response?.status()).toBe(404);
    expect((await page.request.get("/admin/payments/export")).status()).toBe(
      403,
    );
  });
});

test.describe("Razorpay", () => {
  test("the webhook stays shut until Razorpay is set up", async ({
    request,
  }) => {
    // The browser tests have no Razorpay secret: nothing is read or stored.
    const response = await request.post("/api/payments/razorpay/webhook", {
      data: { event: "payment.captured" },
      headers: { "x-razorpay-signature": "0".repeat(64) },
    });
    expect(response.status()).toBe(503);
  });

  test("pages may open Razorpay's payment window", async ({ page }) => {
    const response = await page.goto("/plans");
    const csp = response?.headers()["content-security-policy"] ?? "";
    expect(csp).toMatch(/frame-src [^;]*https:\/\/api\.razorpay\.com/);
    expect(csp).toMatch(/frame-src [^;]*https:\/\/checkout\.razorpay\.com/);
  });
});

test.describe("After a student pays", () => {
  test("the dashboard asks for a mentor, and the partner sees the plan", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const phone = uniqueMobile();
    const name = `Paid Student ${phone.slice(-4)}`;
    const student = await browser.newContext();
    const code = await buyStandard(await student.newPage(), phone, name);
    await student.close();

    await signInStaff(page, ADMIN);
    await page.goto("/admin/dashboard");
    const tile = page.getByRole("link", { name: /Paid, no mentor yet/ });
    await expect(tile).toBeVisible();
    await expect(page.getByText("Collected this month")).toBeVisible();

    // Give the student to the test partner.
    await page.goto(`/admin/payments?q=${code}`);
    await page
      .getByRole("listitem")
      .filter({ hasText: code })
      .getByRole("link", { name: /LD-\d+/ })
      .click();
    const option = page
      .getByLabel("Partner")
      .locator("option", { hasText: "Test Partner" })
      .first();
    await page
      .getByLabel("Partner")
      .selectOption((await option.getAttribute("value")) ?? "");
    await page.getByRole("button", { name: "Assign" }).click();
    await expect(page.getByText(/assigned to Test Partner/)).toBeVisible();

    const partner = await browser.newContext();
    const partnerPage = await partner.newPage();
    await signInStaff(partnerPage, PARTNER, "/partner/login");
    const row = partnerPage.getByRole("listitem").filter({ hasText: name });
    await expect(row.getByText("Paid · Standard")).toBeVisible();
    // The plan, never the amount the client charged.
    await expect(row).not.toContainText("₹");
    await partner.close();
  });
});

test.describe("Refunds", () => {
  test("the admin refunds part, then the rest; the student sees it", async ({
    page,
    browser,
  }) => {
    test.setTimeout(150_000);
    const name = `Refund Student ${Math.floor(Math.random() * 10_000)}`;
    const code = await buyStandard(page, uniqueMobile(), name);

    const admin = await browser.newContext();
    const adminPage = await admin.newPage();
    await signInStaff(adminPage, ADMIN);
    await adminPage.goto(`/admin/payments?q=${code}`);
    await adminPage.getByRole("link", { name: new RegExp(name) }).click();
    await expect(adminPage).toHaveURL(/\/admin\/leads\/LD-\d+$/);

    const orders = adminPage.getByRole("list", { name: "Orders" });
    const refund = orders.locator("details", { hasText: "Refund" });
    await refund.locator("summary").click();
    // The whole amount is offered; more than that is refused.
    await expect(refund.getByLabel("Amount to refund (₹)")).toHaveValue("5000");
    await refund.getByLabel("Amount to refund (₹)").fill("6000");
    await refund.getByLabel("Reason").fill("Too much");
    await refund.getByRole("button", { name: `Refund ${code}` }).click();
    await expect(refund.getByRole("alert")).toContainText(
      "more than is left to refund",
    );

    await refund.getByLabel("Amount to refund (₹)").fill("2,000");
    await refund.getByLabel("Reason").fill("Hostel not needed");
    await refund.getByRole("button", { name: `Refund ${code}` }).click();
    await expect(refund.getByRole("status")).toHaveText("Refunded.");
    await adminPage.reload();
    await expect(orders).toContainText("Partly refunded");
    await expect(
      orders.getByRole("list", { name: `Refunds for ${code}` }),
    ).toContainText("₹2,000 refunded");
    await expect(
      adminPage.getByText(/Refunded ₹2,000 of ORD-.*Hostel not needed/),
    ).toBeVisible();

    // The rest: the plan ends.
    const rest = orders.locator("details", { hasText: "Refund" });
    await rest.locator("summary").click();
    await expect(rest.getByLabel("Amount to refund (₹)")).toHaveValue("3000");
    await rest.getByLabel("Reason").fill("Admission cancelled");
    await rest.getByRole("button", { name: `Refund ${code}` }).click();
    // Nothing is left to refund, so the form goes and the order says so.
    await expect(orders.getByText("Refunded", { exact: true })).toBeVisible();
    await adminPage.reload();
    await expect(orders.getByText("Refunded", { exact: true })).toBeVisible();
    await expect(
      orders.locator("span", { hasText: "Plan cancelled" }),
    ).toBeVisible();
    // Nothing left to refund.
    await expect(orders.locator("details", { hasText: "Refund" })).toHaveCount(
      0,
    );

    // The Payments page counts what was kept.
    await adminPage.goto(`/admin/payments?q=${code}`);
    await expect(
      adminPage.getByRole("definition").filter({ hasText: "₹5,000" }),
    ).toBeVisible();
    await admin.close();

    await page.goto(`/student/orders/${code}`);
    await expect(page.getByText("This order has been refunded.")).toBeVisible();
    await expect(page.getByText(/₹2,000 refunded on/)).toBeVisible();
    await expect(page.getByText(/₹3,000 refunded on/)).toBeVisible();
    await page.goto("/student/payments");
    await expect(
      page.getByRole("link", { name: new RegExp(code) }),
    ).toContainText("Refunded");
  });
});

test.describe("Receipts", () => {
  test("the student downloads the receipt; nobody else can", async ({
    page,
    playwright,
  }) => {
    test.setTimeout(90_000);
    const code = await buyStandard(page, uniqueMobile(), "Receipt Student");
    const link = page.getByRole("link", { name: "Download receipt (PDF)" });
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href"))!;
    expect(href).toBe(`/api/orders/${code}/receipt`);

    const response = await page.request.get(href);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/pdf");
    // A tax invoice while another test has a GSTIN set, a receipt otherwise.
    expect(response.headers()["content-disposition"]).toMatch(
      new RegExp(`attachment; filename="(receipt|invoice)-${code}\.pdf"`),
    );
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");

    const signedOut = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    expect((await signedOut.get(href)).status()).toBe(404);
    await signedOut.dispose();
  });

  test("the admin enters the business details for tax invoices", async ({
    page,
  }) => {
    // One shared setting: the phone and desktop runs would edit it at once.
    test.skip(
      test.info().project.name !== "desktop-chrome",
      "Edits a site-wide setting; runs once.",
    );
    await signInStaff(page, ADMIN);
    await page.goto("/admin/settings");
    const business = page.getByRole("region", {
      name: "Business details for receipts",
    });
    // Start empty, whatever an earlier run left.
    for (const label of [
      "Business name",
      "Business address",
      "State",
      "SAC code",
    ]) {
      await business.getByLabel(label).fill("");
    }
    await business.getByLabel("GSTIN").fill("12345");
    await business
      .getByRole("button", { name: "Save business details" })
      .click();
    await expect(business.getByText(/A GSTIN is 15 characters/)).toBeVisible();
    // With a GSTIN, a tax invoice needs the rest too.
    await business.getByLabel("GSTIN").fill("21ABCDE1234F1Z5");
    await business
      .getByRole("button", { name: "Save business details" })
      .click();
    await expect(
      business.getByText("Needed with a GSTIN.").first(),
    ).toBeVisible();

    await business
      .getByLabel("Business name")
      .fill("Suggester Education Pvt Ltd");
    await business
      .getByLabel("Business address")
      .fill("Saheed Nagar, Bhubaneswar");
    await business.getByLabel("State").fill("Odisha");
    await business.getByLabel("SAC code").fill("999293");
    await business
      .getByRole("button", { name: "Save business details" })
      .click();
    await expect(
      business.getByText("Saved. Payments from now on get a tax invoice."),
    ).toBeVisible();

    // Back to receipts, so the other tests see what they expect.
    await business.getByLabel("GSTIN").fill("");
    await business
      .getByRole("button", { name: "Save business details" })
      .click();
    await expect(
      business.getByText(/Saved\. Payments get a payment receipt/),
    ).toBeVisible();
  });
});
