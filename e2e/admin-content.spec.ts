import { expect, type Page, test } from "@playwright/test";

import { startHeading } from "./helpers/editor";

/**
 * The Content area: pages, homepage sections, questions, testimonials, menus
 * and plans, from the admin panel to what visitors see (A15).
 *
 * These change shared site content, so they run on one project only, use
 * content no other test reads (the Disclaimer page, one section, their own
 * question and testimonial), and put things back.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

function stamp() {
  return `${String(Date.now()).slice(-6)}${test.info().workerIndex}`;
}

/**
 * Puts the Disclaimer page back as a fresh database has it: hidden, with no
 * text. Nothing to do on a first run; after a failed attempt it lets CI's
 * retry (or a repeated run) test the same thing again, instead of failing
 * because the page is already published.
 */
async function resetDisclaimer(page: Page) {
  await page.goto("/admin/content/pages/disclaimer");
  const editor = page.getByRole("textbox", { name: "Page text" });
  await expect(editor).toBeVisible();
  const hide = page.getByRole("button", { name: "Hide from the website" });
  if (await hide.isVisible()) {
    await hide.click();
    await expect(
      page.getByText(/Hidden\. It is off the website/),
    ).toBeVisible();
  }
  if ((await editor.textContent())?.trim()) {
    await editor.click();
    await editor.press("ControlOrMeta+a");
    await editor.press("Delete");
    await page.getByRole("button", { name: "Save page" }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  }
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "Changes shared site content: one project is enough");
});

