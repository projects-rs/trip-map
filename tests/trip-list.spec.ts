// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the trip list by place (docs/GUI.md screen 4, UI-65, plan PR 25): regions, then countries,
// then trips; "All trips"; ‹ between the steps; and a tapped trip opening with the list's steps closed.
// Fake data only: a made-up registry and trip answered by the test for trip-db's addresses, blank map images.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** A small, valid, made-up trip with two sites. */
const GOOD_TRIP = {
  formatVersion: "3.0",
  iconSetVersion: "1.0",
  revision: 1,
  id: "test-trip",
  title: "Test trip",
  place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
  sites: [
    { id: "museum-a", name: "Museum A", lat: 41.39, lng: 2.17, icon: "museum" },
    { id: "cafe-b", name: "Café B", lat: 41.4, lng: 2.18, icon: "breakfast" },
  ],
  legends: [],
};

/** A made-up registry: two regions, one with two trips in one country, and the test trips. */
const REGISTRY = {
  trips: [
    { title: "Testville 2 days", city: "Testville", region: "Europe", countryName: "Spain", file: "trips/a.json" },
    { title: "Test trip", city: "", region: "Test trips", file: "trips/test-trips/test-trip.json" },
    { title: "Testopolis", city: "Testopolis", region: "Asia", countryName: "Israel", file: "trips/b.json" },
    { title: "Testville 5 days", city: "Testville", region: "Europe", countryName: "Spain", file: "trips/c.json" },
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

/** Opens the app with blank map images and the made-up trip-db, then "Trip list" from "Add trip". */
async function openTripList(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.route("**/trip-db/registry.json", (route) => route.fulfill({ json: REGISTRY }));
  await page.route("**/trip-db/trips/test-trips/test-trip.json", (route) => route.fulfill({ json: GOOD_TRIP }));
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible(); // open by itself with no trip
  await page.locator("#choice-trip-list").tap();
  await expect(page.locator("#trip-list")).toBeVisible();
}

/**
 * What: "By place" shows the regions with their counts, places first and the test trips last; a region
 *       shows its countries, a country its trips, and ‹ goes back one step at a time.
 * How: Open the list; expect three regions in order; tap Europe, expect Spain with 2 trips; tap it, expect
 *      its two trips; tap ‹ twice and expect the regions again.
 * Interface: UI "Trip list" → trip-list.TripList → trip-places.groupTrips → tray.Tray (show, back)
 */
test("By place goes from regions to countries to trips, and back", async ({ page }) => {
  await openTripList(page);
  const regions = page.locator("#trip-list-items button");
  await expect(regions).toHaveText(["Asia · 1 trip", "Europe · 2 trips", "Test trips · 1 trip"]);
  await expect(page.locator("#trip-list-by-place")).toHaveAttribute("aria-pressed", "true");
  await regions.nth(1).tap();
  await expect(page.locator("#trip-list-countries-title")).toHaveText("Europe");
  await page.locator("#trip-list-countries-items button").tap();
  await expect(page.locator("#trip-list-trips-title")).toHaveText("Europe › Spain");
  const trips = page.locator("#trip-list-trips-items button");
  await expect(trips).toHaveText(["Testville 2 days (Testville)", "Testville 5 days (Testville)"]);
  await page.locator("#trip-list-trips .back").tap();
  await expect(page.locator("#trip-list-countries")).toBeVisible();
  await page.locator("#trip-list-countries .back").tap();
  await expect(regions).toHaveCount(3);
});

/**
 * What: "All trips" lists every trip at once, and "By place" brings the regions back.
 * How: Open the list; tap "All trips"; expect the four trips in the registry's order; tap "By place";
 *      expect the three regions.
 * Interface: UI-65 → trip-list.TripList (setMode)
 */
test("All trips lists every trip, and By place goes back to the regions", async ({ page }) => {
  await openTripList(page);
  await page.locator("#trip-list-all").tap();
  await expect(page.locator("#trip-list-all")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#trip-list-items button")).toHaveCount(4);
  await expect(page.locator("#trip-list-items button").first()).toHaveText("Testville 2 days (Testville)");
  await page.locator("#trip-list-by-place").tap();
  await expect(page.locator("#trip-list-items button")).toHaveCount(3);
});

/**
 * What: The test trips go straight to their trips, with no country level; a tapped trip opens, and every
 *       step of the list is closed.
 * How: Open the list; tap "Test trips"; expect its trip; tap it; expect two pins and no view of the list.
 * Interface: trip-list.TripList (openRegion, onPick) → download-trip.DownloadTrip.download → add-trip.AddTrip
 */
test("the test trips open straight to their trips, and a tapped one opens", async ({ page }) => {
  await openTripList(page);
  await page.locator("#trip-list-items button").last().tap();
  await expect(page.locator("#trip-list-trips-title")).toHaveText("Test trips");
  await page.locator("#trip-list-trips-items button").tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-list")).toBeHidden();
  await expect(page.locator("#trip-list-trips")).toBeHidden();
});

/**
 * What: A trip whose registry entry has a region but no country is listed under "Other places", never
 *       under an empty name.
 * How: A made-up registry with one such entry; open the list; tap its region; expect "Other places · 1 trip".
 * Interface: download-trip.readEntry → trip-list.TripList (openRegion)
 * Threat: a registry entry with a missing field (security review of plan PR 25).
 * Hazard: an empty, confusing row.
 */
test("a trip with no country is listed under Other places", async ({ page }) => {
  const registry = { trips: [{ title: "No country", city: "", region: "Europe", file: "trips/x.json" }] };
  await page.route("**/trip-db/registry.json", (route) => route.fulfill({ json: registry }));
  await page.goto("index.html");
  await page.locator("#choice-trip-list").tap();
  await page.locator("#trip-list-items button").tap();
  await expect(page.locator("#trip-list-countries-items button")).toHaveText("Other places · 1 trip");
});
