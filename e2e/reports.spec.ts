import { expect, type Page, test } from "@playwright/test";

/**
 * Partner performance report and the morning reminders' address (Phase 3).
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};
const CRON_SECRET = "e2e-cron-secret-0123456789abcdef0123456789";

async function signIn(page: Page, who: typeof ADMIN) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test("the admin sees how each partner is doing", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("link", { name: "Reports" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Partner performance" }),
  ).toBeVisible();
  const table = page.getByRole("table", {
    name: "Partner performance, last 30 days",
  });
  await expect(
    table.getByRole("rowheader", { name: /Test Partner/ }),
  ).toBeVisible();
  await expect(
    table.getByRole("columnheader", { name: "Typical time to first call" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Last 7 days" }).click();
  await expect(page).toHaveURL(/days=7/);
  await expect(
    page.getByRole("table", { name: "Partner performance, last 7 days" }),
  ).toBeVisible();
});

test("a content editor can't open the report", async ({ page }) => {
  await signIn(page, EDITOR);
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0);
  expect((await page.goto("/admin/reports/partners"))?.status()).toBe(404);
});

test("the reminders run only for the server's timer, once a day", async ({
  request,
}) => {
  const url = "/api/cron/daily-digest";
  expect((await request.post(url)).status()).toBe(404);
  expect(
    (
      await request.post(url, {
        headers: { authorization: "Bearer a-wrong-secret" },
      })
    ).status(),
  ).toBe(404);

  const first = await request.post(url, {
    headers: { authorization: `Bearer ${CRON_SECRET}` },
  });
  expect(first.status()).toBe(200);
  const result = (await first.json()) as { status: string; day: string };
  expect(["sent", "skipped"]).toContain(result.status);

  // Whatever the first call found, a second the same day sends nothing.
  const again = await request.post(url, {
    headers: { authorization: `Bearer ${CRON_SECRET}` },
  });
  expect(await again.json()).toEqual({ status: "skipped", day: result.day });
});
