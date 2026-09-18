import { expect, type Page, test } from "@playwright/test";

/**
 * The enquiry form, end to end (LEAD-01, HOME-04).
 *
 * Numbers here start 90000, so test leads are easy to spot and remove.
 * Submitting the same number twice is not a failure — it is the "enquired
 * again" rule (LEAD-05) — so these tests don't depend on a clean database.
 */

async function fillContactStep(page: Page, phone: string, name = "E2E Test") {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
}

test.describe("Enquiry form", () => {
  test("asks what the student wants, then how to reach them", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Get free counselling" }),
    ).toBeVisible();
    await expect(page.getByLabel("Course", { exact: true })).toBeVisible();
    // Contact details wait for the second step.
    await expect(page.getByLabel("Mobile number")).toBeHidden();

    await page.getByRole("button", { name: "Find my colleges" }).click();
    await expect(page.getByLabel("Mobile number")).toBeVisible();
  });

  test("shows the exact wording the student is agreeing to (DPDP)", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await expect(
      page.getByText(/College Suggester and its counsellors may contact me/),
    ).toBeVisible();
  });

  test("records an enquiry and thanks the student", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Course", { exact: true }).selectOption("btech-cse");
    await page.getByLabel("Preferred city").fill("Bhubaneswar");
    await page.getByLabel("Class 12 percentage").fill("82");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await fillContactStep(page, "9000000011");
    await page.getByRole("button", { name: "Get free counselling" }).click();

    await expect(page).toHaveURL(/\/thank-you\?ref=LD-\d+/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Thank you/ }),
    ).toBeVisible();
    await expect(page.getByText(/Your reference: LD-\d+/)).toBeVisible();
  });

  test("will not accept an enquiry without consent", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await page.getByLabel("Your name").fill("E2E Test");
    await page.getByLabel("Mobile number").fill("9000000012");
    await page.getByRole("button", { name: "Get free counselling" }).click();

    await expect(page).not.toHaveURL(/thank-you/);
  });

  test("explains a mobile number it cannot use", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await fillContactStep(page, "12345");
    await page.getByRole("button", { name: "Get free counselling" }).click();

    await expect(
      page.getByText("Enter a 10-digit Indian mobile number."),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/thank-you/);
  });

  test("keeps the student on the contact step when something is wrong", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await fillContactStep(page, "9000000013", "A");
    await page.getByRole("button", { name: "Get free counselling" }).click();

    await expect(page.getByText("Please enter your name.")).toBeVisible();
    await expect(page.getByLabel("Mobile number")).toBeVisible();
  });

  test("keeps everything the student typed when one thing is wrong", async ({
    page,
  }) => {
    // Regression: React empties a <form action> after every submission, so a
    // rejected enquiry used to lose the course, city and number as well.
    await page.goto("/");
    await page.getByLabel("Course", { exact: true }).selectOption("btech-cse");
    await page.getByLabel("Preferred city").fill("Bhubaneswar");
    await page.getByRole("button", { name: "Find my colleges" }).click();

    await fillContactStep(page, "9000000015", "A");
    await page.getByRole("button", { name: "Get free counselling" }).click();
    await expect(page.getByText("Please enter your name.")).toBeVisible();

    await expect(page.getByLabel("Your name")).toHaveValue("A");
    await expect(page.getByLabel("Mobile number")).toHaveValue("9000000015");
    await expect(
      page.getByRole("checkbox", { name: /College Suggester/ }),
    ).toBeChecked();

    // Fixing the one mistake is enough to send it.
    await page.getByLabel("Your name").fill("Kept Values");
    await page.getByRole("button", { name: "Get free counselling" }).click();
    await expect(page).toHaveURL(/\/thank-you\?ref=LD-\d+/);
  });

  test("accepts the same student enquiring again (LEAD-05)", async ({
    page,
  }) => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await page.goto("/");
      await page.getByRole("button", { name: "Find my colleges" }).click();
      await fillContactStep(page, "9000000014");
      await page.getByRole("button", { name: "Get free counselling" }).click();
      await expect(page).toHaveURL(/\/thank-you/);
    }
  });
});

test.describe("Enquiry from a university page", () => {
  const slug = "test-institute-of-technology-bhubaneswar";

  test("offers the form with that college attached", async ({ page }) => {
    await page.goto(`/universities/${slug}`);

    await expect(
      page.getByRole("heading", {
        name: "Need help choosing this university?",
      }),
    ).toBeVisible();
    await expect(page.locator('input[name="universitySlug"]')).toHaveValue(
      slug,
    );
  });

  test("the result card's counselling buttons lead to that form", async ({
    page,
  }) => {
    await page.goto("/universities");
    await page.getByRole("link", { name: "Ask a Counsellor" }).first().click();

    await expect(page).toHaveURL(/\/universities\/test-.*#enquire/);
  });
});

test.describe("Thank-you page", () => {
  test("is kept out of search results", async ({ page }) => {
    await page.goto("/thank-you");

    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });

  test("ignores anything that isn't one of our references", async ({
    page,
  }) => {
    await page.goto("/thank-you?ref=<script>alert(1)</script>");

    await expect(page.getByText(/Your reference/)).toHaveCount(0);
  });
});
