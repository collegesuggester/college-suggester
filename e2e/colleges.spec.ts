import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * My colleges (DASH-02): saving universities from their pages, the list on
 * the student's dashboard, and the admin seeing it on the lead.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const TECH = {
  slug: "test-institute-of-technology-bhubaneswar",
  name: "Test Institute of Technology",
};
const MEDICAL = { slug: "test-medical-college-mysuru" };

/** A 10-digit mobile starting 9012… that no other test uses. */
function uniqueMobile() {
  return `9012${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

async function verify(page: Page, phone: string) {
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
}

/**
 * Taps Save (or Saved) and waits until the server has stored it. The button
 * changes at once, before the server answers; leaving the page earlier would
 * cancel the request.
 */
async function tapSave(page: Page, saved: boolean) {
  const from = saved ? "Saved to My colleges" : "Save to My colleges";
  const to = saved ? "Save to My colleges" : "Saved to My colleges";
  await page.getByRole("button", { name: from }).click();
  const button = page.getByRole("button", { name: to });
  await expect(button).toHaveAttribute("aria-pressed", String(!saved));
  await expect(button).toBeEnabled();
}

test.describe("My colleges", () => {
  test("a visitor signs in to save, and comes straight back", async ({
    page,
  }) => {
    await page.goto(`/universities/${TECH.slug}`);
    await page.getByRole("link", { name: "Save to My colleges" }).click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/login/student" &&
        url.searchParams.get("next") === `/universities/${TECH.slug}`,
    );

    await verify(page, uniqueMobile());
    await expect(page).toHaveURL(
      (url) => url.pathname === `/universities/${TECH.slug}`,
    );
    await expect(
      page.getByRole("button", { name: "Save to My colleges" }),
    ).toBeVisible();
  });

  test("saved colleges appear on the dashboard, and can be removed", async ({
    page,
  }) => {
    await page.goto("/login/student");
    await verify(page, uniqueMobile());
    await expect(page).toHaveURL((url) => url.pathname === "/student");

    await page.goto("/student/colleges");
    await expect(
      page.getByText("You haven't saved any colleges yet."),
    ).toBeVisible();

    for (const slug of [TECH.slug, MEDICAL.slug]) {
      await page.goto(`/universities/${slug}`);
      await tapSave(page, false);
    }

    // Still saved after a reload: it is on the server, not just the screen.
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Saved to My colleges" }),
    ).toBeVisible();

    await page.goto("/student/colleges");
    const list = page.getByRole("list", { name: "My colleges" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list).toContainText(TECH.name);
    const compare = page.getByRole("link", { name: "Compare the first two" });
    await expect(compare).toHaveAttribute("href", /\/compare\?a=.+&b=.+/);

    // Unsave one from its page.
    await page.goto(`/universities/${TECH.slug}`);
    await tapSave(page, true);
    await page.goto("/student/colleges");
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await expect(list).not.toContainText(TECH.name);
  });

  test("the admin sees what the student saved, on the lead", async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000);
    const phone = uniqueMobile();
    const name = `Saver ${phone.slice(-4)}`;

    // An enquiry first, so there is a lead; then sign in and save.
    await page.goto("/");
    await page.getByRole("button", { name: "Find my colleges" }).click();
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Mobile number").fill(phone);
    await page.getByRole("checkbox", { name: /College Suggester/ }).check();
    await page.getByRole("button", { name: "Get free counselling" }).click();
    await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
    const code = new URL(page.url()).searchParams.get("ref") ?? "";

    await page.goto("/login/student");
    await verify(page, phone);
    await expect(page).toHaveURL((url) => url.pathname === "/student");
    await page.goto(`/universities/${TECH.slug}`);
    await tapSave(page, false);

    const admin = await browser.newContext();
    const adminPage = await admin.newPage();
    await adminPage.goto("/admin/login");
    await adminPage.getByLabel("Email").fill(ADMIN.email);
    await adminPage
      .getByLabel("Password", { exact: true })
      .fill(ADMIN.password);
    await adminPage.getByRole("button", { name: "Sign in" }).click();
    await expect(adminPage).not.toHaveURL(/\/login$/);
    await adminPage.goto(`/admin/leads/${code}`);
    await expect(
      adminPage.getByRole("heading", { name: "Saved colleges" }),
    ).toBeVisible();
    await expect(
      adminPage
        .locator("section", { hasText: "Saved colleges" })
        .getByText(TECH.name),
    ).toBeVisible();
    await admin.close();
  });
});
