// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of "Add local trip", "Download a trip" (DESIGN.md sections 3.1, 10.2, and 12.1, plan PR 28), and
// "Paste trip" (plan PR 35): picking a file, downloading one, pasting one, the checker's report and its time
// limit, the simple pins, and keeping the trip for the next time the app opens. Fake data only: made-up trips
// given to the phone's file picker, pasted, or answered by the test for trip-db's addresses, and blank map images.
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
  await endStartScreen(page);
}

/** Taps the start screen away, as a user may, so the test does not wait its 3 seconds (docs/GUI.md, section 2). */
async function endStartScreen(page: Page): Promise<void> {
  await page.locator("#start-screen").tap();
  await expect(page.locator("#start-screen")).toBeHidden();
}

/**
 * Opens "Add trip": it is open by itself with no trip, and under an open report; otherwise Trips (UI-14),
 * then "+ Add trip" (UI-32). Trips is tapped only when its view is not open: a second tap would close it.
 */
async function openAddTrip(page: Page): Promise<void> {
  const view = page.locator("#view-add-trip");
  const isReportOpen = await page.locator("#trip-report").isVisible();
  if (isReportOpen) await page.locator("#trip-report-close").tap();
  if (await view.isVisible()) return;
  const isTripsOpen = await page.locator("#view-trips").isVisible();
  if (!isTripsOpen) await page.locator("#tray-trips").tap();
  await page.locator("#trips-add").tap();
  await expect(view).toBeVisible();
}

/** Chooses "Add local trip" and gives the phone's file picker a file with this content. */
async function addTripFile(page: Page, content: unknown): Promise<void> {
  await openAddTrip(page);
  const picker = page.waitForEvent("filechooser");
  await page.locator("#choice-local-trip").tap();
  const chooser = await picker;
  const text = typeof content === "string" ? content : JSON.stringify(content);
  await chooser.setFiles({ name: "trip.json", mimeType: "application/json", buffer: Buffer.from(text) });
}

/** Chooses "Paste trip" (UI-53), types this text into the box (UI-63), and taps "Open the trip" (UI-64). */
async function pasteTrip(page: Page, text: string): Promise<void> {
  await openAddTrip(page);
  await page.locator("#choice-paste-trip").tap();
  await expect(page.locator("#view-paste-trip")).toBeVisible();
  await page.locator("#paste-trip-box").fill(text);
  await page.locator("#paste-trip-open").tap();
}

/**
 * What: A valid trip file opens: one pin per site, and it is still there after the app is opened again.
 * How: Tap "Add local trip", pick a two-site trip; expect two pins and no report. Reload; expect two pins.
 *      Tap a pin; expect its card with its name.
 * Interface: UI "Add local trip" → add-trip.AddTrip → check-in-background → check-worker → format/check-trip
 *            → pins.TripPins → site-card.SiteCard, trip-store
 * Specifics: A made-up trip file.
 */
test("a valid trip opens, shows its pins, and is kept", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, GOOD_TRIP);
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-report")).toBeHidden();
  await page.reload();
  await endStartScreen(page);
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-name")).toHaveText("Test trip");
  await page.locator(".site-pin").first().tap();
  await expect(page.locator("#card-name")).toHaveText(/Museum A|Café B/);
});

/**
 * What: Each pin shows its site's icon on its groups' colors in the trip's first legend: one color for a
 *       site in one group, slices for a site in two, grey for a site in none, and "+N" past three.
 * How: Open a trip whose first legend puts the museum in two groups, the café in none, and the beach in
 *      four; expect two slices on the museum, grey on the café, "+1" on the beach, and the icon pictures
 *      loaded from the app's own files.
 * Interface: add-trip → pins.TripPins → pin-slices; the build's site/icons/ (tools/assemble-site.ts)
 * Specifics: A made-up trip; its second legend is not the active one.
 */
