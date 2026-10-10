import { expect, type Page, test } from "@playwright/test";
import readXlsxFile from "read-excel-file/node";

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

test("the channel report shows where leads came from", async ({ page }) => {
  // A lead with a campaign, so the campaign table has a row.
  const phone = `9016${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
  await page.goto(
    "/?utm_source=instagram&utm_medium=social&utm_campaign=E2E%20Reels",
  );
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill("Channel Student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=LD-\d+/);

  await signIn(page, ADMIN);
  await page.goto("/admin/reports/partners?days=7");
  await page
    .getByRole("navigation", { name: "Reports" })
    .getByRole("link", { name: "Channels" })
    .click();
  // The period carries across reports.
  await expect(page).toHaveURL(/\/admin\/reports\/channels\?days=7$/);

  const channels = page.getByRole("table", { name: "Channels, last 7 days" });
  await expect(
    channels.getByRole("rowheader", { name: "Instagram" }),
  ).toBeVisible();
  await expect(
    channels.getByRole("rowheader", { name: "All channels" }),
  ).toBeVisible();
  await expect(
    channels.getByRole("columnheader", { name: "Money received" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("table", { name: "Campaigns, last 7 days" })
      .getByRole("rowheader", { name: "E2E Reels" }),
  ).toBeVisible();
});

test("both reports download as Excel, for the period on screen", async ({
  page,
  playwright,
}) => {
  await signIn(page, ADMIN);
  await page.goto("/admin/reports/partners?days=7");
  const partnersHref = await page
    .getByRole("link", { name: "Download Excel" })
    .getAttribute("href");
  expect(partnersHref).toBe("/admin/reports/partners/export?days=7");
  const partners = await page.request.get(partnersHref!);
  expect(partners.status()).toBe(200);
  expect(partners.headers()["content-disposition"]).toMatch(
    /attachment; filename="partner-report-7-days-\d{4}-\d{2}-\d{2}\.xlsx"/,
  );
  expect(partners.headers()["cache-control"]).toBe("no-store");
  const partnerSheet = (await readXlsxFile(await partners.body()))[0]!;
  expect(partnerSheet.sheet).toBe("Partners");
  expect(partnerSheet.data[0]).toContain("Sales (Rs)");
  expect(partnerSheet.data.some((row) => row[0] === "Test Partner")).toBe(true);

  await page.goto("/admin/reports/channels?days=30");
  const channels = await page.request.get(
    (await page
      .getByRole("link", { name: "Download Excel" })
      .getAttribute("href"))!,
  );
  expect(channels.status()).toBe(200);
  const sheets = await readXlsxFile(await channels.body());
  expect(sheets.map((s) => s.sheet)).toEqual(["Channels", "Campaigns"]);
  expect(sheets[0]!.data.at(-1)?.[0]).toBe("All channels");

  // Signed out, or a content editor: no file.
  const signedOut = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL,
  });
  expect(
    (await signedOut.get("/admin/reports/partners/export?days=30")).status(),
  ).toBe(403);
  await signedOut.dispose();
});
