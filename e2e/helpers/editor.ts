import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Turns the line the caret is on into a heading with the writing editor's
 * toolbar, then waits until typing would land in it.
 *
 * Clicking the toolbar takes the focus away from the editor, and the editor
 * (TipTap's focus command) hands it back on the next animation frame, except
 * on iOS and Android, where it does so at once. Typing straight after the
 * click, or forcing the focus with locator.focus(), could put the caret in
 * the empty paragraph TipTap keeps after a heading on a slow machine, so the
 * words became a plain paragraph: desktop-only failures on CI. Waiting for
 * the button to show pressed and the editor to have the focus back is what
 * a person does anyway.
 */
export async function startHeading(page: Page, editor: Locator) {
  const heading = page.getByRole("button", { name: "Heading", exact: true });
  await heading.click();
  await expect(heading).toHaveAttribute("aria-pressed", "true");
  await expect(editor).toBeFocused();
}