test("pins show their icon and their groups' colors", async ({ page }) => {
  const groups = (color: string, sites: string[]): object => ({ id: color.slice(1), name: color, color, sites });
  const trip = {
    ...GOOD_TRIP,
    sites: [...GOOD_TRIP.sites, { id: "beach-c", name: "Beach C", lat: 41.41, lng: 2.19, icon: "beach" }],
    legends: [
      {
        id: "kind",
        name: "Kind",
        entries: [
          groups("#aa0000", ["museum-a", "beach-c"]),
          groups("#00aa00", ["museum-a", "beach-c"]),
          groups("#0000aa", ["beach-c"]),
          groups("#aaaa00", ["beach-c"]),
        ],
      },
      { id: "day", name: "Day", entries: [groups("#ff00ff", ["cafe-b"])] },
    ],
  };
  await openApp(page);
  await addTripFile(page, trip);
  await expect(page.locator(".site-pin")).toHaveCount(3);

  // Each pin's icon file, background, and "+N", read from the page as the user sees it
  const looks = await page.locator(".pin-disc").evaluateAll((discs) => {
    const found: { icon: string; background: string; more: string }[] = [];
    for (const disc of discs) {
      const icon = disc.querySelector("img")?.getAttribute("src") ?? "";
      const more = disc.querySelector(".pin-more")?.textContent ?? "";
      found.push({ icon, background: getComputedStyle(disc).backgroundImage, more });
    }
    return found;
  });
  const byIcon = new Map<string, { background: string; more: string }>();
  for (const look of looks) byIcon.set(look.icon, look);
  expect(byIcon.get("icons/museum.svg")?.background).toContain("rgb(170, 0, 0)");
  expect(byIcon.get("icons/museum.svg")?.background).toContain("rgb(0, 170, 0)");
  expect(byIcon.get("icons/breakfast.svg")?.background).toContain("rgb(158, 158, 158)");
  expect(byIcon.get("icons/breakfast.svg")?.background).not.toContain("rgb(255, 0, 255)");
  expect(byIcon.get("icons/beach.svg")?.more).toBe("+1");

  // The icon pictures come from the app's own files, and every one loads
  const symbols = page.locator(".pin-symbol");
  await expect(symbols).toHaveCount(3);
  for (const symbol of await symbols.all()) {
    await expect
      .poll(() => symbol.evaluate((img) => img instanceof HTMLImageElement && img.naturalWidth > 0))
      .toBe(true);
  }

  // A published icon says it was changed, as its license asks (Apache-2.0, section 4b)
  const museumFile = await page.evaluate(() => fetch("icons/museum.svg").then((answer) => answer.text()));
  expect(museumFile).toContain("Changed by Trip Map");
});

/**
 * What: A file with a mistake is refused with a clear report, and the earlier trip stays.
 * How: Open a good trip, then pick one whose entry lists a site that does not exist; expect the report
 *      with the plain message and no "Open anyway"; Close hides it; the two pins of the earlier trip stay.
 * Interface: UI "Add local trip" → add-trip.AddTrip → format/check-trip (rule I7) → the report
 */
test("a file with a mistake shows a clear report", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, GOOD_TRIP);
  await expect(page.locator(".site-pin")).toHaveCount(2); // the first check is over, and the tray closed
  const broken = {
    ...GOOD_TRIP,
    legends: [{ id: "day", name: "Day", entries: [{ id: "d1", name: "Day 1", color: "#112233", sites: ["sagarda"] }] }],
  };
  await addTripFile(page, broken);
  const report = page.locator("#trip-report");
  await expect(report).toContainText("This trip cannot be opened yet");
  await expect(report).toContainText('Entry "Day 1" lists site "sagarda", which does not exist.');
  await expect(page.locator("#trip-report-open")).toBeHidden();
  await page.locator("#trip-report-close").tap();
  await expect(report).toBeHidden();
  await expect(page.locator(".site-pin")).toHaveCount(2);
});

/**
 * What: A question (level Ask) waits for the user: the trip opens only after "Open anyway".
 * How: Pick a trip whose site links to a lookalike address; expect the report with the question and
 *      no pins; tap "Open anyway"; expect the pins and the report gone.
 * Interface: UI "Add local trip" → add-trip.AddTrip → format/check-trip (rule R6) → "Open anyway"
 */
