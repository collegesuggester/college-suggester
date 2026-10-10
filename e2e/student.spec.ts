import { expect, type Page, test } from "@playwright/test";

import { latestOtpFor } from "./helpers/otp";

/**
 * Student sign-in by mobile number and SMS code, and the student dashboard
 * (DASH-01, DASH-02, DASH-03, LEAD-07).
 *
 * The browser tests run the "log" sender, so no SMS is sent: the server
 * writes each code to a file and latestOtpFor() reads it back.
 */
const ADMIN = { email: "admin@example.test", password: "test-admin-password" };

/** A 10-digit mobile starting 9009… that no other test uses. */
function uniqueMobile() {
  return `9009${String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0")}`;
}

/**
 * The dashboard itself. Not an "ends in /student" pattern: that also matches
 * the sign-in page, /login/student, so it would pass before signing in has
 * finished, and the next goto would cancel the sign-in mid-flight.
 */
const onDashboard = (url: URL) => url.pathname === "/student";

async function createLead(page: Page, phone: string, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Find my colleges" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("checkbox", { name: /College Suggester/ }).check();
  await page.getByRole("button", { name: "Get free counselling" }).click();
  await expect(page).toHaveURL(/\/thank-you\?ref=(LD-\d+)/);
  return new URL(page.url()).searchParams.get("ref") ?? "";
}

async function askForCode(page: Page, phone: string) {
  await page.goto("/login/student");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText(/We sent a code to/)).toBeVisible();
}

async function signInAsStudent(page: Page, phone: string) {
  await askForCode(page, phone);
  await page.getByLabel("6-digit code").fill(await latestOtpFor(phone));
  await page.getByRole("button", { name: "Verify and sign in" }).click();
  await expect(page).toHaveURL(onDashboard);
}

test.describe("Student sign-in", () => {
  test("the login chooser leads to it", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Student sign-in" }).click();
    await expect(page).toHaveURL(/\/login\/student$/);
    await expect(
      page.getByRole("heading", { name: "Student login" }),
    ).toBeVisible();
  });

  test("the student area is closed to visitors who haven't signed in", async ({
    page,
  }) => {
    await page.goto("/student");
    await expect(page).toHaveURL(/\/login\/student$/);
  });

  test("only Indian mobile numbers get a code", async ({ page }) => {
    await page.goto("/login/student");
    await page.getByLabel("Mobile number").fill("12345");
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(
      page.getByText("Enter a valid 10-digit Indian mobile number."),
    ).toBeVisible();
  });

  test("an enquiry's number signs in and sees its enquiry (LEAD-07)", async ({
    page,
  }) => {
    const phone = uniqueMobile();
    const code = await createLead(page, phone, "Asha Student");

    await signInAsStudent(page, phone);
    await expect(
      page.getByRole("heading", { name: "Welcome, Asha Student" }),
    ).toBeVisible();
    await expect(
      page.getByText("Verified number", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(`Reference ${code}`)).toBeVisible();
    await expect(
      page.getByText("Received — a counsellor will call you soon"),
    ).toBeVisible();
    await expect(
      page.getByText("A mentor will be assigned to you soon."),
    ).toBeVisible();

    // Signed in already: the login page sends them straight back.
    await page.goto("/login/student");
    await expect(page).toHaveURL(onDashboard);

    // The admin sees that the number is now proven.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login\/student$/);
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await page.goto(`/admin/leads/${code}`);
    await expect(
      page.getByText("Verified number", { exact: true }),
    ).toBeVisible();
  });

  test("a wrong code says how many tries are left", async ({ page }) => {
    const phone = uniqueMobile();
    await askForCode(page, phone);
    const right = await latestOtpFor(phone);
    const wrong = right === "000000" ? "111111" : "000000";

    await page.getByLabel("6-digit code").fill(wrong);
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(
      page.getByText("That code isn't right. 4 tries left."),
    ).toBeVisible();

    // The right code still works afterwards.
    await page.getByLabel("6-digit code").fill(right);
    await page.getByRole("button", { name: "Verify and sign in" }).click();
    await expect(page).toHaveURL(onDashboard);
  });

  test("asking again at once is told to wait", async ({ page }) => {
    const phone = uniqueMobile();
    await askForCode(page, phone);
    await page.getByRole("button", { name: "Send a new code" }).click();
    await expect(
      page.getByText(/Please wait \d+ seconds before asking/),
    ).toBeVisible();
  });
});

