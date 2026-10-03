import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * Documents (DASH-02): a student uploads a marksheet, the admin opens and
 * checks it on the lead, nobody else can open it, and the student can
 * delete it.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

/** A 10-digit mobile starting 9014… that no other test uses. */
function uniqueMobile() {
  return `9014${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n",
);

async function signInStudent(page: Page, phone: string) {
  await page.goto("/login/student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/student");
}

test("upload, open, check and delete a document; nobody else can open it", async ({
  page,
  browser,
  playwright,
}) => {
  test.setTimeout(150_000);
  const phone = uniqueMobile();
  const name = `Doc Student ${phone.slice(-4)}`;

  // An enquiry first, so the admin has a lead to look at.
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
  const code = new URL(page.url()).searchParams.get("ref") ?? "";

  await signInStudent(page, phone);
  await page.goto("/student/documents");
  await expect(page.getByText("No documents yet.")).toBeVisible();

  // A file that only pretends to be a PDF is refused.
  await page.getByLabel("What is it?").selectOption({ label: "Other" });
  await page.getByLabel("File").setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("<html><script>alert(1)</script>"),
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(
    page.getByText("Only PDF, JPG or PNG files can be uploaded."),
  ).toBeVisible();

  // A real one is kept.
  await page
    .getByLabel("What is it?")
    .selectOption({ label: "Class 12 marksheet" });
  await page.getByLabel("File").setInputFiles({
    name: "12th marksheet.pdf",
    mimeType: "application/pdf",
    buffer: PDF,
  });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("Uploaded.")).toBeVisible();
  const list = page.getByRole("list", { name: "Documents" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Class 12 marksheet");
  await expect(list).toContainText("12th marksheet.pdf");

  const href = await list
    .getByRole("link", { name: "Open" })
    .getAttribute("href");
  expect(href).toMatch(/^\/api\/documents\/[0-9a-f-]{36}$/);
  const own = await page.request.get(href!);
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toBe("application/pdf");
  // PDFs download rather than run on our site, and are never cached.
  expect(own.headers()["content-disposition"]).toMatch(/^attachment;/);
  expect(own.headers()["cache-control"]).toContain("no-store");
  expect(await own.body()).toEqual(PDF);

  // Nobody signed out, and no other student, can open it.
  const signedOut = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL,
  });
  expect((await signedOut.get(href!)).status()).toBe(404);
  await signedOut.dispose();
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signInStudent(otherPage, uniqueMobile());
  expect((await otherPage.request.get(href!)).status()).toBe(404);
  await other.close();

  // The admin finds it on the lead, opens it and marks it checked.
  const admin = await browser.newContext();
  const adminPage = await admin.newPage();
  await adminPage.goto("/admin/login");
  await adminPage.getByLabel("Email").fill(ADMIN.email);
  await adminPage.getByLabel("Password", { exact: true }).fill(ADMIN.password);
  await adminPage.getByRole("button", { name: "Sign in" }).click();
  await expect(adminPage).not.toHaveURL(/\/login$/);
  await adminPage.goto(`/admin/leads/${code}`);
  const docs = adminPage.getByRole("list", { name: "Documents" });
  await expect(docs).toContainText("Class 12 marksheet");
  expect((await adminPage.request.get(href!)).status()).toBe(200);
  await docs.getByRole("button", { name: "Mark checked" }).click();
  await expect(docs.getByText("Checked", { exact: true })).toBeVisible();
  await admin.close();

  // The student sees it was checked, then deletes it.
  await page.reload();
  await expect(list).toContainText("Checked by your mentor");
  page.once("dialog", (dialog) => void dialog.accept());
  await list.getByRole("button", { name: /^Delete/ }).click();
  await expect(page.getByText("No documents yet.")).toBeVisible();
  expect((await page.request.get(href!)).status()).toBe(404);
});