test("a question waits for Open anyway", async ({ page }) => {
  await openApp(page);
  const lookalike = { ...GOOD_TRIP, sites: [{ ...GOOD_TRIP.sites[0], url: "https://bookіng.com/" }] };
  await addTripFile(page, lookalike);
  await expect(page.locator("#trip-report")).toContainText("It really goes to xn--");
  await expect(page.locator(".site-pin")).toHaveCount(0);
  await page.locator("#trip-report-open").tap();
  await expect(page.locator(".site-pin")).toHaveCount(1);
  await expect(page.locator("#trip-report")).toBeHidden();
});

/**
 * What: Code hidden in a trip is refused, and the report shows the file's text only as plain text.
 * How: Pick a file that is not JSON but holds an <img onerror> tag; then a trip whose site name is one;
 *      expect the reports, no image element in them, and no script run.
 * Interface: UI "Add local trip" → add-trip.AddTrip → format/check-trip (rules I1, S1) → the report
 * Threat: script injection (XSS) through a trip file.
 * Hazard: code from a trip running in the app, with access to the kept trip.
 */
test("code in a trip file is refused and never runs", async ({ page }) => {
  await openApp(page);
  await addTripFile(page, '<img src=x onerror="window.ran=1">');
  await expect(page.locator("#trip-report")).toContainText("it is not valid JSON");
  const harmful = { ...GOOD_TRIP, sites: [{ ...GOOD_TRIP.sites[0], name: '<img src=x onerror="window.ran=1">' }] };
  await addTripFile(page, harmful);
  await expect(page.locator("#trip-report")).toContainText("code-like text");
  await expect(page.locator("#trip-report img")).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, "ran"))).toBeUndefined();
});

/** Answers trip-db's registry and one trip file with made-up content, as the test's own server. */
async function fakeTripDb(page: Page, registry: unknown): Promise<void> {
  await page.route("**/trip-db/registry.json", (route) => route.fulfill({ json: registry }));
  await page.route("**/trip-db/trips/test-trips/test-trip.json", (route) => route.fulfill({ json: GOOD_TRIP }));
}

/**
 * What: "Trip list" lists trip-db's trips and opens the one tapped; entries whose file would leave
 *       trip-db's trips/ folder are never shown.
 * How: A made-up registry with one good entry, one pointing to another website, and one with "..";
 *      choose "Trip list", then "All trips"; expect one choice; tap ‹ and expect "Add trip" again; choose
 *      "Trip list" again; tap the choice; expect two pins.
 * Interface: UI "Add trip" → "Trip list" → download-trip.DownloadTrip → add-trip.AddTrip.checkText → pins.TripPins
 * Threat: a registry entry that points the download to another website or folder.
 * Hazard: the app fetching a file the owner never reviewed.
 */
test("Download a trip lists trip-db's trips and opens one", async ({ page }) => {
  await fakeTripDb(page, {
    trips: [
      { title: "Test trip", city: "Testville", file: "trips/test-trips/test-trip.json" },
      { title: "Elsewhere", city: "", file: "https://example.com/trip.json" },
      { title: "Up a folder", city: "", file: "trips/../secret.json" },
    ],
  });
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-trip-list").tap();
  await page.locator("#trip-list-all").tap();
  const choices = page.locator("#trip-list-items button");
  await expect(choices).toHaveCount(1);
  await expect(choices).toHaveText("Test trip (Testville)");
  await page.locator("#trip-list .back").tap(); // ‹ goes back to "Add trip"
  await expect(page.locator("#view-add-trip")).toBeVisible();
  await page.locator("#choice-trip-list").tap();
  await choices.tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-list")).toBeHidden();
});

/**
 * What: Without a connection, or with a registry in a wrong form, the app says so and shows no list.
 * How: Make the registry's download fail; choose "Trip list"; expect the message and no list.
 * Interface: UI "Add trip" → "Trip list" → download-trip.DownloadTrip → the message line
 */
test("a failed download says so", async ({ page }) => {
  await page.route("**/trip-db/registry.json", (route) => route.abort());
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-trip-list").tap();
  await expect(page.locator("#message")).toContainText("could not be downloaded");
  await expect(page.locator("#trip-list")).toBeHidden();
});

/**
 * What: A registry with no trip that can be shown gives a message, not an empty list.
 * How: A made-up registry whose only entry has no title; choose "Trip list"; expect the message and no list.
 * Interface: UI "Add trip" → "Trip list" → download-trip.DownloadTrip (readRegistry) → the message line
 */
