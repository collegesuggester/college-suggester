import { expect, type Page, test } from "@playwright/test";

/**
 * The course catalogue in the admin panel (CRS-03), from adding a field and a
 * course to the page students see. Every test makes its own field, so it
 * never touches the fixtures other tests rely on.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

function stamp() {
  return `${Date.now()}${test.info().workerIndex}`;
}

async function signInAsEditor(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function addField(page: Page, name: string) {
  await page.goto("/admin/courses");
  await page.getByLabel("Name of the field").fill(name);
  await page.getByRole("button", { name: "Add field" }).click();
  await expect(page.getByText(/^Field added\./)).toBeVisible();
}

/** Adds a (hidden) course; returns its admin address. */
async function addCourse(
  page: Page,
  course: { name: string; field: string; overview?: string },
) {
  await page.goto("/admin/courses/new");
  await page.getByLabel("Name", { exact: true }).fill(course.name);
  await page
    .getByLabel("Field", { exact: true })
    .selectOption({ label: course.field });
  if (course.overview) {
    await page.getByLabel("Overview").fill(course.overview);
  }
  await page.getByRole("button", { name: "Add course" }).click();
  await expect(page).toHaveURL(/\/admin\/courses\/[0-9a-f-]{36}\?created=1$/);
  return new URL(page.url()).pathname;
}

