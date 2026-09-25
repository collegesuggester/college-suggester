import { expect, test } from "@playwright/test";

/**
 * Runs against the sample catalogue loaded by `npm run db:fixtures`
 * (four invented colleges, slugs starting "test-").
 */
const SAMPLE = {
  slug: "test-institute-of-technology-bhubaneswar",
  name: "Test Institute of Technology",
};

test.describe("University search", () => {
  test("lists colleges with a result count", async ({ page }) => {
    const response = await page.goto("/universities");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Universities & colleges" }),
    ).toBeVisible();
    await expect(page.getByText(/\d+ colleges/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: SAMPLE.name }).first(),
    ).toBeVisible();
  });

  test("each college is a card with the client's lines and two buttons", async ({
    page,
  }) => {
    await page.goto("/universities?state=odisha");
    const card = page.getByRole("article").filter({ hasText: SAMPLE.name });

    // Where, what, how much, how to get in.
    await expect(card.getByText("Popular courses")).toBeVisible();
    await expect(card.getByText("Approx. fee")).toBeVisible();
    await expect(card.getByText(/Admission:/)).toBeVisible();

    // Two actions, in the client's words; the name links to the page.
    await expect(
      card.getByRole("link", { name: "Check Eligibility" }),
    ).toHaveAttribute("href", /#courses$/);
    await expect(
      card.getByRole("link", { name: "Get Counselling" }),
    ).toHaveAttribute("href", /#enquire$/);
    await expect(card.getByRole("link", { name: "View Details" })).toHaveCount(
      0,
    );
  });

  test("filters by state through the address bar (SRCH-06)", async ({
    page,
  }) => {
    await page.goto("/universities?state=odisha");

    await expect(page.getByRole("link", { name: SAMPLE.name })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Test Global University" }),
    ).toHaveCount(0);
  });

  test("searching from the box puts the query in the URL", async ({ page }) => {
    await page.goto("/universities");
    await page.getByLabel("Search", { exact: true }).fill("Global");
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/[?&]q=Global/);
    await expect(
      page.getByRole("link", { name: "Test Global University" }),
    ).toBeVisible();
  });

  test("an unknown filter value is ignored rather than breaking the page", async ({
    page,
  }) => {
    const response = await page.goto(
      "/universities?type=not-a-type&fee=free&page=-3",
    );

    expect(response?.status()).toBe(200);
    await expect(page.getByText(/\d+ colleges/)).toBeVisible();
  });

  test("says so plainly when nothing matches", async ({ page }) => {
    await page.goto("/universities?q=zzzznothingmatchesthis");

    await expect(
      page.getByText("No colleges match these filters"),
    ).toBeVisible();
  });

  test("a filtered list is not indexed, and points back at the plain list", async ({
    page,
  }) => {
    await page.goto("/universities?state=odisha");

    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    const canonical = await page
      .locator('head link[rel="canonical"]')
      .getAttribute("href");
    expect(new URL(canonical ?? "").pathname).toBe("/universities");
  });

  test("the plain list is indexed and offers every language", async ({
    page,
  }) => {
    await page.goto("/universities");

    await expect(page.locator('head meta[name="robots"]')).toHaveCount(0);
    for (const hreflang of ["en", "hi", "bn", "or", "x-default"]) {
      await expect(
        page.locator(`head link[rel="alternate"][hreflang="${hreflang}"]`),
      ).toHaveCount(1);
    }
  });
});

test.describe("State and city listings", () => {
  test("a state has its own address and heading", async ({ page }) => {
    const response = await page.goto("/universities/state/odisha");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Universities in Odisha" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: SAMPLE.name })).toBeVisible();
  });

  test("a city has its own address and heading", async ({ page }) => {
    const response = await page.goto("/universities/city/pune");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Universities in Pune" }),
    ).toBeVisible();
  });

  test("an unknown place is a real 404", async ({ page }) => {
    const response = await page.goto("/universities/state/atlantis");
    expect(response?.status()).toBe(404);
  });
});

test.describe("University page", () => {
  test("shows the college with only the sections it has data for", async ({
    page,
  }) => {
    const response = await page.goto(`/universities/${SAMPLE.slug}`);

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: SAMPLE.name }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Courses & fees" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Placements" }),
    ).toBeVisible();
    await expect(page.getByText("₹4.8 L")).toBeVisible();
  });

  test("leaves out sections a sparse college has nothing for", async ({
    page,
  }) => {
    await page.goto("/universities/test-medical-college-mysuru");

    await expect(
      page.getByRole("heading", { level: 2, name: "Courses & fees" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Placements" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 2, name: "Scholarships" }),
    ).toHaveCount(0);
  });

  test("an unknown university is a real 404", async ({ page }) => {
    const response = await page.goto("/universities/no-such-college");
    expect(response?.status()).toBe(404);
  });

  test("a hidden university is a 404, not a preview", async ({ page }) => {
    // Seeded starter colleges stay hidden until the client verifies them (ADM-10).
    const response = await page.goto("/universities/kiit-bhubaneswar");
    expect(response?.status()).toBe(404);
  });

  test("links back to the full list", async ({ page }) => {
    await page.goto(`/universities/${SAMPLE.slug}`);
    await page.getByRole("link", { name: /All universities/ }).click();

    await expect(page).toHaveURL(/\/universities$/);
  });
});

test.describe("Catalogue in other languages", () => {
  test("Hindi gets Hindi labels around English college names", async ({
    page,
  }) => {
    const response = await page.goto("/hi/universities");

    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(
      page.getByRole("heading", { level: 1, name: "यूनिवर्सिटी और कॉलेज" }),
    ).toBeVisible();
    // College names are the official English ones in every language (I18N-08).
    await expect(
      page.getByRole("link", { name: SAMPLE.name }).first(),
    ).toBeVisible();
  });
});
