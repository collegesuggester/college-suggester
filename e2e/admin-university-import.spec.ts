import { expect, type Page, test } from "@playwright/test";
import writeXlsxFile from "write-excel-file/node";

import {
  COLUMNS,
  SHEETS,
  type SheetKey,
} from "../src/lib/catalogue/import/template";

/**
 * Importing the University Data Template, from upload to the page students
 * see (ADM-02). Test files are built in memory with the importer's own
 * headings, so they always match what it expects.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};
const U = COLUMNS.universities;
const C = COLUMNS.courses;

async function signInAsEditor(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** A filled-in template: sheet → rows of heading → value. */
async function templateFile(
  rows: Partial<Record<SheetKey, Record<string, string | number | Date>[]>>,
  fileName = "universities-batch.xlsx",
) {
  const sheets = (Object.keys(SHEETS) as SheetKey[]).map((key) => {
    const headings = Object.values(COLUMNS[key]);
    return {
      sheet: SHEETS[key],
      data: [
        headings.map((heading) => ({ value: heading })),
        ...(rows[key] ?? []).map((row) =>
          headings.map((heading) =>
            row[heading] === undefined ? null : { value: row[heading] },
          ),
        ),
      ],
    };
  });
  const buffer = await writeXlsxFile(sheets).toBuffer();
  return {
    name: fileName,
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer,
  };
}

function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function stamp() {
  return `${Date.now()}${test.info().workerIndex}`;
}

async function upload(
  page: Page,
  file: Awaited<ReturnType<typeof templateFile>>,
) {
  await page.goto("/admin/universities/import");
  await page.getByLabel("Filled-in template").setInputFiles(file);
  await page.getByRole("button", { name: "Check the file" }).click();
}

