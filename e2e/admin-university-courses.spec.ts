import { expect, type Page, test } from "@playwright/test";

/**
 * Courses and fees at a university, from the admin panel to the page students
 * see (ADM-02). Accounts come from `npm run db:fixtures`.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};
const BTECH = "B.Tech - Computer Science (CSE)";

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${test.info().workerIndex}`;
}

function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

async function signInAsEditor(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** A checked, live university to hang courses on; returns its admin path. */
async function liveUniversity(page: Page, slug: string) {
  await page.goto("/admin/universities/new");
  await page.getByLabel("Official name").fill(`Course College ${slug}`);
  await page.getByLabel("Type of institution").selectOption("private");
  await page.getByLabel("State", { exact: true }).selectOption("odisha");
  await page.getByLabel("City", { exact: true }).fill("Bhubaneswar");
  await page.getByLabel("Official website").fill("www.example.ac.in");
  await page.getByLabel("Web address").fill(slug);
  await page.getByLabel("Sources").fill("https://www.example.ac.in/about");
  await page.getByLabel("Last verified").fill(todayInIndia());
  await page.getByRole("button", { name: "Add university" }).click();
  await expect(page).toHaveURL(/\?created=1$/);

  await page.getByRole("button", { name: "Make live" }).click();
  await expect(
    page.getByText("It's live: students can see it now."),
  ).toBeVisible();
  return new URL(page.url()).pathname;
}

async function fillCourse(page: Page, specialisation: string) {
  await page.getByLabel("Course", { exact: true }).selectOption("btech-cse");
  await page.getByLabel("Specialisation").fill(specialisation);
  await page.getByLabel("Duration (years)").fill("4");
  await page.getByLabel("Total fee for the whole course (₹)").fill("12,00,000");
  await page.getByLabel("Minimum % in class 12 (general)").fill("60");
  await page.getByRole("checkbox", { name: "JEE Main" }).check();
}

test.describe("Courses and fees", () => {
  test("added hidden, shown to students only once its fees are checked", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-courses");
    const specialisation = `AI ${slug}`;
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.getByRole("link", { name: /Courses and fees/ }).click();
    await expect(page.getByText("No courses yet")).toBeVisible();
    await page.getByRole("link", { name: "Add course" }).click();
    await fillCourse(page, specialisation);
    await page.getByRole("button", { name: "Add course" }).click();

    await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}\?created=1$/);
    await expect(
      page.getByText(/Added\. It’s hidden until its fees/),
    ).toBeVisible();
    const coursePath = new URL(page.url()).pathname;

    // Hidden: the students' page doesn't show it.
    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(specialisation)).toHaveCount(0);

    // Not live until the fees have a date and a source.
    await page.goto(coursePath);
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(page.getByText("It can't go live yet:")).toBeVisible();

    await page.getByLabel("Source").fill("https://www.example.ac.in/fees");
    await page.getByLabel("Checked on").fill(todayInIndia());
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

    await page.goto(coursePath);
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(
      page.getByText("It's live: students can see this course and its fees."),
    ).toBeVisible();

    // Now students see it, with the fee in short form.
    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(`${BTECH} — ${specialisation}`)).toBeVisible();
    await expect(page.getByText("₹12 L").first()).toBeVisible();

    // The admin list shows it as live, with its fee.
    await page.goto(`${universityPath}/courses`);
    const row = page.getByRole("listitem").filter({ hasText: specialisation });
    await expect(row.getByText("Live")).toBeVisible();
    await expect(row.getByText("₹12,00,000")).toBeVisible();
  });

  test("archiving takes a course off the students' page", async ({ page }) => {
    const slug = uniqueSlug("e2e-archive-course");
    const specialisation = `Old ${slug}`;
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/courses/new`);
    await fillCourse(page, specialisation);
    await page.getByLabel("Source").fill("https://www.example.ac.in/fees");
    await page.getByLabel("Checked on").fill(todayInIndia());
    await page.getByRole("button", { name: "Add course" }).click();
    await expect(page).toHaveURL(/\?created=1$/);
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(page.getByText(/It's live/)).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(`${BTECH} — ${specialisation}`)).toBeVisible();

    await page.goBack();
    await page.getByRole("button", { name: "Archive course" }).click();
    await expect(
      page.getByRole("button", { name: "Restore course" }),
    ).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(specialisation)).toHaveCount(0);
  });

  test("the same course can't be listed twice without a specialisation", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-twice-course");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    for (let attempt = 0; attempt < 2; attempt++) {
      await page.goto(`${universityPath}/courses/new`);
      await fillCourse(page, "");
      await page.getByRole("button", { name: "Add course" }).click();
    }

    await expect(
      page.getByText(
        "This course is already listed here. Add a specialisation to list it again.",
      ),
    ).toBeVisible();
  });

  test("a mistake keeps everything else that was typed", async ({ page }) => {
    const slug = uniqueSlug("e2e-course-typo");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/courses/new`);
    await fillCourse(page, "Typo");
    await page.getByLabel("Minimum % in class 12 (reserved)").fill("75");
    await page.getByRole("button", { name: "Add course" }).click();

    await expect(
      page.getByText(
        "The reserved-category minimum can't be above the general one.",
      ),
    ).toBeVisible();
    await expect(
      page.getByLabel("Total fee for the whole course (₹)"),
    ).toHaveValue("12,00,000");
    await expect(
      page.getByRole("checkbox", { name: "JEE Main" }),
    ).toBeChecked();
  });
});
