// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the report's choices for a question (plan PR 34): "Remove the link" next to "Open
// anyway" (DESIGN.md section 14.3.2, part 4), and the trip kept on the phone: shown with no check when this
// version of the app accepted it, and checked again through the same report otherwise (DESIGN.md section 10.2). Fake data only: made-up
// trips, given to the file picker or written into this test browser's own storage, and blank map images.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** Where the app keeps its trip (src/trip-store.ts); the tests write made-up trips there. */
const TRIP_KEY = "trip-map.trip";

/** Where the app keeps the version that accepted the kept trip (src/trip-store.ts). */
const ACCEPTED_KEY = "trip-map.accepted-version";

/** A made-up trip: site A links to a lookalike address (rule R6, a question), site B to a plain one. */
const LOOKALIKE_TRIP = {
  formatVersion: "3.0",
  iconSetVersion: "1.0",
  revision: 1,
  id: "test-trip",
  title: "Test trip",
  place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
  sites: [
    { id: "hotel-a", name: "Hotel A", lat: 41.39, lng: 2.17, icon: "museum", url: "https://bookіng.com/" },
    { id: "cafe-b", name: "Café B", lat: 41.4, lng: 2.18, icon: "breakfast", url: "https://example.com/" },
  ],
  legends: [],
};

/** A made-up trip with no problems: two sites with plain links. */
const PLAIN_TRIP = {
  ...LOOKALIKE_TRIP,
  sites: [{ ...LOOKALIKE_TRIP.sites[1], id: "plain-a", url: "https://example.org/" }, LOOKALIKE_TRIP.sites[1]],
};

const pageErrors: string[] = [];
test.beforeEach(({ page }) => {
  pageErrors.length = 0;
  page.on("pageerror", (error) => pageErrors.push(error.message));
});
test.afterEach(() => {
  expect(pageErrors, "errors thrown by the page during the test").toEqual([]);
});

/** Opens the app with blank map images, so the tests never load OpenStreetMap's server. */
async function openApp(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.goto("index.html");
}

/** Writes a made-up trip where the app keeps its trip, then opens the app again, as at a new start. */
async function startWithKept(page: Page, trip: unknown): Promise<void> {
  await openApp(page);
  const text = JSON.stringify(trip);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [TRIP_KEY, text]);
  await page.reload();
}

/** Picks a trip file through Trips → "+ Add trip" → "Add local trip", with the tray closed first. */
async function addTripFile(page: Page, trip: unknown): Promise<void> {
  await expect(page.locator("#view-add-trip")).toBeVisible(); // with no trip, "Add trip" opens by itself
  const picker = page.waitForEvent("filechooser");
  await page.locator("#choice-local-trip").tap();
  const chooser = await picker;
  const buffer = Buffer.from(JSON.stringify(trip));
  await chooser.setFiles({ name: "trip.json", mimeType: "application/json", buffer });
}

/**
 * What: "Remove the link" opens the trip without the link in question, keeps the other links, and keeps
 *       the cleaned trip, so the question does not come back.
 * How: Pick a trip whose site A links to a lookalike address; expect the report with "Remove the link" and
 *      "Open anyway", and no pins; tap "Remove the link"; expect two pins. Reload; expect two pins and no
 *      report; read the kept trip: site A has no link, site B keeps its own.
 * Interface: UI "Add local trip" → add-trip.AddTrip (decide, onRemoveLinks) → main.onTrip → trip-store
 * Threat: a lookalike address (R6) the user does not want, kept on the phone.
 * Hazard: the user opens a page that imitates a real site, such as a hotel's booking page.
 */
test("Remove the link opens the trip without it, and keeps it so", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, LOOKALIKE_TRIP);
  await expect(page.locator("#trip-report")).toContainText("It really goes to xn--");
  await expect(page.locator("#trip-report-open")).toBeVisible();
  await expect(page.locator(".site-pin")).toHaveCount(0);
  await page.locator("#trip-report-remove").tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-report")).toBeHidden();
  const kept = await page.evaluate((key) => localStorage.getItem(key) ?? "", TRIP_KEY);
  const sites = JSON.parse(kept).sites;
  expect(sites[0].url).toBeUndefined();
  expect(sites[1].url).toBe("https://example.com/");
});

