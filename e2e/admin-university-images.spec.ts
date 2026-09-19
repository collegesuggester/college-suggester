import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

/**
 * A university's logo and photos, from upload to the page students see
 * (ADM-02 "Images"). Test pictures are made in memory; uploads go to the e2e
 * server's own folder, emptied before every run.
 */
const EDITOR = {
  email: "editor@example.test",
  password: "test-editor-password",
};

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${test.info().workerIndex}`;
}

function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

/** A plain picture of the given size, as an upload. */
async function picture(
  name: string,
  width: number,
  height: number,
  format: "png" | "jpeg" = "png",
) {
  const image = sharp({
    create: { width, height, channels: 3, background: "#2a5bd7" },
  });
  const buffer =
    format === "png"
      ? await image.png().toBuffer()
      : await image.jpeg().toBuffer();
  return {
    name,
    mimeType: format === "png" ? "image/png" : "image/jpeg",
    buffer,
  };
}

async function signInAsEditor(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(EDITOR.email);
  await page.getByLabel("Password").fill(EDITOR.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** A checked, live university; returns its admin path. */
async function liveUniversity(page: Page, slug: string, name: string) {
  await page.goto("/admin/universities/new");
  await page.getByLabel("Official name").fill(name);
  await page.getByLabel("Type of institution").selectOption("private");
  await page.getByLabel("State", { exact: true }).selectOption("odisha");
  await page.getByLabel("City", { exact: true }).fill("Bhubaneswar");
  await page.getByLabel("Official website").fill("www.example.ac.in");
  await page.getByLabel("Web address").fill(slug);
  await page.getByLabel("Sources").fill("https://www.example.ac.in/about");
  await page.getByLabel("Last verified").fill(todayInIndia());
  await page.getByRole("button", { name: "Add university" }).click();
  await expect(page).toHaveURL(/\?created=1$/);
  await page.getByRole("button", { name: "Make live" }).click();
  await expect(
    page.getByText("It's live: students can see it now."),
  ).toBeVisible();
  return new URL(page.url()).pathname;
}

test.describe("University images", () => {
  test("a logo and a photo reach the students' page, and are served", async ({
    page,
  }) => {
    const slug = uniqueSlug("e2e-images");
    const name = `Picture College ${slug}`;
    const caption = `Main library ${slug}`;
    await signInAsEditor(page);
    const universityPath = await liveUniversity(page, slug, name);

    await page.getByRole("link", { name: /^Images/ }).click();
    await expect(page.getByText("No logo yet")).toBeVisible();

    // The logo.
    await page
      .getByLabel("Logo file")
      .setInputFiles(await picture("logo.png", 400, 400));
    await page.getByRole("button", { name: "Upload logo" }).click();
    await expect(page.getByText("Logo saved.")).toBeVisible();
    await expect(page.getByRole("img", { name: `${name} logo` })).toBeVisible();

    // A photo, which needs a description.
    await page
      .getByLabel("Photo file")
      .setInputFiles(await picture("library.jpg", 1600, 900, "jpeg"));
    await page.getByRole("button", { name: "Upload photo" }).click();
    await expect(
      page.getByText(/Describe the photo in a few words/),
    ).toBeVisible();

    await page.getByLabel("Description", { exact: true }).fill(caption);
    await page
      .getByLabel("Photo file")
      .setInputFiles(await picture("library.jpg", 1600, 900, "jpeg"));
    await page.getByRole("button", { name: "Upload photo" }).click();
    await expect(page.getByText("Photo added.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /^Images \(1\)/ }),
    ).toBeVisible();

    // Students see both.
    await page.goto(`/universities/${slug}`);
    const logo = page.getByRole("img", { name: `${name} logo` });
    await expect(logo).toBeVisible();
    await expect(page.locator("#campus figcaption")).toHaveText(caption);

    // And the files really are there, as WebP, cached for a year.
    const src = await logo.getAttribute("src");
    expect(src).toMatch(/^\/media\/\d{4}\/\d{2}\/[0-9a-f-]{36}-card\.webp$/);
    const file = await page.request.get(src!);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"]).toBe("image/webp");
    expect(file.headers()["cache-control"]).toContain("immutable");

    // The search results card shows the photo and the logo too.
    await page.goto(`/universities?q=${encodeURIComponent(slug)}`);
    const card = page.getByRole("article").filter({ hasText: name });
    await expect(card.getByRole("img", { name: `${name} logo` })).toBeVisible();
    await expect(card.getByRole("img", { name: caption })).toBeVisible();

    // Deleting the photo removes it from the page and from the disk.
    const photoSrc = await page
      .getByRole("img", { name: caption })
      .first()
      .getAttribute("src");
    await page.goto(`${universityPath}/images`);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText(/Photos \(0 of 20\)/)).toBeVisible();

    await page.goto(`/universities/${slug}`);
    await expect(page.locator("#campus")).toHaveCount(0);
    expect((await page.request.get(photoSrc!)).status()).toBe(404);
  });

  test("only real JPEG, PNG or WebP images are accepted", async ({ page }) => {
    const slug = uniqueSlug("e2e-bad-images");
    await signInAsEditor(page);
    const universityPath = await liveUniversity(
      page,
      slug,
      `Careful College ${slug}`,
    );
    await page.goto(`${universityPath}/images`);

    // A text file wearing a .jpg name.
    await page.getByLabel("Logo file").setInputFiles({
      name: "logo.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("this is not a picture"),
    });
    await page.getByRole("button", { name: "Upload logo" }).click();
    await expect(
      page.getByText("Upload a JPEG, PNG or WebP image."),
    ).toBeVisible();

    // SVG can carry script, so it is never taken.
    await page.getByLabel("Logo file").setInputFiles({
      name: "logo.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><script>alert(1)</script><rect width="400" height="400"/></svg>',
      ),
    });
    await page.getByRole("button", { name: "Upload logo" }).click();
    await expect(
      page.getByText("Upload a JPEG, PNG or WebP image."),
    ).toBeVisible();

    // Too small to look sharp.
    await page
      .getByLabel("Photo file")
      .setInputFiles(await picture("tiny.png", 300, 200));
    await page.getByLabel("Description", { exact: true }).fill("Tiny photo");
    await page.getByRole("button", { name: "Upload photo" }).click();
    await expect(page.getByText(/at least 600 pixels wide/)).toBeVisible();

    await expect(page.getByText("No logo yet")).toBeVisible();
  });

  test("the file address can't be used to read anything else", async ({
    request,
  }) => {
    for (const path of [
      "/media/..%2F..%2F.env",
      "/media/2026/09/..%2F..%2F..%2Fpackage.json",
      "/media/2026/09/not-a-real-file.webp",
    ]) {
      expect((await request.get(path)).status()).toBe(404);
    }
  });
});