async function makeLive(page: Page, adminPath: string) {
  await page.goto(adminPath);
  await page.getByRole("button", { name: "Make live" }).click();
  await expect(page.getByText(/^It's live/)).toBeVisible();
}

test.describe("The course catalogue", () => {
  test("is in the admin menu, with each course's page status", async ({
    page,
  }) => {
    await signInAsEditor(page);
    await page
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link", { name: "Courses" })
      .click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Courses" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Engineering" }),
    ).toBeVisible();
    // The fixtures' colleges offer B.Tech CSE, so it has a page.
    const row = page
      .getByRole("listitem")
      .filter({ hasText: "B.Tech - Computer Science (CSE)" });
    // The badge, not the sentence beside it (which ends "Has a page.").
    await expect(row.getByText("Has a page", { exact: true })).toBeVisible();
  });

  test("a new course is hidden, live once ready, and hidden again", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Field ${id}`;
    const fieldSlug = `e2e-field-${id}`;
    const name = `E2E Robotics ${id}`;
    const slug = `e2e-robotics-${id}`;
    const overview = `Robotics builds machines that sense and act. ${id}`;

    await signInAsEditor(page);
    await addField(page, field);
    const adminPath = await addCourse(page, { name, field, overview });

    // Hidden: no page.
    expect((await page.goto(`/courses/${fieldSlug}/${slug}`))?.status()).toBe(
      404,
    );

    await makeLive(page, adminPath);
    await page.goto(`/courses/${fieldSlug}/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByText(overview)).toBeVisible();

    // And it appears in its field and in the course list.
    await page.goto(`/courses/${fieldSlug}`);
    await expect(
      page.getByRole("link", { name: new RegExp(name) }),
    ).toBeVisible();
    await page.goto("/courses");
    await expect(
      page.getByRole("link", { name: new RegExp(field) }),
    ).toBeVisible();

    // Hidden again: the page goes.
    await page.goto(adminPath);
    await page.getByRole("button", { name: "Hide from website" }).click();
    await expect(page.getByText(/^It's hidden/)).toBeVisible();
    expect((await page.goto(`/courses/${fieldSlug}/${slug}`))?.status()).toBe(
      404,
    );
  });

  test("a course with no college and no overview has no page, and says why", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Empty ${id}`;
    const name = `E2E Blank ${id}`;

    await signInAsEditor(page);
    await addField(page, field);
    const adminPath = await addCourse(page, { name, field });
    await makeLive(page, adminPath);

    await expect(
      page.getByText(/No page yet: add an overview/).first(),
    ).toBeVisible();
    expect(
      (await page.goto(`/courses/e2e-empty-${id}/e2e-blank-${id}`))?.status(),
    ).toBe(404);

    // Writing an overview gives it a page.
    await page.goto(adminPath);
    await page.getByLabel("Overview").fill("Now it has something to say.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
    await page.goto(`/courses/e2e-empty-${id}/e2e-blank-${id}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  });

  test("archiving sends the old address to its field, and restoring undoes it", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Archive ${id}`;
    const fieldSlug = `e2e-archive-${id}`;
    const keeper = `E2E Keeper ${id}`;
    const leaving = `E2E Leaving ${id}`;

    await signInAsEditor(page);
    await addField(page, field);
    const keeperPath = await addCourse(page, {
      name: keeper,
      field,
      overview: "This one stays.",
    });
    await makeLive(page, keeperPath);
    const leavingPath = await addCourse(page, {
      name: leaving,
      field,
      overview: "This one goes.",
    });
    await makeLive(page, leavingPath);

    const oldAddress = `/courses/${fieldSlug}/e2e-leaving-${id}`;
    await page.goto(oldAddress);
    await expect(
      page.getByRole("heading", { level: 1, name: leaving }),
    ).toBeVisible();

    // Another live course remains, so its field is the first offer.
    await page.goto(leavingPath);
    await expect(page.getByLabel("Send visitors of its page to")).toHaveValue(
      `/courses/${fieldSlug}`,
    );
    await page.getByRole("button", { name: "Archive course" }).click();
    // The page turns into its archived state, so the button to undo it is the
    // proof: the form that showed a message is gone by then.
    await expect(
      page.getByRole("button", { name: "Restore course" }),
    ).toBeVisible();

    const moved = await page.request.get(oldAddress, { maxRedirects: 0 });
    expect([301, 308]).toContain(moved.status());
    await page.goto(oldAddress);
    await expect(page).toHaveURL(new RegExp(`/courses/${fieldSlug}$`));
    await expect(
      page.getByRole("link", { name: new RegExp(keeper) }),
    ).toBeVisible();

    // Not offered in the enquiry form any more.
    await page.goto("/");
    await expect(
      page
        .getByLabel("Course", { exact: true })
        .locator("option", { hasText: leaving }),
    ).toHaveCount(0);
    await expect(
      page
        .getByLabel("Course", { exact: true })
        .locator("option", { hasText: keeper }),
    ).toHaveCount(1);

    // Restored as Hidden: the old address is a plain 404 again.
    await page.goto(leavingPath);
    await page.getByRole("button", { name: "Restore course" }).click();
    await expect(page.getByText("Hidden: no page.").first()).toBeVisible();
    expect((await page.goto(oldAddress))?.status()).toBe(404);
  });

  test("the last course in a field offers the whole list first", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Solo ${id}`;
    await signInAsEditor(page);
    await addField(page, field);
    const adminPath = await addCourse(page, {
      name: `E2E Only ${id}`,
      field,
      overview: "Alone in its field.",
    });
    await makeLive(page, adminPath);

    await page.goto(adminPath);
    await expect(page.getByLabel("Send visitors of its page to")).toHaveValue(
      "/courses",
    );
  });

  test("the order set here is the order students see", async ({ page }) => {
    const id = stamp();
    const field = `E2E Order ${id}`;
    const fieldSlug = `e2e-order-${id}`;
    const first = `E2E Alpha ${id}`;
    const second = `E2E Beta ${id}`;

    await signInAsEditor(page);
    await addField(page, field);
    for (const name of [first, second]) {
      const path = await addCourse(page, {
        name,
        field,
        overview: `About ${name}.`,
      });
      await makeLive(page, path);
    }

    const publicOrder = async () => {
      await page.goto(`/courses/${fieldSlug}`);
      return page.locator("main ul li h2").allTextContents();
    };
    expect(await publicOrder()).toEqual([first, second]);

    await page.goto("/admin/courses");
    await page.getByRole("button", { name: `Move “${second}” up` }).click();
    // Wait for the saved order, not the button: it is also disabled mid-save.
    await expect.poll(async () => publicOrder()).toEqual([second, first]);
  });

  test("a field can be renamed and hidden", async ({ page }) => {
    const id = stamp();
    const field = `E2E Rename ${id}`;
    const renamed = `E2E Renamed ${id}`;
    const fieldSlug = `e2e-rename-${id}`;

    await signInAsEditor(page);
    await addField(page, field);
    const path = await addCourse(page, {
      name: `E2E Inside ${id}`,
      field,
      overview: "Inside the field.",
    });
    await makeLive(page, path);

    await page.goto("/admin/courses");
    const section = page.getByRole("region", { name: field });
    // Exact: the field's own "Move … up" buttons carry its name too.
    await section.getByRole("button", { name: "Rename", exact: true }).click();
    await section.getByLabel(`New name for ${field}`).fill(renamed);
    await section.getByRole("button", { name: "Save name" }).click();
    // Page level: the section is now named after the new name.
    await expect(page.getByText("Renamed.")).toBeVisible();

    // The web address stays: only the words change.
    await page.goto(`/courses/${fieldSlug}`);
    await expect(
      page.getByRole("heading", { level: 1, name: renamed }),
    ).toBeVisible();

    await page.goto("/admin/courses");
    await page
      .getByRole("region", { name: renamed })
      .getByRole("button", { name: "Hide field" })
      .click();
    await expect(page.getByText(/^Hidden, with all its courses/)).toBeVisible();
    expect((await page.goto(`/courses/${fieldSlug}`))?.status()).toBe(404);
  });

  test("a mistake keeps what was typed, and a taken address is refused", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Typo ${id}`;
    await signInAsEditor(page);
    await addField(page, field);

    await page.goto("/admin/courses/new");
    await page
      .getByLabel("Name", { exact: true })
      .fill(`E2E Typo Course ${id}`);
    await page
      .getByLabel("Field", { exact: true })
      .selectOption({ label: field });
    await page.getByLabel("Typical duration (years)").fill("3.3");
    await page
      .getByLabel("Overview")
      .fill("A long description that must survive.");
    await page.getByRole("button", { name: "Add course" }).click();

    await expect(page.getByText(/Duration goes in half years/)).toBeVisible();
    await expect(page.getByLabel("Overview")).toHaveValue(
      "A long description that must survive.",
    );
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
      `E2E Typo Course ${id}`,
    );

    // An address already in use.
    await page.getByLabel("Typical duration (years)").fill("3");
    await page.getByLabel("Web address (optional)").fill("btech-cse");
    await page.getByRole("button", { name: "Add course" }).click();
    await expect(
      page.getByText(/already uses the web address “btech-cse”/),
    ).toBeVisible();
  });

  test("a hidden course is not offered in the enquiry form, a live one is", async ({
    page,
  }) => {
    const id = stamp();
    const field = `E2E Form ${id}`;
    const name = `E2E Offered ${id}`;
    await signInAsEditor(page);
    await addField(page, field);
    const adminPath = await addCourse(page, { name, field });

    const option = () =>
      page
        .getByLabel("Course", { exact: true })
        .locator("option", { hasText: name });
    await page.goto("/");
    await expect(option()).toHaveCount(0);

    await makeLive(page, adminPath);
    await page.goto("/");
    await expect(option()).toHaveCount(1);
  });
});