test.describe("Importing universities", () => {
  test("a clean file is previewed, then imported, and students see it", async ({
    page,
  }) => {
    const id = stamp();
    const name = `Imported College ${id}`;
    const shortName = `IMP${id}`;
    const slug = `imp${id}-bhubaneswar`;
    const checked = todayInIndia();

    await signInAsEditor(page);
    await page.goto("/admin/universities");
    await page.getByRole("link", { name: "Import from Excel" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Import universities" }),
    ).toBeVisible();

    await upload(
      page,
      await templateFile(
        {
          universities: [
            {
              [U.name]: "Sample Institute (EXAMPLE ROW)",
              [U.show]: "Yes - Live",
            },
            {
              [U.name]: name,
              [U.show]: "Yes - Live",
              [U.shortName]: shortName,
              [U.type]: "Private University",
              [U.state]: "Odisha",
              [U.city]: "Bhubaneswar",
              [U.websiteUrl]: "https://www.example.ac.in",
              [U.hostel]: "Boys & Girls",
              [U.admissionStatus]: "Open",
              [U.overviewShort]: "A test university imported from Excel.",
              [U.withoutDonationClaim]: "No",
              [U.dataSourceUrls]: "https://www.example.ac.in/about",
              [U.lastVerifiedOn]: checked,
              [U.verifiedBy]: "Test editor",
              [U.approvals]: "UGC; AICTE",
            },
          ],
          courses: [
            {
              [C.university]: name,
              [C.course]: "B.Tech - Computer Science (CSE)",
              [C.durationYears]: 4,
              [C.totalFee]: 1_200_000,
              [C.eligibilityText]: "10+2 with PCM",
              [C.minPercentGeneral]: 60,
              [C.exams]: "JEE Main",
              [C.dataSourceUrl]: "https://www.example.ac.in/fees",
              [C.lastVerifiedOn]: checked,
            },
          ],
          dates: [
            {
              [COLUMNS.dates.university]: name,
              [COLUMNS.dates.event]: "Application Last Date",
              [COLUMNS.dates.date]: "31-05-2027",
              [COLUMNS.dates.isTentative]: "No",
            },
          ],
          faqs: [
            {
              [COLUMNS.faqs.university]: name,
              [COLUMNS.faqs.question]: `Is there a hostel? ${id}`,
              [COLUMNS.faqs.answer]: "Yes, for boys and girls.",
            },
          ],
        },
        `batch-${id}.xlsx`,
      ),
    );

    // The preview: counts, and no problems.
    await expect(page).toHaveURL(
      /\/admin\/universities\/import\/[0-9a-f-]{36}$/,
    );
    await expect(page.getByText("What it would do")).toBeVisible();
    await expect(page.getByText("problems to fix")).toHaveCount(0);
    const count = (label: string) =>
      page
        .locator("dt", { hasText: label })
        .locator("xpath=following-sibling::dd[1]");
    await expect(count("New universities")).toHaveText("1");
    await expect(count("Courses")).toHaveText("1");
    await expect(count("FAQs")).toHaveText("1");

    // Nothing is on the site until it is confirmed.
    expect((await page.request.get(`/universities/${slug}`)).status()).toBe(
      404,
    );

    await page.getByRole("button", { name: "Import now" }).click();
    await expect(
      page.getByText("Imported. Everything in the file"),
    ).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(
      page.getByText("B.Tech - Computer Science (CSE)").first(),
    ).toBeVisible();
    await expect(page.getByText(`Is there a hostel? ${id}`)).toBeVisible();
    await expect(
      page.locator("#dates").getByText("Last date to apply"),
    ).toBeVisible();

    // The history remembers it.
    await page.goto("/admin/universities/import");
    await expect(
      page.getByRole("link", { name: new RegExp(`batch-${id}\.xlsx`) }),
    ).toContainText("Imported");
  });

  test("a file with problems lists each one and imports nothing", async ({
    page,
  }) => {
    const id = stamp();
    const name = `Broken College ${id}`;
    await signInAsEditor(page);

    await upload(
      page,
      await templateFile({
        universities: [
          {
            [U.name]: name,
            [U.show]: "No - Hidden",
            [U.shortName]: `BRK${id}`,
            [U.type]: "Private University",
            [U.state]: "Odisha",
            [U.city]: "Bhubaneswar",
            [U.websiteUrl]: "https://www.example.ac.in",
            [U.pincode]: "12",
          },
        ],
        courses: [
          {
            [C.university]: name,
            [C.course]: "B.Sc Astrology",
            [C.durationYears]: 3,
            [C.totalFee]: 100_000,
          },
        ],
      }),
    );

    await expect(
      page.getByText(/problems to fix before anything can be imported/),
    ).toBeVisible();
    const pinRow = page
      .getByRole("row")
      .filter({ hasText: "PIN code must be 6 digits." });
    await expect(pinRow).toContainText("Universities");
    await expect(pinRow).toContainText("Pincode");
    await expect(pinRow.getByRole("cell").nth(1)).toHaveText("2");
    await expect(
      page.getByRole("row").filter({ hasText: "isn't in the course list" }),
    ).toContainText("Courses Offered");

    await expect(page.getByRole("button", { name: "Import now" })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "Discard this check" }).click();
    await expect(page).toHaveURL(/\/admin\/universities\/import$/);

    await page.goto(`/admin/universities?q=${encodeURIComponent(name)}`);
    await expect(page.getByText("No universities here")).toBeVisible();
  });

  test("a file that isn't Excel is refused", async ({ page }) => {
    await signInAsEditor(page);
    await upload(page, {
      name: "notes.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("just some text, not a workbook"),
    });
    await expect(
      page.getByText(/couldn't be read as an Excel workbook/),
    ).toBeVisible();
  });

  test("the template downloads for staff, and for nobody else", async ({
    page,
    request,
  }) => {
    expect(
      (await request.get("/admin/universities/import/template")).status(),
    ).toBe(404);

    await signInAsEditor(page);
    const response = await page.request.get(
      "/admin/universities/import/template",
    );
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("spreadsheetml");
    expect(response.headers()["content-disposition"]).toContain(
      "College_Suggester_University_Data_Template.xlsx",
    );
  });
});
