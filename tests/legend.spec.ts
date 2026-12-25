// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the legend (docs/GUI.md, screens 1 and 6; plan PR 11): the chips in the closed tray, a tap
// and a long press on a chip, "Other", the Legend view's legends, switches, Show all and Hide all, and names
// from the trip shown as plain text. Fake data only: made-up trips given to the file picker, blank map images.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** How long the test holds a finger on a chip for a long press: more than the app's 500 ms. */
const HOLD_MS = 800;

/**
 * A made-up trip of three sites and two legends. In "Kind": the museum in Museums and Food, the café in Food,
 * the beach in no group (so under "Other"). In "Day": every site in Day 1.
 */
const TRIP = {
  formatVersion: "3.0",
  iconSetVersion: "1.0",
  revision: 1,
  id: "legend-test",
  title: "Legend test",
  place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
  sites: [
    { id: "museum-a", name: "Museum A", lat: 41.39, lng: 2.17, icon: "museum" },
    { id: "cafe-b", name: "Café B", lat: 41.4, lng: 2.18, icon: "breakfast" },
    { id: "beach-c", name: "Beach C", lat: 41.41, lng: 2.19, icon: "beach" },
  ],
  legends: [
    {
      id: "kind",
      name: "Kind",
      entries: [
        { id: "museums", name: "Museums", color: "#aa0000", sites: ["museum-a"] },
        { id: "food", name: "Food", color: "#00aa00", sites: ["museum-a", "cafe-b"] },
      ],
    },
    {
      id: "day",
      name: "Day",
      entries: [{ id: "day-1", name: "Day 1", color: "#0000aa", sites: ["museum-a", "cafe-b", "beach-c"] }],
    },
  ],
};

const pageErrors: string[] = [];
test.beforeEach(({ page }) => {
  pageErrors.length = 0;
  page.on("pageerror", (error) => pageErrors.push(error.message));
});
test.afterEach(() => {
  expect(pageErrors, "errors thrown by the page during the test").toEqual([]);
});

/** Opens the app with blank map images and no trip: "Add trip" opens by itself. */
async function openApp(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible();
}

/**
 * Opens a trip through "Add local trip". "Add trip" is open by itself with no trip; after a trip, it is
 * reached by Trips (UI-14) and "+ Add trip" (UI-32).
 */
async function addTrip(page: Page, trip: object): Promise<void> {
  const isAddTripOpen = await page.locator("#view-add-trip").isVisible();
  if (!isAddTripOpen) {
    await page.locator("#tray-trips").tap();
    await page.locator("#trips-add").tap();
  }
  const picker = page.waitForEvent("filechooser");
  await page.locator("#choice-local-trip").tap();
  const chooser = await picker;
  const buffer = Buffer.from(JSON.stringify(trip));
  await chooser.setFiles({ name: "trip.json", mimeType: "application/json", buffer });
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "small");
}

/** Holds a finger on a chip longer than a tap, then lifts it (UI-04). */
async function longPress(page: Page, name: string): Promise<void> {
  const chip = page.locator(".chip", { hasText: name });
  await chip.dispatchEvent("pointerdown");
  await page.waitForTimeout(HOLD_MS);
  await chip.dispatchEvent("pointerup");
}

/** The pins' backgrounds, as the page draws them. */
async function pinBackgrounds(page: Page): Promise<string[]> {
  return page.locator(".pin-disc").evaluateAll((discs) => {
    const found: string[] = [];
    for (const disc of discs) found.push(getComputedStyle(disc).backgroundImage);
    return found;
  });
}

/**
 * What: The closed tray shows a chip per group of the first legend, then "Other"; a tap hides a group's sites
 *       and greys its chip; a site stays while any of its groups is shown.
 * How: Open the trip; expect chips Museums 1, Food 2, Other 1, and three pins. Tap Food: the café goes, the
 *      museum stays. Tap Other: the beach goes. Tap Food again: the café is back.
 * Interface: UI-03 → legend.LegendFilter → pins.TripPins.draw → pin-slices.sitePin
 */
test("a tap on a chip hides or shows its group's sites", async ({ page }) => {
  await openApp(page);
  await addTrip(page, TRIP);
  const chips = page.locator(".chip");
  await expect(chips).toHaveCount(3);
  await expect(chips.nth(0)).toHaveText("Museums1");
  await expect(chips.nth(1)).toHaveText("Food2");
  await expect(chips.nth(2)).toHaveText("Other1");
  await expect(page.locator(".site-pin")).toHaveCount(3);

  const food = page.locator(".chip", { hasText: "Food" });
  await food.tap();
  await expect(food).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await page.locator(".chip", { hasText: "Other" }).tap();
  await expect(page.locator(".site-pin")).toHaveCount(1);
  await food.tap();
  await expect(food).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".site-pin")).toHaveCount(2);
});

/**
 * What: A long press on a chip shows only its group; a second long press shows every group again.
 * How: Long-press Museums; expect one pin and the other chips greyed. Long-press it again; expect three pins.
 * Interface: UI-04 → legend.LegendFilter (showOnly) → pins.TripPins.draw
 * Specifics: The finger is held with pointer events, as a phone sends them.
 */
