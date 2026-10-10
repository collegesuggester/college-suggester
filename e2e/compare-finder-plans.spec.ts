import { expect, test } from "@playwright/test";

const A = "test-global-university-pune";
const B = "test-institute-of-technology-bhubaneswar";
const PAIR = `${A}-vs-${B}`; // alphabetical

test.describe("Compare", () => {
  test("turns two choices into one shared address", async ({ page }) => {
    await page.goto("/compare");
    await page.getByLabel("First college").selectOption(B);
    await page.getByLabel("Second college").selectOption(A);
    await page.getByRole("button", { name: "Compare now" }).click();

    // Chosen in the other order, but the address is the alphabetical one.
    await expect(page).toHaveURL(new RegExp(`/compare/${PAIR}$`));
  });

  test("shows the comparison rows the client asked for (CMP-02)", async ({
    page,
  }) => {
    await page.goto(`/compare/${PAIR}`);

    for (const row of [
      "Location",
      "Course fees",
      "NIRF ranking",
      "Students placed",
      "Courses listed",
      "Hostel",
      "Admission status",
    ]) {
      await expect(page.getByRole("rowheader", { name: row })).toBeVisible();
    }
  });

  test("says plainly when a college has no figure on file", async ({
    page,
  }) => {
    await page.goto(`/compare/test-medical-college-mysuru-vs-${B}`);
    await expect(page.getByText("Not listed").first()).toBeVisible();
  });

  test("redirects the reversed address to the canonical one", async ({
    page,
  }) => {
    await page.goto(`/compare/${B}-vs-${A}`);
    await expect(page).toHaveURL(new RegExp(`/compare/${PAIR}$`));
  });

  test("offers a counsellor below the table (CMP-03)", async ({ page }) => {
    await page.goto(`/compare/${PAIR}`);
    await expect(
      page.getByRole("heading", { name: "Still confused?" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Get free counselling" }),
    ).toBeVisible();
  });

  test("compares three colleges, in one alphabetical address", async ({
    page,
  }) => {
    const C = "test-medical-college-mysuru";
    await page.goto("/compare");
    await page.getByLabel("First college").selectOption(C);
    await page.getByLabel("Second college").selectOption(B);
    await page.getByLabel("Third college (optional)").selectOption(A);
    await page.getByRole("button", { name: "Compare now" }).click();
    await expect(page).toHaveURL(new RegExp(`/compare/${A}-vs-${B}-vs-${C}$`));

    // A column for each, and a fact for each in every row.
    await expect(page.getByRole("columnheader")).toHaveCount(3);
    await expect(
      page.getByRole("row", { name: /^Location/ }).getByRole("cell"),
    ).toHaveCount(3);
    await expect(
      page.getByRole("heading", { level: 1, name: / vs .* vs / }),
    ).toBeVisible();

    // Any order of the three is the same page.
    await page.goto(`/compare/${C}-vs-${A}-vs-${B}`);
    await expect(page).toHaveURL(new RegExp(`/compare/${A}-vs-${B}-vs-${C}$`));
  });

  test("the same college twice is refused, not compared", async ({ page }) => {
    await page.goto(`/compare?a=${A}&b=${B}&c=${A}`);
    await expect(
      page.getByText("Please choose two or three different colleges."),
    ).toBeVisible();
    expect((await page.goto(`/compare/${A}-vs-${B}-vs-${A}`))?.status()).toBe(
      404,
    );
  });

  test("an unknown pair is a real 404", async ({ page }) => {
    const response = await page.goto("/compare/nothing-vs-nobody");
    expect(response?.status()).toBe(404);
  });
});

test.describe("College finder", () => {
  test("asks for the student's marks and gives them their list", async ({
    page,
  }) => {
    await page.goto("/college-finder");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Find colleges for your percentage",
      }),
    ).toBeVisible();

    await page.getByLabel("Class 12 percentage").fill("85");
    await page.getByRole("button", { name: "Find my colleges" }).click();
    await page.getByLabel("Your name").fill("E2E Finder");
    await page.getByLabel("Mobile number").fill("9000000021");
    await page.getByRole("checkbox", { name: /College Suggester/ }).check();
    await page.getByRole("button", { name: "Get free counselling" }).click();

    await expect(page).toHaveURL(/\/college-finder\/results\?ref=LD-\d+/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Colleges worth a look" }),
    ).toBeVisible();
    await expect(
      page.getByText(/colleges matched|college matched/),
    ).toBeVisible();
    // Never presented as a promise.
    await expect(page.getByText(/This list is indicative/)).toBeVisible();
  });

  test("sends someone without a reference back to the form", async ({
    page,
  }) => {
    await page.goto("/college-finder/results");

    await expect(
      page.getByText("Fill in the form to see your college list."),
    ).toBeVisible();
  });

  test("ignores a made-up reference", async ({ page }) => {
    await page.goto("/college-finder/results?ref=LD-999999");

    await expect(
      page.getByText("Fill in the form to see your college list."),
    ).toBeVisible();
  });

  test("keeps one student's list out of search results", async ({ page }) => {
    await page.goto("/college-finder/results");

    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });
});

test.describe("Plans", () => {
  test("shows the client's four plans with their prices", async ({ page }) => {
    await page.goto("/plans");

    await expect(
      page.getByRole("heading", { level: 2, name: "Basic" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Complete Admission Support",
      }),
    ).toBeVisible();
    await expect(page.getByText("₹15,000")).toBeVisible();
    await expect(page.getByText("Most popular")).toBeVisible();
  });

  test("carries the client's compliance wording (PLAN-03)", async ({
    page,
  }) => {
    await page.goto("/plans");

    await expect(
      page.getByText("No admission guarantee is provided."),
    ).toBeVisible();
    await expect(page.getByText(/Without donation/)).toBeVisible();
  });

  test("'Get started' starts buying that plan (PAY-01)", async ({ page }) => {
    // The browser tests have online payment on (the practice gateway), so the
    // button opens the checkout; without a gateway it opens the enquiry form
    // instead. A visitor signs in first. The whole purchase: checkout.spec.ts.
    await page.goto("/plans");
    await page.getByRole("link", { name: "Get started" }).first().click();

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/login/student" &&
        url.searchParams.get("next") === "/checkout/basic",
    );
  });
});

test.describe("Client-written pages", () => {
  test("a page the client hasn't written yet is a real 404", async ({
    page,
  }) => {
    // Seeded hidden and empty on purpose: we never invent legal text.
    const response = await page.goto("/refund-policy");
    expect(response?.status()).toBe(404);
  });

  test("their footer links stay hidden until then", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.locator("footer").getByRole("link", { name: "Privacy Policy" }),
    ).toHaveCount(0);
  });
});
