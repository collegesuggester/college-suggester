import { expect, type Page, test } from "@playwright/test";

/**
 * Cutoffs and campus groups, from the admin panel to the pages students see.
 * Accounts come from `npm run db:fixtures`.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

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

/** A checked, live university; returns its admin path. */
async function liveUniversity(page: Page, slug: string, group?: string) {
  await page.goto("/admin/universities/new");
  await page.getByLabel("Official name").fill(`Cutoff College ${slug}`);
  if (group) await page.getByLabel("Campus group").fill(group);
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

async function liveCourse(page: Page, universityPath: string) {
  await page.goto(`${universityPath}/courses/new`);
  await page.getByLabel("Course", { exact: true }).selectOption("btech-cse");
  await page.getByLabel("Duration (years)").fill("4");
  await page.getByLabel("Total fee for the whole course (₹)").fill("12,00,000");
  await page.getByLabel("Minimum % in class 12 (general)").fill("60");
  await page.getByRole("checkbox", { name: "JEE Main" }).check();
  await page.getByLabel("Source").fill("https://www.example.ac.in/fees");
  await page.getByLabel("Checked on").fill(todayInIndia());
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\?created=1$/);
  await page.getByRole("button", { name: "Make live" }).click();
  await expect(page.getByText(/It's live/)).toBeVisible();
}

test.describe("Cutoffs", () => {
  test("need an official source, show on the course, and drive the rank filter", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-cutoff");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);
    await liveCourse(page, universityPath);

    await page.goto(`${universityPath}/cutoffs`);
    await expect(page.getByText("No cutoffs yet.")).toBeVisible();

    await page.getByLabel("Course", { exact: true }).selectOption({ index: 1 });
    await page.getByLabel("Exam", { exact: true }).selectOption("jee-main");
    await page.getByLabel("Admission year").fill("2025");
    await page.getByLabel("Closing rank").fill("50,000");

    // No source, no cutoff: nothing is entered from memory.
    await page.getByRole("button", { name: "Add cutoff" }).click();
    await expect(page.getByText(/Source is required/)).toBeVisible();

    await page.getByLabel("Source").fill("https://josaa.nic.in/results");
    await page.getByRole("button", { name: "Add cutoff" }).click();
    await expect(page.getByText("Cutoff added.")).toBeVisible();
    await expect(page.getByText(/closing 50,000/)).toBeVisible();

    // The same course, exam, year and category can't be entered twice.
    await page.getByLabel("Course", { exact: true }).selectOption({ index: 1 });
    await page.getByLabel("Exam", { exact: true }).selectOption("jee-main");
    await page.getByLabel("Admission year").fill("2025");
    await page.getByLabel("Closing rank").fill("60000");
    await page.getByLabel("Source").fill("https://josaa.nic.in/results");
    await page.getByRole("button", { name: "Add cutoff" }).click();
    await expect(page.getByText(/already has a cutoff/)).toBeVisible();

    // Students see it on the course, with where it came from.
    await page.goto(`/universities/${slug}`);
    await expect(
      page.getByText("JEE Main 2025, General: rank 50,000"),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Source" }).first(),
    ).toHaveAttribute("href", "https://josaa.nic.in/results");

    // A rank well inside the cutoff is "likely"; far outside, the college goes.
    const name = `Cutoff College ${slug}`;
    await page.goto("/universities?jeeRank=40000");
    const card = page.getByRole("article").filter({ hasText: name });
    await expect(card).toBeVisible();
    await expect(card.getByText("Likely with your rank")).toBeVisible();

    await page.goto("/universities?jeeRank=54000");
    await expect(
      page
        .getByRole("article")
        .filter({ hasText: name })
        .getByText("Possible with your rank"),
    ).toBeVisible();

    await page.goto("/universities?jeeRank=900000");
    await expect(
      page.getByRole("article").filter({ hasText: name }),
    ).toHaveCount(0);

    // The percentile box stays hidden until the official candidate count is set.
    await expect(page.getByLabel("My JEE Main percentile")).toHaveCount(0);
  });
});

test.describe("Campus groups", () => {
  test("sister campuses link to each other, each with its own page", async ({
    page,
  }) => {
    const first = uniqueSlug("e2e-campus-a");
    const second = uniqueSlug("e2e-campus-b");
    const group = `Group ${first}`;
    await signInAsEditor(page);
    await liveUniversity(page, first, group);
    await liveUniversity(page, second, group);

    await page.goto(`/universities/${first}`);
    const section = page.locator("#campuses");
    await expect(
      section.getByRole("heading", { name: "Other campuses" }),
    ).toBeVisible();
    await expect(
      section.getByRole("link", {
        name: new RegExp(`Cutoff College ${second}`),
      }),
    ).toBeVisible();
    // Not itself.
    await expect(
      section.getByRole("link", {
        name: new RegExp(`Cutoff College ${first}`),
      }),
    ).toHaveCount(0);

    // A university with no group has no such section.
    const alone = uniqueSlug("e2e-campus-alone");
    await liveUniversity(page, alone);
    await page.goto(`/universities/${alone}`);
    await expect(page.locator("#campuses")).toHaveCount(0);
  });
});
