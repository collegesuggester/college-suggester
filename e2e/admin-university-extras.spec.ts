import { expect, type Page, test } from "@playwright/test";

/**
 * Important dates, scholarships and FAQs, from the admin panel to the page
 * students see (ADM-02). Accounts come from `npm run db:fixtures`.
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
async function liveUniversity(page: Page, slug: string) {
  await page.goto("/admin/universities/new");
  await page.getByLabel("Official name").fill(`Extras College ${slug}`);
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

test.describe("Important dates", () => {
  test("added, shown to students, edited and deleted", async ({ page }) => {
    const slug = uniqueSlug("e2e-dates");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.getByRole("link", { name: /^Dates/ }).click();
    await expect(page.getByText("No dates yet.")).toBeVisible();

    await page.getByLabel("What happens").selectOption("application_last_date");
    await page.getByLabel("Date", { exact: true }).fill("2027-04-30");
    await page.getByLabel("Tentative (not announced yet)").check();
    await page.getByLabel("Notes").fill("Online form only");
    await page.getByRole("button", { name: "Add date" }).click();
    await expect(page.getByText("Date added.")).toBeVisible();

    // The add form is empty again, ready for the next date.
    await expect(page.getByLabel("Notes")).toHaveValue("");
    const row = page
      .getByRole("listitem")
      .filter({ hasText: "Last date to apply" });
    await expect(
      row.getByText("Online form only", { exact: false }),
    ).toBeVisible();
    await expect(row.getByText("Tentative")).toBeVisible();

    // Students see it.
    await page.goto(`/universities/${slug}`);
    const dates = page.locator("#dates");
    await expect(dates.getByText("Last date to apply")).toBeVisible();
    await expect(dates.getByText("Online form only")).toBeVisible();
    await expect(dates.getByText("(Tentative)")).toBeVisible();

    // Edited: now announced.
    await page.goto(`${universityPath}/dates`);
    await row.getByRole("button", { name: "Edit" }).click();
    await row.getByLabel("Tentative (not announced yet)").uncheck();
    await row.getByRole("button", { name: "Save date" }).click();
    await expect(row.getByText("Saved.")).toBeVisible();
    await page.reload();
    await expect(row.getByText("Tentative")).toHaveCount(0);

    // Deleted, after saying yes.
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Delete this date?")).toBeVisible();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText("No dates yet.")).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.locator("#dates")).toHaveCount(0);
  });
});

test.describe("Scholarships", () => {
  test("added in order, and the order can be changed", async ({ page }) => {
    const slug = uniqueSlug("e2e-scholarships");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/scholarships`);
    for (const [name, benefit] of [
      ["Merit award", "50% off tuition"],
      ["Sports award", "25% off tuition"],
    ]) {
      await page.getByLabel("Name").fill(name!);
      await page.getByLabel("What it gives").fill(benefit!);
      await page.getByLabel("Who can get it").fill("Class 12 toppers");
      await page.getByRole("button", { name: "Add scholarship" }).click();
      await expect(page.getByText("Scholarship added.")).toBeVisible();
      // Wait for the list, so the second is added after the first.
      await expect(
        page.getByRole("listitem").filter({ hasText: name! }),
      ).toBeVisible();
    }

    const names = () =>
      page
        .locator("#scholarships li")
        .evaluateAll((items) => items.map((item) => item.textContent ?? ""));

    await page.goto(`/universities/${slug}`);
    let order = await names();
    expect(order.findIndex((t) => t.includes("Merit award"))).toBeLessThan(
      order.findIndex((t) => t.includes("Sports award")),
    );

    await page.goto(`${universityPath}/scholarships`);
    await page.getByRole("button", { name: "Move “Sports award” up" }).click();
    // Wait for the saved order, not the button: it is also disabled while
    // the move is still being saved.
    await expect(page.getByRole("listitem").first()).toContainText(
      "Sports award",
    );

    await page.goto(`/universities/${slug}`);
    order = await names();
    expect(order.findIndex((t) => t.includes("Sports award"))).toBeLessThan(
      order.findIndex((t) => t.includes("Merit award")),
    );
  });

  test("a missing detail keeps what was typed", async ({ page }) => {
    const slug = uniqueSlug("e2e-scholarship-typo");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/scholarships`);
    await page.getByLabel("Name").fill("Half-filled award");
    await page.getByRole("button", { name: "Add scholarship" }).click();

    await expect(page.getByText("What it gives is required.")).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveValue("Half-filled award");
  });
});

test.describe("FAQs", () => {
  test("added, hidden from students, shown again", async ({ page }) => {
    const slug = uniqueSlug("e2e-faqs");
    const question = `Is there a hostel? ${slug}`;
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/faqs`);
    await page.getByLabel("Question", { exact: true }).fill(question);
    await page
      .getByLabel("Answer", { exact: true })
      .fill("Yes, for boys and girls.");
    await page.getByRole("button", { name: "Add question" }).click();
    await expect(page.getByText("Question added.")).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(question)).toBeVisible();

    await page.goto(`${universityPath}/faqs`);
    const row = page.getByRole("listitem").filter({ hasText: question });
    await row.getByRole("button", { name: "Hide" }).click();
    await expect(row.getByText("Hidden")).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(question)).toHaveCount(0);

    await page.goto(`${universityPath}/faqs`);
    await row.getByRole("button", { name: "Show" }).click();
    await expect(row.getByText("Hidden")).toHaveCount(0);
    await page.goto(`/universities/${slug}`);
    await expect(page.getByText(question)).toBeVisible();
  });

  test("the tabs count what each part has", async ({ page }) => {
    const slug = uniqueSlug("e2e-tab-counts");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug);

    await page.goto(`${universityPath}/faqs`);
    await page
      .getByLabel("Question", { exact: true })
      .fill("When do classes start?");
    await page.getByLabel("Answer", { exact: true }).fill("In August.");
    await page.getByRole("button", { name: "Add question" }).click();
    await expect(page.getByText("Question added.")).toBeVisible();

    const tabs = page.getByRole("navigation", {
      name: "Parts of this university",
    });
    await expect(tabs.getByRole("link", { name: "FAQs (1)" })).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Dates (0)" })).toBeVisible();
  });
});
