import { expect, test } from "@playwright/test";

// Checks what the browser actually computes from globals.css + fonts.ts.
test.describe("Design tokens", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("headings use Poppins in the ink colour; body uses Inter in gray-600", async ({
    page,
  }) => {
    // A section heading: the hero's h1 is white on purpose (dark gradient).
    const heading = page.getByRole("heading", { level: 2 }).first();
    await expect(heading).toHaveCSS("color", "rgb(15, 30, 70)"); // --color-ink
    expect(
      await heading.evaluate((el) => getComputedStyle(el).fontFamily),
    ).toMatch(/Poppins/);

    const body = page.locator("body");
    await expect(body).toHaveCSS("color", "rgb(75, 85, 99)"); // --color-gray-600
    expect(
      await body.evaluate((el) => getComputedStyle(el).fontFamily),
    ).toMatch(/Inter/);
  });

  for (const { lang, text, font } of [
    { lang: "hi", text: "नमस्ते", font: /Noto.?Sans.?Devanagari/ },
    { lang: "bn", text: "নমস্কার", font: /Noto.?Sans.?Bengali/ },
    { lang: "or", text: "ନମସ୍କାର", font: /Noto.?Sans.?Oriya/ },
  ]) {
    test(`text marked lang="${lang}" switches to its Noto Sans font and taller lines`, async ({
      page,
    }) => {
      const style = await page.evaluate(
        ({ lang, text }) => {
          const p = document.createElement("p");
          p.lang = lang;
          p.textContent = text;
          document.body.append(p);
          const computed = getComputedStyle(p);
          return {
            fontFamily: computed.fontFamily,
            lineHeightRatio:
              parseFloat(computed.lineHeight) / parseFloat(computed.fontSize),
          };
        },
        { lang, text },
      );

      expect(style.fontFamily).toMatch(font);
      expect(style.lineHeightRatio).toBeCloseTo(1.75, 2);
    });
  }
});