test("a long press shows only that group, a second one shows all", async ({ page }) => {
  await openApp(page);
  await addTrip(page, TRIP);
  await longPress(page, "Museums");
  await expect(page.locator(".site-pin")).toHaveCount(1);
  await expect(page.locator(".chip", { hasText: "Food" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".chip", { hasText: "Other" })).toHaveAttribute("aria-pressed", "false");
  await longPress(page, "Museums");
  await expect(page.locator(".site-pin")).toHaveCount(3);
  await expect(page.locator(".chip", { hasText: "Museums" })).toHaveAttribute("aria-pressed", "true");
});

/**
 * What: The Legend view lists the trip's legends and the active one's groups with their number of sites;
 *       switching legend replaces the list and the chips and redraws the pins; a switch, Hide all, and Show
 *       all change what is shown.
 * How: Tap Legend; expect Kind pressed, three rows with "1 site" and "2 sites". Tap Day; expect one row,
 *      every pin blue. Turn Day 1 off; expect no pins. Show all; three pins. Hide all; none.
 * Interface: UI-15 → tray; UI-02, UI-18, UI-13 → legend.LegendFilter → pins.TripPins.draw
 */
test("the Legend view switches legend, and turns groups on and off", async ({ page }) => {
  await openApp(page);
  await addTrip(page, TRIP);
  await page.locator("#tray-legend").tap();
  await expect(page.locator("#view-legend")).toBeVisible();
  const kind = page.locator("#legend-names button", { hasText: "Kind" });
  await expect(kind).toHaveAttribute("aria-pressed", "true");
  const rows = page.locator("#legend-entries .legend-entry");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("1 site");
  await expect(rows.nth(1)).toContainText("2 sites");

  await page.locator("#legend-names button", { hasText: "Day" }).tap();
  await expect(kind).toHaveAttribute("aria-pressed", "false");
  await expect(rows).toHaveCount(1);
  await expect(page.locator(".chip")).toHaveCount(1);
  for (const background of await pinBackgrounds(page)) expect(background).toContain("rgb(0, 0, 170)");

  await rows.nth(0).locator("input").tap();
  await expect(page.locator(".site-pin")).toHaveCount(0);
  await page.locator("#legend-show-all").tap();
  await expect(page.locator(".site-pin")).toHaveCount(3);
  await page.locator("#legend-hide-all").tap();
  await expect(page.locator(".site-pin")).toHaveCount(0);
});

/**
 * What: With no trip there are no chips; a trip with no legend shows all its sites under "Other"; names
 *       from the trip are shown as plain text, however long or right-to-left, and text that HTML would
 *       change stays as written. Tags never reach here: the checker refuses them first (rule S1).
 * How: Open the app: expect no chip and the chips row hidden. Open a trip with no legend: one chip,
 *      "Other 3". Open one whose legend and entry names hold "&amp;" and "<3", Hebrew, and 100
 *      letters: expect the exact text.
 * Interface: legend.LegendFilter (load, legendGroups, textSpan) with outside names
 * Threat: HTML injection through a legend's or an entry's name (CWE-79).
 * Hazard: Code from a shared trip running in the app, with the user's trips and location.
 */
test("no trip, no legend, and strange names are handled", async ({ page }) => {
  await openApp(page);
  await expect(page.locator(".chip")).toHaveCount(0);
  await expect(page.locator("#legend-chips")).toBeHidden();

  await addTrip(page, { ...TRIP, legends: [] });
  await expect(page.locator(".chip")).toHaveCount(1);
  await expect(page.locator(".chip")).toHaveText("Other3");

  const htmlLike = "Fish &amp; chips <3";
  const longName = "L".repeat(100);
  const strange = [
    {
      id: "weird",
      name: htmlLike,
      entries: [
        { id: "hebrew", name: "יום ראשון", color: "#aa0000", sites: ["museum-a"] },
        { id: "long", name: longName, color: "#00aa00", sites: ["cafe-b"] },
        { id: "html", name: htmlLike, color: "#0000aa", sites: ["beach-c"] },
      ],
    },
  ];
  await addTrip(page, { ...TRIP, legends: strange });
  await expect(page.locator(".chip")).toHaveCount(3);
  await expect(page.locator(".chip-name").nth(0)).toHaveText("יום ראשון");
  await expect(page.locator(".chip-name").nth(1)).toHaveText(longName);
  await expect(page.locator(".chip-name").nth(2)).toHaveText(htmlLike);
  await expect(page.locator("#legend-names button")).toHaveText(htmlLike);
});

/**
 * What: The legend and the hidden groups stay after the app opens again, for the same trip only.
 * How: Hide Food and reload: Food is still greyed and the café still gone. Switch to Day and reload: Day is
 *      active. Open the same trip under another id: its first legend, every group shown.
 * Interface: legend.LegendFilter → legend-choice (saveLegendChoice, loadLegendChoice) → localStorage
 */
test("the legend choice stays after the app opens again, for the same trip", async ({ page }) => {
  await openApp(page);
  await addTrip(page, TRIP);
  await page.locator(".chip", { hasText: "Food" }).tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".chip", { hasText: "Food" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".site-pin")).toHaveCount(2);

  await page.locator("#tray-legend").tap();
  await page.locator("#legend-names button", { hasText: "Day" }).tap();
  await page.reload();
  await page.locator("#tray-legend").tap();
  await expect(page.locator("#legend-names button", { hasText: "Day" })).toHaveAttribute("aria-pressed", "true");

  await addTrip(page, { ...TRIP, id: "another-trip" });
  await expect(page.locator("#legend-names button", { hasText: "Kind" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".chip[aria-pressed='false']")).toHaveCount(0);
  await expect(page.locator(".site-pin")).toHaveCount(3);
});