test("an empty trip list says so", async ({ page }) => {
  const registry = { trips: [{ city: "Nowhere", file: "trips/test-trips/no-title.json" }] };
  await page.route("**/trip-db/registry.json", (route) => route.fulfill({ json: registry }));
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-trip-list").tap();
  await expect(page.locator("#message")).toContainText("no trips in the trip list");
  await expect(page.locator("#trip-list")).toBeHidden();
});

/**
 * What: A trip file from trip-db over the size limit is refused before it is read, as a picked file is.
 * How: A made-up registry with one entry whose file is 600 KB; choose "Trip list", "All trips"; tap it; expect the
 *      "too large" message, no report, and no pins.
 * Interface: UI "Trip list" → download-trip.DownloadTrip (isTooLarge, MAX_FILE_SIZE) → the message line
 * Threat: a huge file in trip-db, by mistake or on purpose.
 * Hazard: the phone's memory filled before the checker can refuse the file.
 */
test("a downloaded trip that is too large is refused before it is read", async ({ page }) => {
  const registry = { trips: [{ title: "Huge trip", city: "", file: "trips/test-trips/huge.json" }] };
  await page.route("**/trip-db/registry.json", (route) => route.fulfill({ json: registry }));
  await page.route("**/trip-db/trips/test-trips/huge.json", (route) =>
    route.fulfill({ contentType: "application/json", body: " ".repeat(600_000) }),
  );
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-trip-list").tap();
  await page.locator("#trip-list-all").tap();
  await page.locator("#trip-list-items button").tap();
  await expect(page.locator("#message")).toContainText("too large");
  await expect(page.locator("#trip-report")).toBeHidden();
  await expect(page.locator(".site-pin")).toHaveCount(0);
});

/**
 * What: A check that gives no answer is stopped after 10 seconds, and nothing is added.
 * How: Replace the checker's background file with one that never answers; pick a trip; move the clock
 *      10 seconds; expect the "could not be checked" message and no pins.
 * Interface: add-trip.AddTrip → check-in-background.checkInBackground (CHECK_TIME_LIMIT_MS)
 * Specifics: A fake clock, and a fake worker file.
 * Threat: a crafted file that keeps the checker busy.
 * Hazard: a frozen app, or a half-checked trip added.
 */
test("a check that takes too long is stopped", async ({ page }) => {
  await page.clock.install();
  await page.route("**/js/check-worker.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "// never answers" }),
  );
  await openApp(page);
  await addTripFile(page, GOOD_TRIP);
  await expect(page.locator("#message")).toContainText("Checking the trip");
  await page.clock.runFor(10_000);
  await expect(page.locator("#message")).toContainText("could not be checked");
  await expect(page.locator(".site-pin")).toHaveCount(0);
});

/**
 * What: A trip pasted with the words an AI chat adds around it opens, and is kept; "Open the trip" stays grey
 *       while the box is empty or holds only spaces.
 * How: Choose "Paste trip"; expect the button grey; type spaces; still grey. Paste the trip inside ```json
 *      marks and a sentence; tap "Open the trip"; expect two pins, the name, and no report. Reload; two pins.
 * Interface: UI-53 "Paste trip" → paste-trip.PasteTrip (tripTextIn) → add-trip.AddTrip.checkText → the checker
 *            → pins.TripPins, trip-store
 * Specifics: A made-up trip, typed into the box as a paste would put it there.
 */
test("a pasted trip opens and is kept", async ({ page }) => {
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-paste-trip").tap();
  const openButton = page.locator("#paste-trip-open");
  await expect(openButton).toBeDisabled();
  await page.locator("#paste-trip-box").fill("   ");
  await expect(openButton).toBeDisabled();
  const answer = `Here is your trip:\n\`\`\`json\n${JSON.stringify(GOOD_TRIP, null, 2)}\n\`\`\`\nEnjoy!`;
  await page.locator("#paste-trip-box").fill(answer);
  await openButton.tap();
  await expect(page.locator(".site-pin")).toHaveCount(2);
  await expect(page.locator("#trip-name")).toHaveText("Test trip");
  await expect(page.locator("#trip-report")).toBeHidden();
  await page.reload();
  await expect(page.locator(".site-pin")).toHaveCount(2);
});

