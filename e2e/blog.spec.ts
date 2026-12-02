import { expect, test } from "@playwright/test";

import { startHeading } from "./helpers/editor";

/**
 * The blog (BLOG-01…04): an editor writes an article in the admin panel,
 * publishing waits for a real article, and visitors read it with related
 * universities and the free counselling form at the end.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const UNIVERSITY = "Test Institute of Technology";

/** About 170 words, comfortably over the 150 needed to publish. */
const LONG_TEXT = Array.from(
  { length: 17 },
  (_, i) =>
    `Point ${i + 1}: compare fees, placements and hostel costs before you apply anywhere.`,
).join(" ");

test("write an article, publish it, and read it on the site", async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  // Unique per run and per browser: phone and desktop run at the same moment.
  const stamp = `${String(Date.now()).slice(-6)}${test.info().project.name.slice(0, 1)}${Math.floor(Math.random() * 100)}`;
  const title = `Choosing a B.Tech college ${stamp}`;
  const category = `Guides ${stamp}`;

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/);

  await page.goto("/admin/content");
  await page.getByRole("link", { name: /Blog/ }).click();
  await page.getByLabel("New category").fill(category);
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByText(`Added ${category}.`)).toBeVisible();

  await page.getByLabel("New article title").fill(title);
  await page.getByRole("button", { name: "Start writing" }).click();
  await expect(page).toHaveURL(/\/admin\/content\/blog\/[0-9a-f-]{36}$/);

  // A short draft can be saved, but not published.
  const editor = page.getByRole("textbox", { name: "Article" });
  await editor.click();
  await editor.fill("Just a few words for now.");
  await page.getByLabel("Category").selectOption({ label: category });
  await page.getByRole("checkbox", { name: UNIVERSITY }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/Write at least 150 words/)).toBeVisible();

  // A real article: a heading made with the toolbar, then the text.
  await editor.click();
  await editor.press("Control+a");
  await editor.press("Delete");
  await startHeading(page, editor);
  // Pasted, not typed key by key: typing 170 words is slow on a busy laptop.
  await page.keyboard.insertText("What to compare");
  await editor.press("Enter");
  await page.keyboard.insertText(LONG_TEXT);
  await expect(
    editor.getByRole("heading", { level: 2, name: "What to compare" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/Published at \/blog\//)).toBeVisible();
  const slug = (await page
    .getByText(/Published at \/blog\//)
    .textContent())!.match(/\/blog\/([a-z0-9-]+)/)![1]!;

  // A visitor finds it in the list, in its category, and reads it.
  const visitor = await browser.newContext();
  const reader = await visitor.newPage();
  await reader.goto("/blog");
  await reader.getByRole("link", { name: category }).click();
  await expect(reader).toHaveURL(/\/blog\/category\//);
  await reader.getByRole("link", { name: title }).click();
  await expect(reader).toHaveURL(new RegExp(`/blog/${slug}$`));
  await expect(
    reader.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(
    reader.getByRole("heading", { level: 2, name: "What to compare" }),
  ).toBeVisible();
  await expect(
    reader.getByText(/compare fees, placements/).first(),
  ).toBeVisible();
  await expect(
    reader.getByRole("heading", { name: "Universities in this article" }),
  ).toBeVisible();
  await expect(reader.getByRole("heading", { name: UNIVERSITY })).toBeVisible();
  // The free counselling form at the end, with this article as its source.
  await expect(reader.locator('input[name="sourcePage"]')).toHaveValue(
    `/blog/${slug}`,
  );

  // Google is told about it.
  const sitemap = await reader.request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain(`/blog/${slug}`);

  // Hidden again, it is gone for visitors.
  await page.getByRole("button", { name: "Hide from the site" }).click();
  await expect(page.getByText("Hidden from the site.")).toBeVisible();
  expect((await reader.goto(`/blog/${slug}`))?.status()).toBe(404);
  await visitor.close();
});

test("an unknown article or category is not found", async ({ page }) => {
  expect((await page.goto("/blog/no-such-article"))?.status()).toBe(404);
  expect((await page.goto("/blog/category/no-such-category"))?.status()).toBe(
    404,
  );
});