test.describe("Pages", () => {
  test("stay hidden until they have words, then go live with their footer link", async ({
    page,
  }) => {
    await signIn(page);
    await resetDisclaimer(page);
    await page.goto("/admin/content/pages/disclaimer");

    // Nothing to show, nothing to publish.
    await page.getByRole("button", { name: "Publish on the website" }).click();
    await expect(page.getByText(/Write the page text first/)).toBeVisible();
    expect((await page.request.get("/disclaimer")).status()).toBe(404);

    // Written in the writing editor: a heading from the toolbar, then text.
    const editor = page.getByRole("textbox", { name: "Page text" });
    await editor.click();
    await startHeading(page, editor);
    await page.keyboard.insertText("Disclaimer");
    await editor.press("Enter");
    await page.keyboard.insertText(
      "College Suggester gives guidance, not guarantees of admission.",
    );
    await expect(
      editor.getByRole("heading", { level: 2, name: "Disclaimer" }),
    ).toBeVisible();
    // Even HTML sent past the editor is cleaned when saved.
    await page
      .locator('input[type="hidden"][name="body"]')
      .evaluate((input: HTMLInputElement) => {
        input.value += "<script>alert(1)</script>";
      });
    await page.getByRole("button", { name: "Save page" }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Publish on the website" }).click();
    await expect(
      page.getByText(/Published\. It is on the website now/),
    ).toBeVisible();

    await page.goto("/disclaimer");
    await expect(
      page.getByRole("heading", { level: 2, name: "Disclaimer" }),
    ).toBeVisible();
    await expect(page.getByText(/guidance, not guarantees/)).toBeVisible();
    // A script typed into the editor never reaches visitors.
    expect(await page.content()).not.toContain("alert(1)");

    // Hidden again: a real 404 (the state other tests expect for the rest).
    await page.goto("/admin/content/pages/disclaimer");
    await page.getByRole("button", { name: "Hide from the website" }).click();
    await expect(
      page.getByText(/Hidden\. It is off the website/),
    ).toBeVisible();
    expect((await page.request.get("/disclaimer")).status()).toBe(404);
  });
});

test.describe("Homepage sections", () => {
  test("a hidden section leaves the homepage, and comes back when shown", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/");
    await expect(page.locator('[data-section="how_it_works"]')).toBeVisible();

    await page.goto("/admin/content/homepage");
    const row = page.getByRole("listitem").filter({ hasText: "How it works" });
    await row.getByRole("button", { name: "Hide" }).click();
    await expect(row.getByText("Hidden", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.locator('[data-section="how_it_works"]')).toHaveCount(0);

    await page.goto("/admin/content/homepage");
    await row.getByRole("button", { name: "Show" }).click();
    await expect(row.getByText("Shown", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.locator('[data-section="how_it_works"]')).toBeVisible();
  });
});

test.describe("Homepage questions", () => {
  test("a question appears on the homepage with structured data, and can be hidden and deleted", async ({
    page,
  }) => {
    const question = `Is counselling free ${stamp()}?`;
    await signIn(page);
    await page.goto("/admin/content/faqs");

    await page.getByRole("textbox", { name: "Question" }).fill("no");
    await page.getByRole("textbox", { name: "Answer" }).fill("no");
    await page.getByRole("button", { name: "Add question" }).click();
    await expect(page.getByText("Enter the question.")).toBeVisible();

    await page.getByRole("textbox", { name: "Question" }).fill(question);
    await page
      .getByRole("textbox", { name: "Answer" })
      .fill("Yes: the first call is free.");
    await page.getByRole("button", { name: "Add question" }).click();
    await expect(page.getByText("Question added.")).toBeVisible();

    await page.goto("/");
    await expect(page.getByText(question)).toBeVisible();
    expect(await page.content()).toContain('"@type":"FAQPage"');

    await page.goto("/admin/content/faqs");
    const row = page.getByRole("listitem").filter({ hasText: question });
    await row.getByRole("button", { name: "Hide" }).click();
    await expect(row.getByText("Hidden", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.getByText(question)).toHaveCount(0);

    await page.goto("/admin/content/faqs");
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await row.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText(question)).toHaveCount(0);
  });
});

test.describe("Testimonials", () => {
  test("are shown only with the student's consent on file", async ({
    page,
  }) => {
    const name = `Student ${stamp()}`;
    const quote = `The counsellor was clear and kind ${stamp()}.`;
    await signIn(page);
    await page.goto("/admin/content/testimonials");

    await page.getByLabel("Student's name").fill(name);
    await page.getByLabel("What the student said").fill(quote);
    await page.getByRole("button", { name: "Add testimonial" }).click();
    await expect(
      page.getByText(/Testimonial added\. It is hidden/),
    ).toBeVisible();

    // No consent, no showing.
    const row = page.getByRole("listitem").filter({ hasText: name });
    await row.getByRole("button", { name: "Show" }).click();
    await expect(page.getByText(/Tick .Consent on file. first/)).toBeVisible();

    await row.getByRole("button", { name: "Edit" }).click();
    await row.getByLabel(/Consent on file/).check();
    await row.getByRole("button", { name: "Save testimonial" }).click();
    await expect(row.getByText("Saved.", { exact: true })).toBeVisible();

    await row.getByRole("button", { name: "Show" }).click();
    await expect(row.getByText("Shown", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.getByText(quote)).toBeVisible();

    // Withdrawing consent takes it off the site at once.
    await page.goto("/admin/content/testimonials");
    await row.getByRole("button", { name: "Edit" }).click();
    await row.getByLabel(/Consent on file/).uncheck();
    await row.getByRole("button", { name: "Save testimonial" }).click();
    await expect(row.getByText(/taken off the website/)).toBeVisible();
    await page.goto("/");
    await expect(page.getByText(quote)).toHaveCount(0);

    await page.goto("/admin/content/testimonials");
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await row.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText(name)).toHaveCount(0);
  });
});

test.describe("Menus and plans", () => {
  test("a link's words are checked before they are saved", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/content/menus");
    await expect(page.getByRole("heading", { name: /Header/ })).toBeVisible();
    const first = page.getByRole("listitem").first();
    const input = first.getByRole("textbox");
    const original = await input.inputValue();
    await input.fill("x");
    await first.getByRole("button", { name: "Rename" }).click();
    await expect(first.getByText(/at least 2 characters/)).toBeVisible();
    // Nothing was changed.
    await page.reload();
    await expect(
      page.getByRole("listitem").first().getByRole("textbox"),
    ).toHaveValue(original);
  });

  test("a plan's price is checked, and its words can be changed and put back", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto("/admin/content/plans");
    const row = page.getByRole("listitem").first();
    await row.getByRole("button", { name: "Edit" }).click();

    const tagline = row.getByLabel("Tagline");
    const original = await tagline.inputValue();

    await row.getByLabel("Price (₹)").fill("cheap");
    await row.getByRole("button", { name: "Save plan" }).click();
    await expect(row.getByText(/Enter the price in rupees/)).toBeVisible();

    const changed = `Tagline ${stamp()}`;
    await row
      .getByLabel("Price (₹)")
      .fill(
        (await row.getByLabel("Price (₹)").inputValue()).replace(/\D/g, "") ||
          "1000",
      );
    await tagline.fill(changed);
    await row.getByRole("button", { name: "Save plan" }).click();
    await expect(row.getByText("Saved.", { exact: true })).toBeVisible();
    await page.goto("/plans");
    await expect(page.getByText(changed)).toBeVisible();

    // Put it back.
    await page.goto("/admin/content/plans");
    await row.getByRole("button", { name: "Edit" }).click();
    await row.getByLabel("Tagline").fill(original);
    await row.getByRole("button", { name: "Save plan" }).click();
    await expect(row.getByText("Saved.", { exact: true })).toBeVisible();
  });
});
