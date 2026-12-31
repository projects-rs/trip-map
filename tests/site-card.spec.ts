// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the site card and the pins' open and closed marks (DESIGN.md sections 5.2 and 6; docs/GUI.md,
// screen 8; plan PR 12): what the card shows, the buttons a site has or not, the links it builds, the legend
// labels, and the marks as time passes. Fake data only: a made-up trip, blank map images, a fixed clock.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** Monday, January 4, 2027, 12:00 in Madrid (one hour ahead of UTC): the phone's clock in every test. */
const MONDAY_NOON = new Date(Date.UTC(2027, 0, 4, 11, 0));

/**
 * A made-up trip of three sites, far enough apart to tap each pin. The museum has every field; the café has
 * none of the optional ones; the bar closes at 12:20, so it is closing soon at noon. Legends: Kind and Day.
 */
const TRIP = {
  formatVersion: "3.2",
  iconSetVersion: "1.0",
  revision: 1,
  id: "card-test",
  title: "Card test",
  place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
  start: { lat: 41.4, lng: 2.18, zoom: 13 },
  sites: [
    {
      id: "museum-a",
      name: "Museum A",
      lat: 41.39,
      lng: 2.15,
      icon: "museum",
      address: "1 Test Street",
      desc: "Line one\nLine two",
      note: "Tickets are in the shared folder",
      url: "https://example.com/museum",
      phone: "+34 (900) 000-000",
      whatsapp: "+34 600 000 000",
      email: "info@example.com",
      hours: { mon: "09:00-18:00", tue: "10:00-14:00" },
    },
    { id: "cafe-b", name: "Café B", lat: 41.41, lng: 2.18, icon: "breakfast" },
    { id: "bar-c", name: "Bar C", lat: 41.39, lng: 2.21, icon: "dinner", hours: { mon: "09:00-12:20" } },
  ],
  legends: [
    {
      id: "kind",
      name: "Kind",
      entries: [
        { id: "museums", name: "Museums", color: "#aa0000", sites: ["museum-a"] },
        { id: "food", name: "Food", color: "#00aa00", sites: ["cafe-b", "bar-c"] },
      ],
    },
    {
      id: "day",
      name: "Day",
      entries: [{ id: "day-1", name: "Day 1", color: "#0000aa", sites: ["museum-a", "cafe-b", "bar-c"] }],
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

/** Opens the app at Monday noon with blank map images, and adds the test trip through "Add local trip". */
async function openTrip(page: Page): Promise<void> {
  await page.clock.install({ time: MONDAY_NOON });
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.goto("index.html");
  await page.clock.runFor(4000); // the start screen ends after 3 seconds
  await expect(page.locator("#view-add-trip")).toBeVisible();
  const picker = page.waitForEvent("filechooser");
  await page.locator("#choice-local-trip").tap();
  const chooser = await picker;
  const buffer = Buffer.from(JSON.stringify(TRIP));
  await chooser.setFiles({ name: "trip.json", mimeType: "application/json", buffer });
  await expect(page.locator(".site-pin")).toHaveCount(3);
}

/** Taps a site's pin; the pins are in the trip's order. */
async function tapPin(page: Page, index: number): Promise<void> {
  // No force: the tap waits until nothing covers the pin, such as the tray still sliding down
  await page.locator(".site-pin").nth(index).tap();
  await expect(page.locator("#view-card")).toBeVisible();
}

/**
 * What: A tap on a pin opens its card at half height in place of the button row, with every field the site
 *       has, and the Website, Call, and E-mail links built only from the checked values.
 * How: Tap the museum; expect its name, icon name ("Museum / art"), "Open now, closes 18:00", address, labels
 *      Museums and Day 1, both lines of the description, the note, the links, and seven lines of hours. Move the
 *      card up to full, then close it with the handle; expect the button row back.
 * Interface: UI-05 pin → pins.TripPins → site-card.SiteCard → tray.Tray.openAtHalf; opening-hours.hoursStatus
 * Specifics: Fixed clock: Monday noon at the trip's place.
 */
test("a pin's tap opens its card with everything the site has", async ({ page }) => {
  await openTrip(page);
  await tapPin(page, 0);
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "half");
  await expect(page.locator("#tray-buttons")).toBeHidden();
  await expect(page.locator("#card-name")).toHaveText("Museum A");
  await expect(page.locator("#card-kind")).toHaveText("Museum / art");
  await expect(page.locator("#card-status")).toHaveText("Open now, closes 18:00");
  await expect(page.locator("#card-status")).toHaveAttribute("data-kind", "open");
  await expect(page.locator("#card-address")).toHaveText("1 Test Street");
  await expect(page.locator("#card-phone")).toHaveText("Phone +34 (900) 000-000");
  await expect(page.locator("#card-whatsapp-number")).toHaveText("WhatsApp +34 600 000 000");
  await expect(page.locator(".card-label")).toHaveText(["Museums", "Day 1"]);
  await expect(page.locator("#card-desc")).toHaveText("Line one\nLine two");
  await expect(page.locator("#card-note-text")).toHaveText("Tickets are in the shared folder");
  await expect(page.locator("#card-website")).toHaveAttribute("href", "https://example.com/museum");
  await expect(page.locator("#card-call")).toHaveAttribute("href", "tel:+34900000000");
  await expect(page.locator("#card-whatsapp")).toHaveAttribute("href", "https://wa.me/34600000000");
  await expect(page.locator("#card-email")).toHaveAttribute("href", "mailto:info@example.com");
  await expect(page.locator("#card-hours li")).toHaveCount(7);
  await expect(page.locator("#card-hours li").first()).toHaveText("Mon 09:00-18:00");
  await page.locator("#tray-handle").tap(); // half to full
  await page.locator("#tray-handle").tap(); // full to small: the card closes
  await expect(page.locator("#tray-buttons")).toBeVisible();
});

/**
 * What: The tapped pin becomes a bigger drop while its card is open, so the user sees which site was chosen;
 *       only one pin at a time, and it is round again once the card closes (DESIGN.md section 5.1).
 * How: Tap the café; expect one chosen pin, the café's, taller than a round pin. Close the card; expect it
 *      round. Tap the museum; expect the museum's pin to be the only chosen one.
 * Interface: UI-05 pin → pins.TripPins (chosen pin) → css/app.css, while tray.Tray shows the card
 */
test("the tapped pin is a drop while its card is open", async ({ page }) => {
  await openTrip(page);
  await tapPin(page, 1);
  const chosen = page.locator(".site-pin.chosen");
  await expect(chosen).toHaveCount(1);
  await expect(page.locator(".site-pin").nth(1)).toHaveClass(/chosen/);
  const dropBox = await chosen.locator(".pin-disc").boundingBox();
  expect(dropBox?.height ?? 0).toBeGreaterThan(40); // a round pin is 30 pixels
  await page.locator("#tray-handle").tap(); // half to full
  await page.locator("#tray-handle").tap(); // full to small: the card closes
  const roundBox = await chosen.locator(".pin-disc").boundingBox();
  expect(roundBox?.height).toBe(30);
  await tapPin(page, 0); // still in sight above the card: the café's tap moved the map to it
  await expect(chosen).toHaveCount(1);
  await expect(page.locator(".site-pin").nth(0)).toHaveClass(/chosen/);
});

/**
 * What: A site with no website, phone, e-mail, hours, address, description, or note shows none of them: its
 *       links are hidden, not grey; the address line shows its position; Navigate and Copy stay, first.
 * How: Tap the café's pin. Expect its name, its position as
 *      the address, and only Navigate and Copy among the buttons, at half height.
 * Interface: UI-05 pin → site-card.SiteCard
 */
test("a site without a value has no line and no button for it", async ({ page }) => {
  await openTrip(page);
  await tapPin(page, 1);
  await expect(page.locator("#tray-sheet")).toHaveAttribute("data-height", "half");
  await expect(page.locator("#card-name")).toHaveText("Café B");
  await expect(page.locator("#card-address")).toHaveText("41.41, 2.18");
  await expect(page.locator(".card-action:visible")).toHaveText(["Navigate", "Copy"]);
  for (const id of [
    "#card-status",
    "#card-phone",
    "#card-whatsapp-number",
    "#card-desc",
    "#card-note",
    "#card-hours",
  ]) {
    await expect(page.locator(id), id).toBeHidden();
  }
});

/**
 * What: Navigate is grey until release B and says "Coming soon"; a legend label switches to its legend and shows
 *       only its entry (UI-26).
 * How: Tap Navigate; expect "Coming soon". Tap the museum's "Museums" label; expect only the museum's pin.
 * Interface: UI-29 → site-card.SiteCard; UI-26 → legend.LegendFilter.showEntry → pins.TripPins.draw
 */
test("grey buttons say Coming soon; a label shows only its entry", async ({ page }) => {
  await openTrip(page);
  await tapPin(page, 0);
  await page.locator("#card-navigate").tap();
  await expect(page.locator("#message")).toHaveText("Coming soon");
  await page.locator(".card-label", { hasText: "Museums" }).tap();
  await expect(page.locator(".site-pin")).toHaveCount(1);
});

/**
 * Replaces the phone's clipboard with a fake one before the page starts: the copied text is kept on the page's
 * root element, where the test reads it; with refuse, every copy is refused, as a browser without permission does.
 */
async function fakeClipboard(page: Page, refuse: boolean): Promise<void> {
  await page.addInitScript((isRefused: boolean) => {
    const writeText = async (text: string): Promise<void> => {
      if (isRefused) throw new Error("refused");
      document.documentElement.dataset["copied"] = text;
    };
    Object.defineProperty(navigator, "clipboard", { value: { writeText } });
  }, refuse);
}

/**
 * What: Copy puts the site's name, address, website, and phone on the clipboard, one per line, and says "Copied"
 *       (DESIGN.md section 6.1).
 * How: With a fake clipboard, tap the museum, then Copy; expect the four lines and "Copied".
 * Interface: UI-36 Copy → site-card.SiteCard → navigator.clipboard.writeText
 * Specifics: A fake clipboard, so the test never touches the computer's real one.
 */
test("Copy puts the site's details on the clipboard", async ({ page }) => {
  await fakeClipboard(page, false);
  await openTrip(page);
  await tapPin(page, 0);
  await page.locator("#card-copy").tap();
  await expect(page.locator("#message")).toHaveText("Copied");
  const copied = "Museum A\n1 Test Street\nhttps://example.com/museum\n+34 (900) 000-000";
  await expect(page.locator("html")).toHaveAttribute("data-copied", copied);
});

/**
 * What: When the browser refuses the clipboard, Copy copies nothing and says how to copy by hand.
 * How: With a clipboard that refuses, tap the museum, then Copy; expect the message and no copied text.
 * Interface: UI-36 Copy → site-card.SiteCard → navigator.clipboard.writeText (refused)
 * Specifics: A fake clipboard that refuses every copy.
 */
test("a refused copy says how to copy by hand", async ({ page }) => {
  await fakeClipboard(page, true);
  await openTrip(page);
  await tapPin(page, 0);
  await page.locator("#card-copy").tap();
  await expect(page.locator("#message")).toHaveText("Could not copy. Press and hold a line to copy it.");
  await expect(page.locator("html")).not.toHaveAttribute("data-copied", /./);
});

/**
 * What: A closing site's pin has a yellow mark and a closed one a red mark; the marks change by themselves when
 *       the time comes, with one timer and no polling (DESIGN.md sections 5.2 and 13.8).
 * How: At noon, expect a yellow mark on the bar (closes 12:20), none on the open museum or the café (no hours).
 *      Let 21 minutes pass; expect a red mark on the bar, and its card saying it opens next Monday.
 * Interface: pins.TripPins.draw → opening-hours.hoursStatus, msUntilChange (its timer)
 * Specifics: Fixed clock, moved on by the test.
 */
test("closed and closing-soon marks follow the time", async ({ page }) => {
  await openTrip(page);
  await expect(page.locator(".pin-mark")).toHaveCount(1);
  await expect(page.locator(".site-pin").nth(2).locator(".pin-mark.closing")).toHaveCount(1);
  await page.clock.runFor(21 * 60_000);
  await expect(page.locator(".site-pin").nth(2).locator(".pin-mark.closed")).toHaveCount(1);
  await tapPin(page, 2);
  await expect(page.locator("#card-status")).toHaveText("Closed, opens Mon 09:00");
});