/**
 * What: A pasted trip with a mistake, and a pasted text that is not a trip, are refused with a clear report;
 *       the box is emptied, so the text does not stay on the screen.
 * How: Paste a trip whose entry lists a site that does not exist; expect the report's message and no "Open
 *      anyway"; Close; expect the paste step with an empty box. Paste half a trip; expect "not valid JSON".
 * Interface: UI-64 "Open the trip" → paste-trip.PasteTrip → add-trip.AddTrip.checkText → the report
 */
test("a pasted trip with a mistake, or a cut-off one, shows a clear report", async ({ page }) => {
  await openApp(page);
  const broken = {
    ...GOOD_TRIP,
    legends: [{ id: "day", name: "Day", entries: [{ id: "d1", name: "Day 1", color: "#112233", sites: ["sagarda"] }] }],
  };
  await pasteTrip(page, JSON.stringify(broken));
  const report = page.locator("#trip-report");
  await expect(report).toContainText('Entry "Day 1" lists site "sagarda", which does not exist.');
  await expect(page.locator("#trip-report-open")).toBeHidden();
  await page.locator("#trip-report-close").tap();
  await expect(page.locator("#view-paste-trip")).toBeVisible();
  await expect(page.locator("#paste-trip-box")).toHaveValue("");
  const text = JSON.stringify(GOOD_TRIP);
  await page.locator("#paste-trip-box").fill(text.slice(0, text.length / 2));
  await page.locator("#paste-trip-open").tap();
  await expect(report).toContainText("This file is not a trip: it is not valid JSON.");
});

/**
 * What: A pasted text over the size limit is refused before the checker runs, as a file is.
 * How: Paste "{" and 600 KB of spaces and "}"; tap "Open the trip"; expect the report saying "too large", and
 *      no pins.
 * Interface: UI-64 "Open the trip" → paste-trip.PasteTrip → add-trip.AddTrip.checkText (MAX_FILE_SIZE)
 * Threat: a huge text pasted, by mistake or on purpose.
 * Hazard: the phone's memory and time spent on a text the checker would refuse anyway.
 */
test("a pasted text that is too large is refused before it is checked", async ({ page }) => {
  await openApp(page);
  await pasteTrip(page, "{" + " ".repeat(600_000) + "}");
  await expect(page.locator("#trip-report")).toContainText("too large");
  await expect(page.locator(".site-pin")).toHaveCount(0);
});

/**
 * What: Leaving the paste step empties its box, so no trip text stays hidden in the page.
 * How: Open "Paste trip", type a text, tap ‹; expect the paste step hidden and its box empty.
 * Interface: UI-17 ‹ → tray.Tray.back → paste-trip.PasteTrip (the view hidden, the box emptied)
 */
test("leaving the paste step empties its box", async ({ page }) => {
  await openApp(page);
  await openAddTrip(page);
  await page.locator("#choice-paste-trip").tap();
  await page.locator("#paste-trip-box").fill("a trip's text");
  await page.locator("#view-paste-trip .back").tap();
  await expect(page.locator("#view-paste-trip")).toBeHidden();
  await expect(page.locator("#paste-trip-box")).toHaveValue("");
});

/**
 * What: With no trip on the phone, Trips opens by itself on "Add trip"; an added trip closes the tray, and
 *       its name shows at the top and in Trips.
 * How: Open the app with no trip; expect "Add trip", with only "Start a new trip" grey. Add a
 *      trip; expect the tray closed and the name set. Tap Trips; expect the trip's name in it.
 * Interface: main.start → tray.Tray (open, close) → trips-view.TripsView (openAddTrip, showTrip)
 */
test("Add trip opens by itself with no trip, and Trips shows the added one", async ({ page }) => {
  await openApp(page);
  const view = page.locator("#view-add-trip");
  await expect(view).toBeVisible();
  await expect(view.locator("button:disabled")).toHaveCount(1);
  await addTripFile(page, GOOD_TRIP);
  await expect(view).toBeHidden();
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "small");
  await expect(page.locator("#trip-name")).toHaveText("Test trip");
  await page.locator("#tray-trips").tap();
  await expect(page.locator("#current-trip")).toHaveText("Test trip");
});
