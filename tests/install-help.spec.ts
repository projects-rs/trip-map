// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of the install help on Android (DESIGN.md section 3.1, plan PR 5).
// Most run on the Android phone only: the card is for Android, and the iPhone's
// comes in plan PR 27; one test checks the iPhone shows nothing yet.
// Fake data only: blank map images, a planted install offer, and changed browser facts.
import { test, expect, type Page } from "playwright/test";

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** The card's texts, as src/install.ts writes them. */
const INTRO = "Install Trip Map on your home screen";
const MENU_GUIDE = "tap ⋮ (top right), then “Install app” or “Add to Home screen”";
const OPEN_IN_CHROME = "open it in Chrome: tap ⋮ (top right), then “Open in Chrome”";

/** Answers every request for a map image with BLANK_TILE, so the tests never load OpenStreetMap's server. */
async function fakeTiles(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
}

/** Opens the app with blank map images. */
async function openApp(page: Page): Promise<void> {
  await fakeTiles(page);
  await page.goto("index.html");
}

// Every test also fails if the page threw an error the user cannot see (DESIGN.md section 13.4).
let pageErrors: string[] = [];
test.beforeEach(({ page }, testInfo) => {
  pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // The card is for Android (plan PR 5); the iPhone's guide comes in plan PR 27.
  const forIphone = testInfo.title.startsWith("on iPhone");
  test.skip(forIphone !== (testInfo.project.name === "iPhone"), "for the other phone");
});
test.afterEach(() => {
  expect(pageErrors, "errors thrown by the page during the test").toEqual([]);
});

/**
 * What: The first open on Android shows the install card with its button; Close hides it, for good.
 * How: Open the app; expect the card's text and button. Tap Close; expect the card gone.
 *      Open the app again; expect no card.
 * Interface: index.html #install-help → install.InstallHelp → the phone's storage (module: install)
 */
test("the first open shows the install card, and Close hides it for good", async ({ page }) => {
  await openApp(page);
  const card = page.locator("#install-help");
  await expect(card).toBeVisible();
  await expect(card).toContainText(INTRO);
  await expect(page.locator("#install-button")).toBeVisible();

  await page.locator("#install-close").tap();
  await expect(card).toBeHidden();

  await page.reload();
  await expect(page.locator("#map")).toBeVisible();
  await expect(card).toBeHidden();
});

/**
 * What: Without Chrome's install offer (another browser, or Chrome not offering yet),
 *       the button tells which menu item installs the app.
 * How: Open the app (the test browser makes no offer), tap "Install Trip Map";
 *      expect the menu guide and no button.
 * Interface: install.InstallHelp.onInstallTap, without an offer
 */
test("without Chrome's offer, the button shows the menu guide", async ({ page }) => {
  await openApp(page);
  await page.locator("#install-button").tap();
  await expect(page.locator("#install-help")).toContainText(MENU_GUIDE);
  await expect(page.locator("#install-button")).toBeHidden();
});

/**
 * What: With Chrome's install offer, the button opens Chrome's install window, once;
 *       when the app is installed, the card goes away.
 * How: Plant an install offer (an event with a prompt() that counts its calls), tap the
 *      button; expect one call. Then send "appinstalled"; expect the card gone.
 * Interface: Chrome's beforeinstallprompt → install.InstallHelp.onOffer → offer.prompt()
 * Specifics: The offer is planted: a test browser never makes one by itself.
 */
test("with Chrome's offer, the button opens Chrome's install window", async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    Reflect.set(window, "promptCalls", 0);
    Reflect.set(offer, "prompt", async () => {
      Reflect.set(window, "promptCalls", Number(Reflect.get(window, "promptCalls")) + 1);
    });
    window.dispatchEvent(offer);
  });

  await page.locator("#install-button").tap();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "promptCalls"))).toBe(1);

  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(page.locator("#install-help")).toBeHidden();
});

/**
 * What: Chrome's own install banner is stopped only while our card shows: after the card is
 *       closed, Chrome may still offer its banner.
 * How: Open the app and send an offer; expect it stopped (defaultPrevented). Close the card,
 *      send another offer; expect it not stopped.
 * Interface: Chrome's beforeinstallprompt → install.InstallHelp.onOffer → preventDefault
 * Specifics: Plan PR 5's security review: a closed card must not hide Chrome's banner for good.
 */
test("Chrome's own banner is stopped only while the card shows", async ({ page }) => {
  await openApp(page);
  const sendOffer = (): Promise<boolean> =>
    page.evaluate(() => {
      const offer = new Event("beforeinstallprompt", { cancelable: true });
      Reflect.set(offer, "prompt", async () => {});
      window.dispatchEvent(offer);
      return offer.defaultPrevented;
    });
  expect(await sendOffer(), "stopped while the card shows").toBe(true);

  await page.locator("#install-close").tap();
  expect(await sendOffer(), "not stopped after the card is closed").toBe(false);
});

/**
 * What: Inside an app's own browser, which cannot install, the card says to open the app in Chrome.
 * How: For each of WhatsApp, Telegram, Facebook, and Instagram, open the app with that app's
 *      name in the browser's user agent; expect the "Open in Chrome" text and no button.
 * Interface: install.InstallHelp.showIfNeeded → IN_APP_BROWSER
 * Specifics: The user agent is changed before the page's code runs.
 */
test("inside an app's own browser, the card says to open in Chrome", async ({ browser }) => {
  for (const app of ["WhatsApp/2.24.1", "Telegram-Android/11.2", "[FBAN/EMA;FBAV/400.0]", "Instagram 300.0"]) {
    const context = await browser.newContext({ userAgent: `Mozilla/5.0 (Linux; Android 14; Pixel 7) ${app}` });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await openApp(page);
    await expect(page.locator("#install-help")).toContainText(OPEN_IN_CHROME);
    await expect(page.locator("#install-button")).toBeHidden();
    await context.close();
  }
});

/**
 * What: In the installed app, opened from the home screen, no card is shown.
 * How: Make the page report the installed ("standalone") display, open the app; expect no card.
 * Interface: main.ts → matchMedia("(display-mode: standalone)") → install.InstallHelp
 * Specifics: The test browser cannot run as an installed app, so matchMedia is changed before the page's code.
 */
test("in the installed app, no card is shown", async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string): MediaQueryList => {
      const answer = real(query);
      if (query !== "(display-mode: standalone)") return answer;
      // A copy of the real answer whose "matches" says true; it is a getter, so it is defined, not assigned.
      const installed: MediaQueryList = Object.create(answer);
      Object.defineProperty(installed, "matches", { value: true });
      return installed;
    };
  });
  await openApp(page);
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#install-help")).toBeHidden();
});

/**
 * What: When the browser refuses storage, the card still works and the app does not break.
 * How: Make localStorage throw on access, open the app; expect the card. Tap Close; expect it
 *      hidden, with no error from the page.
 * Interface: install.browserStorage, install.InstallHelp.onClose and wasClosed
 * Specifics: Some private modes throw on any access to localStorage.
 */
test("refused storage does not break the card", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("storage refused");
      },
    });
  });
  await openApp(page);
  await expect(page.locator("#install-help")).toBeVisible();
  await page.locator("#install-close").tap();
  await expect(page.locator("#install-help")).toBeHidden();
});

/**
 * What: On iPhone, no card yet: its guide comes in plan PR 27, after the Barcelona group trip.
 * How: Open the app on the iPhone; expect the map and no card.
 * Interface: install.InstallHelp.showIfNeeded (Android only)
 */
test("on iPhone, no install card yet", async ({ page }) => {
  await openApp(page);
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#install-help")).toBeHidden();
});
