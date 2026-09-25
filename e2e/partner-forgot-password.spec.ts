import { createHash, randomBytes } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";
import pg from "pg";

import { e2eDatabaseUrl } from "../src/lib/db/e2e-database";

/**
 * A partner who forgot their password: ask for a link, choose a new password
 * from it, and the link stops working. The emailed link can't be read from a
 * browser test (the message goes to the server log), so the test stores a
 * token whose value it knows, exactly as the app does: only its hash.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

function stamp() {
  return `${String(Date.now()).slice(-6)}${test.info().workerIndex}`;
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "Rate-limited requests: one project is enough");
});

/** A partner made through the real flow, so the fixture partner is untouched. */
async function newPartner(page: Page, email: string) {
  await page.goto("/join-as-partner");
  await page.getByLabel("Full name").fill(`Forgetful Partner ${stamp()}`);
  await page
    .getByLabel("Mobile number")
    .fill(`7${String(Date.now()).slice(-9)}`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("City").fill("Cuttack");
  await page.getByRole("checkbox", { name: "Engineering" }).check();
  await page
    .getByRole("checkbox", { name: /College Suggester may keep the details/ })
    .check();
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText(/we have your application/)).toBeVisible();

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill(ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/partners");
  await page
    .getByRole("link", { name: /Forgetful Partner/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Documents verified" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Approve and create account" })
    .click();
  await expect(page.getByText(/Approved as PT-\d+/)).toBeVisible();
}

async function storeToken(email: string) {
  const raw = randomBytes(32).toString("base64url");
  const client = new pg.Client({
    connectionString: e2eDatabaseUrl(process.env),
  });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       SELECT gen_random_uuid(), id, $2, now() + interval '1 hour' FROM users WHERE email = $1`,
      [email, createHash("sha256").update(raw).digest("hex")],
    );
  } finally {
    await client.end();
  }
  return raw;
}

test("asking for a link says the same thing for any email", async ({
  page,
}) => {
  await page.goto("/partner/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL(/\/partner\/forgot-password$/);

  await page.getByLabel("Email").fill(`nobody-${stamp()}@example.test`);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(
    page.getByText(
      /If that email belongs to a partner account, we have sent a link/,
    ),
  ).toBeVisible();
});

test("a link that was never issued does not work", async ({ page }) => {
  await page.goto(
    `/partner/reset-password?token=${randomBytes(32).toString("base64url")}`,
  );
  await expect(page.getByText(/doesn.t work any more/)).toBeVisible();
  await page.goto("/partner/reset-password?token=short");
  await expect(page.getByText(/doesn.t work any more/)).toBeVisible();
});

test("choosing a new password from the link signs in with it, once", async ({
  page,
}) => {
  const email = `forgot-${stamp()}@example.test`;
  await newPartner(page, email);
  const token = await storeToken(email);

  await page.context().clearCookies();
  await page.goto(`/partner/reset-password?token=${token}`);
  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByLabel("New password again").fill("short");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText(/at least 12 characters/)).toBeVisible();

  await page
    .getByLabel("New password", { exact: true })
    .fill("a brand new long password");
  await page.getByLabel("New password again").fill("a different long password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText(/don.t match/)).toBeVisible();

  await page
    .getByLabel("New password", { exact: true })
    .fill("a brand new long password");
  await page.getByLabel("New password again").fill("a brand new long password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/partner\/login\?reset=1$/);
  await expect(page.getByText(/Your password was changed/)).toBeVisible();

  // The new password works, and no "choose your own" step follows.
  await page.getByLabel("Email").fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("a brand new long password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/partner$/);

  // The link worked once.
  await page.context().clearCookies();
  await page.goto(`/partner/reset-password?token=${token}`);
  await expect(page.getByText(/doesn.t work any more/)).toBeVisible();
});
