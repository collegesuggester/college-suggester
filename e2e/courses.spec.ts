import { expect, test } from "@playwright/test";

/**
 * The course pages (CRS-01…03) and the course-at-a-university page, on the
 * invented colleges from `npm run db:fixtures`.
 */
const TIT = "test-institute-of-technology-bhubaneswar";
const BTECH = "B.Tech - Computer Science (CSE)";

test.describe("Course pages", () => {
  test("from the menu to a course and the colleges that offer it", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");
    if (isMobile) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: "Courses", exact: true })
        .click();
    } else {
      await page
        .getByRole("banner")
        .getByRole("link", { name: "Courses", exact: true })
        .click();
    }
    await expect(page).toHaveURL(/\/courses$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Courses" }),
    ).toBeVisible();

    await page.getByRole("link", { name: /^Engineering/ }).click();
    await expect(page).toHaveURL(/\/courses\/engineering$/);
    const card = page.getByRole("link", {
      name: new RegExp(BTECH.replace(/[()]/g, "\\$&")),
    });
    // Counted from live colleges. Other tests add colleges as they run, so
    // the number is checked for its form, not its value.
    await expect(card).toContainText(/\d+ colleges?/);
    await expect(card).toContainText(/From ₹[\d.]+ (L|Cr)/);

    await card.click();
    await expect(page).toHaveURL(/\/courses\/engineering\/btech-cse$/);
    await expect(
      page.getByRole("heading", { level: 1, name: BTECH }),
    ).toBeVisible();

    // Facts come from the colleges that offer it.
    await expect(page.getByText("Fees across colleges")).toBeVisible();
    const fact = (label: string) =>
      page
        .locator("dt", { hasText: label })
        .locator("xpath=following-sibling::dd[1]");
    await expect(fact("Fees across colleges")).toContainText("₹4.8 L");
    await expect(fact("Minimum % in Class 12")).toContainText(
      /^60(–[\d.]+)?%$/,
    );
    await expect(fact("Entrance exams")).toContainText("JEE Main");

    // The college, with a link to it.
    await expect(
      page.getByRole("link", { name: "Test Institute of Technology" }).first(),
    ).toBeVisible();

    // The enquiry form already knows the course.
    await expect(page.getByLabel("Course", { exact: true })).toHaveValue(
      "btech-cse",
    );
  });

  test("a course nobody offers yet, and has no description, has no page", async ({
    page,
  }) => {
    expect(
      (await page.goto("/courses/engineering/btech-mechanical"))?.status(),
    ).toBe(404);
    // Nor does a field where no course has a page yet.
    expect((await page.goto("/courses/law"))?.status()).toBe(404);

    await page.goto("/courses");
    await expect(page.getByRole("link", { name: /^Law/ })).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: /^Engineering/ }),
    ).toBeVisible();
  });

  test("a course typed under the wrong field is sent to its real address", async ({
    request,
  }) => {
    const response = await request.get("/courses/management/btech-cse", {
      maxRedirects: 0,
    });
    expect([301, 308]).toContain(response.status());
    expect(response.headers().location).toMatch(
      /\/courses\/engineering\/btech-cse$/,
    );
  });

  test("the pages speak the visitor's language", async ({ page }) => {
    await page.goto("/hi/courses");
    await expect(
      page.getByRole("heading", { level: 1, name: "कोर्स" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  });
});

test.describe("A course at one university", () => {
  test("is linked from the university page and shows that course only", async ({
    page,
  }) => {
    await page.goto(`/universities/${TIT}`);
    await page.locator("#courses").getByRole("link", { name: BTECH }).click();

    await expect(page).toHaveURL(
      new RegExp(`/universities/${TIT}/courses/btech-cse$`),
    );
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: `${BTECH} at Test Institute of Technology`,
      }),
    ).toBeVisible();

    // Its own facts, with the fee per year correctly labelled.
    await expect(page.getByText("Fee per year")).toBeVisible();
    await expect(page.getByText("₹1.2 L", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Class 12 with PCM and at least 60% overall."),
    ).toBeVisible();

    // Onwards: the general course page, and the college's other courses.
    await expect(
      page.getByRole("link", { name: `About ${BTECH}` }),
    ).toHaveAttribute("href", "/courses/engineering/btech-cse");
    await expect(
      page.getByRole("heading", {
        name: "Other courses at Test Institute of Technology",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /^MBA/ })).toBeVisible();

    await expect(page.getByLabel("Course", { exact: true })).toHaveValue(
      "btech-cse",
    );
  });

  test("a course the university doesn't offer is a 404", async ({ page }) => {
    const response = await page.goto(`/universities/${TIT}/courses/mbbs`);
    expect(response?.status()).toBe(404);
  });
});
