// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the tray (docs/GUI.md, sections 2 and 5; plan PR 33): the button row, the grey buttons,
// the steps inside a view with ‹ and the phone's Back button, the handle's three heights, and the title.
// Fake data only: blank map images, no trip.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

const pageErrors: string[] = [];
test.beforeEach(({ page }) => {
  pageErrors.length = 0;
  page.on("pageerror", (error) => pageErrors.push(error.message));
});
test.afterEach(() => {
  expect(pageErrors, "errors thrown by the page during the test").toEqual([]);
});

/** Opens the app with blank map images and no trip; Trips opens by itself on "Add trip". */
async function openApp(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible();
}

/**
 * What: A grey button says "Coming soon" and opens nothing; the tray stays as it was.
 * How: Close the tray with Trips; tap Legend, Search, Add, and More; expect the message each time, the
 *      tray small, and no button pressed.
 * Interface: UI-15, UI-09, UI-16, UI-10 → tray.Tray.onMainButton → the message line
 */
test("a grey button says Coming soon and opens nothing", async ({ page }) => {
  await openApp(page);
  await page.locator("#tray-trips").tap();
  for (const id of ["#tray-legend", "#tray-search", "#tray-add", "#tray-more"]) {
    await page.locator(id).tap();
    await expect(page.locator("#message")).toHaveText("Coming soon");
    await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "small");
    await expect(page.locator(id)).toHaveAttribute("aria-pressed", "false");
  }
});

/**
 * What: Steps inside a view go back one at a time, with ‹ and with the phone's Back button.
 * How: From "Add trip" (opened by itself), tap ‹; expect My trips. Tap "+ Add trip", then the phone's
 *      Back; expect My trips; Back again; expect the tray closed and Trips no longer pressed.
 * Interface: UI-17 and UI-11 → tray.Tray (back, onPhoneBack) → the browser's history
 */
test("back goes one step at a time, with ‹ and the phone's Back", async ({ page }) => {
  await openApp(page);
  await page.locator("#view-add-trip .back").tap();
  await expect(page.locator("#view-trips")).toBeVisible();
  await expect(page.locator("#tray-trips")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#trips-add").tap();
  await expect(page.locator("#view-add-trip")).toBeVisible();
  await page.goBack();
  await expect(page.locator("#view-trips")).toBeVisible();
  await page.goBack();
  await expect(page.locator("#view-trips")).toBeHidden();
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "small");
  await expect(page.locator("#tray-trips")).toHaveAttribute("aria-pressed", "false");
});

/**
 * What: A tap on the handle moves the tray to its next height, and from full back to small; pulling up a
 *       closed tray opens Trips. The trip's title only shows the name: a tap on it does nothing.
 * How: Close the tray; tap the handle three times; expect half with My trips, full, then small. Tap the
 *      title; expect the tray still small.
 * Interface: UI-12 → tray.Tray (onHandleUp, setHeight); UI-01 (no action)
 */
test("the handle moves the tray between its three heights", async ({ page }) => {
  await openApp(page);
  await page.locator("#tray-trips").tap();
  const sheet = page.locator("#tray-sheet");
  const handle = page.locator("#tray-handle");
  await handle.tap();
  await expect(sheet).toHaveAttribute("data-height", "half");
  await expect(page.locator("#view-trips")).toBeVisible();
  await handle.tap();
  await expect(sheet).toHaveAttribute("data-height", "full");
  await handle.tap();
  await expect(sheet).toHaveAttribute("data-height", "small");
  await page.locator("#trip-name").tap();
  await expect(sheet).toHaveAttribute("data-height", "small");
});

/**
 * What: The tray follows the finger while it drags the handle, and on release goes to the nearest height.
 * How: Close the tray and wait until it stops sliding; hold the handle and move the finger to 40% of the
 *      screen from the top; before lifting it, expect the sheet's top near the finger; lift it; expect half.
 * Interface: UI-12 → tray.Tray (onHandleDown, onHandleMove, followFinger, onHandleUp)
 * Specifics: A mouse stands in for the finger; both send the same pointer events.
 */
test("the tray follows the finger while the handle is dragged", async ({ page }) => {
  await openApp(page);
  await page.locator("#tray-trips").tap();
  const sheet = page.locator("#tray-sheet");
  await expect(sheet).toHaveAttribute("data-height", "small");
  // The handle is measured only once the slide is over, or the finger would miss it.
  await expect.poll(() => sheet.evaluate((element) => element.getAnimations().length)).toBe(0);
  const handle = await page.locator("#tray-handle").boundingBox();
  const screen = page.viewportSize();
  // prettier-ignore
  if ((handle === null) || (screen === null)) throw new Error("the handle or the screen is missing");
  const fingerY = screen.height * 0.4;
  const x = handle.x + handle.width / 2;
  await page.mouse.move(x, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, fingerY, { steps: 10 });
  const distanceFromFinger = async (): Promise<number> => Math.abs(((await sheet.boundingBox())?.y ?? 0) - fingerY);
  await expect.poll(distanceFromFinger, { message: "the sheet's top, before the finger lifts" }).toBeLessThan(30);
  await page.mouse.up();
  await expect(sheet).toHaveAttribute("data-height", "half");
  await expect(page.locator("#view-trips")).toBeVisible();
});
