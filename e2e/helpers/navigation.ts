import type { Page } from "@playwright/test";

/**
 * Opens whichever language switcher this viewport shows: the ☰ drawer on
 * phones, the header's disclosure on desktop. Tests run on both, so they call
 * this instead of assuming one layout.
 */
export async function openLanguageSwitcher(page: Page): Promise<void> {
  const hamburger = page.getByTestId("open-menu");

  if (await hamburger.isVisible()) {
    await hamburger.click();
    return;
  }
  await page.getByTestId("language-switcher").locator("summary").click();
}
