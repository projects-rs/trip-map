// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the navigation panel, the route on the map, and the walk line on the site card (DESIGN.md
// sections 6 and 7.1; docs/GUI.md, screens 8 and 10; plan PR 22). Fake data only: a made-up trip, a fake GPS
// position, blank map images, and a fake routing server answered inside the test.
import { test, expect, type Page, type BrowserContext } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** The phone's fake position, about 120 m from the site, so both are in sight when My location centers the map. */
const HERE = { latitude: 41.3893, longitude: 2.149 };

/** A made-up trip of one site. */
const TRIP = {
  formatVersion: "3.2",
  iconSetVersion: "1.0",
  revision: 1,
  id: "walk-test",
  title: "Walk test",
  place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
  start: { lat: 41.39, lng: 2.15, zoom: 14 },
  sites: [{ id: "museum-a", name: "Museum A", lat: 41.39, lng: 2.15, icon: "museum", address: "1 Test Street" }],
  legends: [{ id: "kind", name: "Kind", entries: [{ id: "all", name: "All", color: "#aa0000", sites: ["museum-a"] }] }],
};

/** The fake routing server's answer: 448 m and 6 minutes, from the phone to the site. */
const ROUTE_ANSWER = {
  code: "Ok",
  routes: [
    {
      distance: 448,
      duration: 360,
      geometry: {
        type: "LineString",
        coordinates: [
          [2.149, 41.3893],
          [2.1495, 41.3897],
          [2.15, 41.39],
        ],
      },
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

/**
 * Opens the app with blank map images, a fake position, and a fake routing server, and adds the test trip.
 * With fails, the server answers every request with an error.
 *
 * @returns  The addresses the app asked the routing server, in order.
 */
async function openTrip(page: Page, context: BrowserContext, fails = false): Promise<string[]> {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HERE);
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  const asked: string[] = [];
  await page.route("**/routed-foot/**", (route) => {
    asked.push(route.request().url());
    if (fails) return route.fulfill({ status: 500, body: "" });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(ROUTE_ANSWER) });
  });
  await page.goto("index.html");
  await page.locator("#start-screen").tap(); // a tap ends the start screen
  await expect(page.locator("#view-add-trip")).toBeVisible();
  const picker = page.waitForEvent("filechooser");
  await page.locator("#choice-local-trip").tap();
  const chooser = await picker;
  const buffer = Buffer.from(JSON.stringify(TRIP));
  await chooser.setFiles({ name: "trip.json", mimeType: "application/json", buffer });
  await expect(page.locator(".site-pin")).toHaveCount(1);
  return asked;
}

/**
 * What: With the blue dot off, the card has no walk line and nothing is sent; Navigate turns location on,
 *       shows the walk in the panel, and Start draws the route with its strip; End takes both away.
 * How: Tap the pin; expect no walk line and no request. Tap Navigate; expect the blue dot, "Navigate to Museum A",
 *      and "450 m · 6 min walk". Tap Start; expect the tray closed, a line on the map, and the strip. Tap End.
 * Interface: UI-29 → site-card.SiteCard → navigation.Navigation.open → location.MyLocation.turnOn,
 *            whenPosition → route.WalkAsker.ask → the routing server; UI-41 Start → the line and the strip
 * Specifics: Fake GPS position; a fake routing server.
 */
test("Navigate turns location on, shows the walk, and Start draws the route", async ({ page, context }) => {
  const asked = await openTrip(page, context);
  await page.locator(".site-pin").tap();
  await expect(page.locator("#view-card")).toBeVisible();
  await expect(page.locator("#card-walk")).toBeHidden();
  expect(asked).toEqual([]);
  await page.locator("#card-navigate").tap();
  await expect(page.locator("#my-location")).toHaveAttribute("data-mode", "shown");
  await expect(page.locator("#navigate-title")).toHaveText("Navigate to Museum A");
  await expect(page.locator("#navigate-walk")).toHaveText("450 m · 6 min walk");
  expect(asked).toHaveLength(1);
  await page.locator("#navigate-start").tap();
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "small");
  await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(3); // the blue dot, its circle, the route
  await expect(page.locator("#route-strip-text")).toHaveText("450 m · 6 min walk");
  await page.locator("#route-end").tap();
  await expect(page.locator("#route-strip")).toBeHidden();
  await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(2);
});

/**
 * What: While the blue dot is on, a card shows the walk line a moment after it opens, and the same walk is not
 *       asked again; a tap on the address opens the panel, and Cancel goes back to the card.
 * How: Turn My location on, tap the pin; expect "450 m · 6 min walk" under the address. Tap the address; expect
 *      the panel with the walk and one request only. Tap Cancel; expect the card again.
 * Interface: UI-05 pin → site-card.SiteCard.showWalk → route.WalkAsker.ask; UI-23 → navigation.Navigation.open
 * Specifics: Fake GPS position; a fake routing server.
 */
test("the card shows the walk while the blue dot is on", async ({ page, context }) => {
  const asked = await openTrip(page, context);
  await page.locator("#my-location").tap();
  await expect(page.locator("#my-location")).toHaveAttribute("data-mode", "shown");
  await page.locator(".site-pin").tap();
  await expect(page.locator("#card-walk")).toHaveText("450 m · 6 min walk");
  await page.locator("#card-address").tap();
  await expect(page.locator("#navigate-walk")).toHaveText("450 m · 6 min walk");
  expect(asked).toHaveLength(1);
  await page.locator("#navigate-cancel").tap();
  await expect(page.locator("#view-card")).toBeVisible();
});

/**
 * What: When the routing server fails, the card has no walk line, and the panel says no route was found,
 *       with Start grey.
 * How: The fake server answers with an error. Turn location on, tap the pin; expect no walk line. Tap Navigate;
 *      expect "No walking route found." and Start disabled.
 * Interface: route.WalkAsker.ask → route.walkOf (no answer) → site-card, navigation.Navigation
 * Specifics: Fake GPS position; a routing server that fails.
 */
test("no route: no walk line, and the panel says so", async ({ page, context }) => {
  await openTrip(page, context, true);
  await page.locator("#my-location").tap();
  await expect(page.locator("#my-location")).toHaveAttribute("data-mode", "shown");
  await page.locator(".site-pin").tap();
  await expect(page.locator("#view-card")).toBeVisible();
  await page.locator("#card-navigate").tap();
  await expect(page.locator("#navigate-walk")).toHaveText("No walking route found.");
  await expect(page.locator("#navigate-start")).toBeDisabled();
  await page.locator("#navigate-cancel").tap();
  await expect(page.locator("#card-walk")).toBeHidden();
});