test.describe("Student dashboard", () => {
  test("a number with no enquiry is invited to send one", async ({ page }) => {
    await signInAsStudent(page, uniqueMobile());
    await expect(
      page.getByRole("heading", { name: "Welcome, Student" }),
    ).toBeVisible();
    await expect(
      page.getByText("You haven't sent an enquiry yet."),
    ).toBeVisible();
  });

  test("the header offers My dashboard, not Login, once signed in", async ({
    page,
  }) => {
    await signInAsStudent(page, uniqueMobile());
    await page.goto("/universities");

    // Phones keep it in the ☰ drawer; desktops show it in the header.
    const hamburger = page.getByTestId("open-menu");
    if (await hamburger.isVisible()) await hamburger.click();
    await expect(
      page.getByRole("link", { name: "Login", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "My dashboard" }).click();
    await expect(page).toHaveURL(onDashboard);
  });

  test("fits the screen: only the menu may scroll sideways", async ({
    page,
  }) => {
    await signInAsStudent(page, uniqueMobile());
    for (const path of ["/student", "/student/profile", "/student/support"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    // Every menu entry, Sign out included, can be reached and tapped.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login\/student$/);
  });

  test("My profile saves the student's name", async ({ page }) => {
    await signInAsStudent(page, uniqueMobile());
    await page
      .getByRole("navigation", { name: "Student area" })
      .getByRole("link", { name: "My profile" })
      .click();
    await expect(page).toHaveURL(/\/student\/profile$/);

    await page.getByLabel("Your name").fill("Ravi Kumar");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto("/student");
    await expect(
      page.getByRole("heading", { name: "Welcome, Ravi Kumar" }),
    ).toBeVisible();
  });
});

test.describe("Academic details", () => {
  test("the student adds their marks and the admin sees them", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const phone = uniqueMobile();
    const code = await createLead(page, phone, "Marks Student");
    await signInAsStudent(page, phone);
    await page.goto("/student/profile");

    const academics = page.getByRole("region", { name: "Academic details" });
    // A rank without its exam is refused, and what was typed stays.
    await academics.getByLabel("Class 10 percentage").fill("82.5");
    await academics.getByLabel("Your rank in that exam").fill("45,210");
    await academics
      .getByRole("button", { name: "Save academic details" })
      .click();
    await expect(
      academics.getByText("Name the exam (up to 60 letters) to add a rank."),
    ).toBeVisible();
    await expect(academics.getByLabel("Class 10 percentage")).toHaveValue(
      "82.5",
    );

    await academics
      .getByLabel("Where you are now")
      .selectOption({ label: "Class 12 passed" });
    await academics.getByLabel("Class 12 percentage").fill("78");
    await academics
      .getByLabel("Class 12 stream")
      .selectOption({ label: "Science (PCM)" });
    await academics.getByLabel("Board").selectOption({ label: "CBSE" });
    await academics.getByLabel("Year of passing class 12").fill("2026");
    await academics.getByLabel("Entrance exam").fill("JEE Main");
    await academics
      .getByRole("button", { name: "Save academic details" })
      .click();
    await expect(academics.getByRole("status")).toHaveText("Saved.");

    // Still there after a reload.
    await page.reload();
    await expect(
      page
        .getByRole("region", { name: "Academic details" })
        .getByLabel("Your rank in that exam"),
    ).toHaveValue("45210");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login\/student$/);
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await page.goto(`/admin/leads/${code}`);
    await expect(page.getByText("82.5%")).toBeVisible();
    await expect(page.getByText("Science (PCM)")).toBeVisible();
    await expect(page.getByText("JEE Main · rank 45,210")).toBeVisible();
    await expect(
      page.getByText(/The student updated their academic details/),
    ).toBeVisible();
  });

  test("a student with no enquiry is asked to send one first", async ({
    page,
  }) => {
    await signInAsStudent(page, uniqueMobile());
    await page.goto("/student/profile");
    await expect(
      page
        .getByRole("region", { name: "Academic details" })
        .getByText(/Ask for free counselling first/),
    ).toBeVisible();
  });
});
