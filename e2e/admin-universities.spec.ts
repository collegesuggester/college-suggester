import { expect, type Page, test } from "@playwright/test";

/**
 * Managing universities in the admin panel (ADM-02, ADM-07, ADM-09).
 * Accounts come from `npm run db:fixtures`.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};
const PARTNER = {
  email: "partner@example.test",
  password: "test-partner-password",
};

async function signInAsEditor(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** Unique per test run and worker, so parallel tests never share a page. */
function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${test.info().workerIndex}`;
}

function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

async function fillMinimum(page: Page, name: string, slug: string) {
  await page.getByLabel("Official name").fill(name);
  await page.getByLabel("Type of institution").selectOption("private");
  await page.getByLabel("State", { exact: true }).selectOption("odisha");
  await page.getByLabel("City", { exact: true }).fill("Bhubaneswar");
  await page.getByLabel("Official website").fill("www.example.ac.in");
  await page.getByLabel("Web address").fill(slug);
}

/** Adds a university through the form; returns its admin page address. */
async function addUniversity(page: Page, name: string, slug: string) {
  await page.goto("/admin/universities/new");
  await fillMinimum(page, name, slug);
  await page.getByRole("button", { name: "Add university" }).click();
  await expect(page).toHaveURL(
    /\/admin\/universities\/[0-9a-f-]{36}\?created=1$/,
  );
  return new URL(page.url()).pathname;
}

test.describe("Who can manage universities", () => {
  test("a content editor finds Universities in the menu", async ({ page }) => {
    await signInAsEditor(page);
    await page
      .getByRole("navigation", { name: "Admin sections" })
      .getByRole("link", { name: "Universities" })
      .click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Universities" }),
    ).toBeVisible();
    // The sample colleges from the fixtures are listed, live.
    await expect(page.getByText(/Test .* University/).first()).toBeVisible();
  });

  test("a partner is sent back to their own panel", async ({ page }) => {
    await page.goto("/partner/login");
    await page.getByLabel("Email").fill(PARTNER.email);
    await page.getByLabel("Password").fill(PARTNER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/partner$/);

    await page.goto("/admin/universities");
    await expect(page).toHaveURL(/\/partner$/);
  });

  test("someone signed out is asked to sign in", async ({ page }) => {
    await page.goto("/admin/universities/new");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});

test.describe("Adding and checking a university", () => {
  test("a new university starts hidden, so students can't see it", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-hidden");
    await signInAsEditor(page);
    await addUniversity(page, `Hidden College ${slug}`, slug);

    await expect(page.getByText("Added. It’s hidden")).toBeVisible();
    await expect(page.getByText("Hidden", { exact: true })).toBeVisible();

    const response = await page.goto(`/universities/${slug}`);
    expect(response?.status()).toBe(404);
  });

  test("a mistake doesn't wipe what was typed", async ({ page }) => {
    const slug = uniqueSlug("e2e-typo");
    await signInAsEditor(page);
    await page.goto("/admin/universities/new");
    await fillMinimum(page, `Typo College ${slug}`, slug);
    await page.getByLabel("PIN code").fill("12");
    await page.getByLabel("About", { exact: true }).fill("A long description.");
    await page.getByRole("button", { name: "Add university" }).click();

    await expect(page.getByText("PIN code must be 6 digits.")).toBeVisible();
    await expect(page.getByLabel("PIN code")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    // Everything else is still there.
    await expect(page.getByLabel("Official name")).toHaveValue(
      `Typo College ${slug}`,
    );
    await expect(page.getByLabel("About", { exact: true })).toHaveValue(
      "A long description.",
    );
    await expect(page.getByLabel("City", { exact: true })).toHaveValue(
      "Bhubaneswar",
    );
  });

  test("two universities can't share one address", async ({ page }) => {
    const slug = uniqueSlug("e2e-twice");
    await signInAsEditor(page);
    await addUniversity(page, `First ${slug}`, slug);

    await page.goto("/admin/universities/new");
    await fillMinimum(page, `Second ${slug}`, slug);
    await page.getByRole("button", { name: "Add university" }).click();

    await expect(page.getByText(`First ${slug} already uses`)).toBeVisible();
  });

  test("it can't go live until it has been checked (ADM-10)", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-unchecked");
    await signInAsEditor(page);
    await addUniversity(page, `Unchecked ${slug}`, slug);

    await expect(page.getByText("Before it can go live:")).toBeVisible();
    await page.getByRole("button", { name: "Make live" }).click();

    await expect(page.getByText("It can't go live yet:")).toBeVisible();
    const response = await page.goto(`/universities/${slug}`);
    expect(response?.status()).toBe(404);
  });
});

test.describe("A university's life on the website", () => {
  test("checked, made live, renamed, archived and restored — links never break", async ({
    page,
  }) => {
    // A whole life story in one test: give it three times the usual time.
    test.slow();
    const slug = uniqueSlug("e2e-journey");
    const renamed = `${slug}-campus`;
    const name = `Journey College ${slug}`;

    await signInAsEditor(page);
    const adminPath = await addUniversity(page, name, slug);

    // 1. Checked: a date and a source, then live.
    await page.getByLabel("Sources").fill("https://www.example.ac.in/about");
    await page.getByLabel("Last verified").fill(todayInIndia());
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(
      page.getByText("It's live: students can see it now."),
    ).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

    // 2. Renamed: the old address sends people to the new one, permanently.
    await page.goto(adminPath);
    await page.getByLabel("Web address").fill(renamed);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText(
        `The old address /universities/${slug} now sends visitors here.`,
      ),
    ).toBeVisible();

    const moved = await page.request.get(`/universities/${slug}`, {
      maxRedirects: 0,
    });
    expect([301, 308]).toContain(moved.status());
    await page.goto(`/universities/${slug}`);
    await expect(page).toHaveURL(new RegExp(`/universities/${renamed}$`));

    // The Hindi page redirects to the Hindi page.
    await page.goto(`/hi/universities/${slug}`);
    await expect(page).toHaveURL(new RegExp(`/hi/universities/${renamed}$`));

    // 3. Archived: off the site, and both addresses lead to its city.
    await page.goto(adminPath);
    await page
      .getByLabel("Send visitors of its page to")
      .selectOption("/universities/city/bhubaneswar");
    await page.getByRole("button", { name: "Archive" }).click();
    // The page turns into its archived state, with where visitors now go.
    await expect(
      page.getByText(/^Archived\. Its page sends visitors to/),
    ).toBeVisible();
    await expect(
      page.getByText("/universities/city/bhubaneswar"),
    ).toBeVisible();

    await page.goto(`/universities/${renamed}`);
    await expect(page).toHaveURL(/\/universities\/city\/bhubaneswar$/);
    await page.goto(`/universities/${slug}`);
    await expect(page).toHaveURL(/\/universities\/city\/bhubaneswar$/);

    await page.goto("/admin/universities?view=archived");
    await expect(page.getByText(name)).toBeVisible();

    // 4. Restored: back as Hidden, the old address points at it again.
    await page.goto(adminPath);
    await page.getByRole("button", { name: "Restore" }).click();
    await expect(
      page.getByText("Hidden: only the team can see it."),
    ).toBeVisible();

    const hidden = await page.goto(`/universities/${renamed}`);
    expect(hidden?.status()).toBe(404);

    await page.goto(adminPath);
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(
      page.getByText("It's live: students can see it now."),
    ).toBeVisible();
    await page.goto(`/universities/${slug}`);
    await expect(page).toHaveURL(new RegExp(`/universities/${renamed}$`));
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  });

  test("a live university can't lose what it needed to go live", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-keep");
    await signInAsEditor(page);
    const adminPath = await addUniversity(page, `Keep College ${slug}`, slug);

    await page.getByLabel("Sources").fill("https://www.example.ac.in/about");
    await page.getByLabel("Last verified").fill(todayInIndia());
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
    await page.goto(adminPath);
    await page.getByRole("button", { name: "Make live" }).click();
    await expect(
      page.getByText("It's live: students can see it now."),
    ).toBeVisible();

    await page.goto(adminPath);
    // Let the form finish loading first: typing while React hydrates can have
    // the saved value put back mid-edit (it once left "ttps://…" behind).
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Sources").fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(
      page.getByText(/It's live on the website, so it still needs this/),
    ).toBeVisible();
  });
});

test.describe("Finding a university", () => {
  test("search narrows the list and keeps the tab", async ({ page }) => {
    const slug = uniqueSlug("e2e-find");
    const name = `Findable College ${slug}`;
    await signInAsEditor(page);
    await addUniversity(page, name, slug);

    await page.goto("/admin/universities?view=hidden");
    await page.getByLabel("Search universities").fill(name);
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/view=hidden/);
    await expect(
      page.getByRole("link", { name: new RegExp(name) }),
    ).toHaveCount(1);
  });
});