/**
 * What: A kept trip with a question that no version of the app accepted (as a trip kept before this rule) asks again at
 *       start-up, through the same report, and Close keeps it without accepting it.
 * How: Keep a trip with a lookalike link and start the app; expect the report with the question, "Remove
 *      the link", and no pins. Close; expect no pins. Start again; expect the same question.
 * Interface: main.openKept → trip-store.loadKeptTrip → add-trip.AddTrip.checkKept → the report
 * Threat: a question skipped because the trip was kept before (security review of plan PR 28, finding 2).
 * Hazard: a lookalike link opened from a trip the user never confirmed.
 */
test("a kept trip with a question asks again at start-up", async ({ page }) => {
  await startWithKept(page, LOOKALIKE_TRIP);
  await expect(page.locator("#trip-report")).toContainText("It really goes to xn--");
  await expect(page.locator("#trip-report-remove")).toBeVisible();
  await expect(page.locator(".site-pin")).toHaveCount(0);
  await page.locator("#trip-report-close").tap();
  await expect(page.locator("#trip-report")).toBeHidden();
  await expect(page.locator(".site-pin")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#trip-report")).toContainText("It really goes to xn--");
});

/**
 * What: After "Open anyway", the question does not come back on the next start, but does after an update.
 * How: Pick a trip with a lookalike link; tap "Open anyway"; start again: expect two pins and no report.
 *      Write an older app version as the one that accepted it, as after an update; start again: expect the
 *      question.
 * Interface: add-trip.AddTrip.onOpenAnyway → main.onTrip → trip-store (accepted version) → checkKept
 * Specifics: "0.0.0" stands for any version other than this app's.
 * Threat: a new rule's question skipped for a trip accepted before the update.
 * Hazard: a link the newer app would question opens without asking.
 */
test("after Open anyway, the question comes again only after an update", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, LOOKALIKE_TRIP);
  await page.locator("#trip-report-open").tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-report")).toBeHidden();
  await page.evaluate((key) => localStorage.setItem(key, "0.0.0"), ACCEPTED_KEY);
  await page.reload();
  await expect(page.locator("#trip-report")).toContainText("It really goes to xn--");
});

/**
 * What: A kept trip this version accepted, whose text is no longer JSON, goes through the full check and shows
 *       the report, instead of an empty map.
 * How: Pick a plain trip, so the app keeps it with its version; replace the kept text with broken JSON; start
 *      again: expect "This trip cannot be opened yet" and no pins.
 * Interface: main.openKept → trip-store.loadKeptTrip (readTrusted) → add-trip.AddTrip.checkKept → the report
 * Specifics: Broken text stands for a kept trip changed outside the app (DESIGN.md section 14.2).
 */
test("a kept trip that is no longer JSON is checked in full", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, PLAIN_TRIP);
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await page.evaluate((key) => localStorage.setItem(key, "{ not json"), TRIP_KEY);
  await page.reload();
  await expect(page.locator("#trip-report")).toContainText("This trip cannot be opened yet");
  await expect(page.locator(".site-pin")).toHaveCount(0);
});

/**
 * What: A kept trip that can no longer open shows the report at start-up, with nothing to open anyway.
 * How: Keep a trip whose site has no position, and start the app; expect "This trip cannot be opened yet",
 *      "Copy for the AI", and neither "Open anyway" nor "Remove the link".
 * Interface: main.start → add-trip.AddTrip.checkKept → format/check-trip → the report
 * Specifics: A kept text may have been changed outside the app, or a newer app may know a new rule.
 */
test("a kept trip with an error shows the report at start-up", async ({ page }) => {
  const broken = { ...LOOKALIKE_TRIP, sites: [{ id: "x", name: "No place", icon: "museum" }] };
  await startWithKept(page, broken);
  await expect(page.locator("#trip-report")).toContainText("This trip cannot be opened yet");
  await expect(page.locator("#trip-report-copy")).toBeVisible();
  await expect(page.locator("#trip-report-open")).toBeHidden();
  await expect(page.locator("#trip-report-remove")).toBeHidden();
});

/**
 * What: A kept trip with only notes opens at once at start-up: its notes were seen when it was added.
 * How: Keep a trip with an unknown field (rule I12, a note) and plain links, and start the app; expect two
 *      pins and no report.
 * Interface: main.start → add-trip.AddTrip.checkKept → main.onTrip → pins.TripPins
 */
test("a kept trip with only notes opens without a report", async ({ page }) => {
  const noted = { ...PLAIN_TRIP, madeUpField: 1 };
  await startWithKept(page, noted);
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-report")).toBeHidden();
});
