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
const INTRO = "Install ZiziTripo on your home screen";
const MENU_GUIDE = "tap ⋮ (Chrome's menu), then “Install app” or “Add to Home screen”";
const OPEN_IN_CHROME = "open it in Chrome: tap ⋮ (top right), then “Open in Chrome”";

/** Answers every request for a map image with BLANK_TILE, so the tests never load OpenStreetMap's server. */
async function fakeTiles(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
}

/** The name under which the card keeps when it was closed, as src/install.ts writes it. */
const CLOSED_KEY = "trip-map.install-help-closed";

/** One day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Before the page's code runs, keeps a value under CLOSED_KEY, as an earlier visit would have.
 * @param value  The value, or a number of days ago for "closed then" (as a time).
 */
async function keepClosed(page: Page, value: string | number): Promise<void> {
  const stored = typeof value === "number" ? String(Date.now() - value * DAY_MS) : value;
  await page.addInitScript(([key, kept]) => localStorage.setItem(key, kept), [CLOSED_KEY, stored]);
}

/**
 * Before the page's code runs, makes Chrome's "is this app installed?" answer what
 * window.installedNow says, which a test can change later.
 */
async function fakeInstalledAnswer(page: Page, installed: boolean): Promise<void> {
  await page.addInitScript((first) => {
    Reflect.set(window, "installedNow", first);
    Reflect.set(navigator, "getInstalledRelatedApps", async () =>
      Reflect.get(window, "installedNow") === true ? [{ platform: "webapp" }] : [],
    );
  }, installed);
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
 * What: The first open on Android shows the install card with its button; Close hides it, also after a reload.
 * How: Open the app; expect the card's text and button. Tap Close; expect the card gone.
 *      Open the app again; expect no card.
 * Interface: index.html #install-help → install.InstallHelp → the phone's storage (module: install)
 */
test("the first open shows the install card, and Close hides it", async ({ page }) => {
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
 * How: Open the app (the test browser makes no offer), tap "Install ZiziTripo";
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
 * What: Chrome's install offer, sent before the card shows, is still kept, so the button opens
 *       Chrome's install window.
 * How: Hold back Chrome's "is this app installed?" answer, so the card waits hidden; send an offer
 *      then; expect it stopped. Let the answer come (not installed); expect the card; tap the
 *      button; expect one call to prompt().
 * Interface: Chrome's beforeinstallprompt → install.InstallHelp.onOffer, before check() shows the card
 * Specifics: The bug seen on an Android phone: Chrome sends its offer once, and it came before
 *            the answer, so the button could only show the menu guide.
 */
test("an offer sent before the card shows is still kept", async ({ page }) => {
  await page.addInitScript(() => {
    let answer: (apps: unknown[]) => void = () => {};
    const heldBack = (): Promise<unknown[]> => new Promise((resolve) => (answer = resolve));
    Reflect.set(navigator, "getInstalledRelatedApps", heldBack);
    Reflect.set(window, "answerNotInstalled", () => answer([]));
  });
  await openApp(page);
  const card = page.locator("#install-help");
  await expect(card).toBeHidden();

  const stopped = await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    Reflect.set(window, "promptCalls", 0);
    Reflect.set(offer, "prompt", async () => {
      Reflect.set(window, "promptCalls", Number(Reflect.get(window, "promptCalls")) + 1);
    });
    window.dispatchEvent(offer);
    return offer.defaultPrevented;
  });
  expect(stopped, "the early offer is kept for the card").toBe(true);

  await page.evaluate(() => Reflect.apply(Reflect.get(window, "answerNotInstalled"), window, []));
  await expect(card).toBeVisible();
  await page.locator("#install-button").tap();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "promptCalls"))).toBe(1);
});

/**
 * What: Chrome's own install banner is stopped only while our card shows: after the card is
 *       closed, Chrome may still offer its banner.
 * How: Open the app and send an offer; expect it stopped (defaultPrevented). Close the card,
 *      send another offer; expect it not stopped.
 * Interface: Chrome's beforeinstallprompt → install.InstallHelp.onOffer → preventDefault
 * Specifics: Plan PR 5's security review: a closed card must not hide Chrome's banner for good.
 */
test("Chrome's own banner is stopped only while the card is wanted", async ({ page }) => {
  await openApp(page);
  const sendOffer = (): Promise<boolean> =>
    page.evaluate(() => {
      const offer = new Event("beforeinstallprompt", { cancelable: true });
      Reflect.set(offer, "prompt", async () => {});
      window.dispatchEvent(offer);
      return offer.defaultPrevented;
    });
  expect(await sendOffer(), "stopped while the card is wanted").toBe(true);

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

/**
 * What: ✕ hides the card for 7 days, then the card comes back; an old "yes" from version 0.3.0
 *       counts as not closed.
 * How: Open the app as if ✕ was tapped 1 day ago; expect no card. As if 8 days ago; expect the card.
 *      With the old value "yes", and with an unreadable value; expect the card.
 * Interface: install.InstallHelp.wasClosedRecently → the phone's storage
 * Specifics: The kept value is planted before the page's code runs.
 */
test("Close hides the card for 7 days, then it comes back", async ({ browser }) => {
  const cases: { kept: string | number; shown: boolean }[] = [
    { kept: 1, shown: false },
    { kept: 8, shown: true },
    { kept: "yes", shown: true },
    { kept: "not a time", shown: true },
  ];
  for (const { kept, shown } of cases) {
    const context = await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7)" });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await keepClosed(page, kept);
    await openApp(page);
    await expect(page.locator("#map")).toBeVisible();
    if (shown) await expect(page.locator("#install-help"), `kept ${kept}`).toBeVisible();
    else await expect(page.locator("#install-help"), `kept ${kept}`).toBeHidden();
    await context.close();
  }
});

/**
 * What: Installing forgets ✕, so removing the app later gives a fresh start.
 * How: Open the app as if ✕ was tapped 1 day ago; send "appinstalled"; expect nothing kept any more.
 * Interface: Chrome's appinstalled → install.InstallHelp.onInstalled → the phone's storage
 */
test("installing forgets Close", async ({ page }) => {
  await keepClosed(page, 1);
  await openApp(page);
  await expect(page.locator("#install-help")).toBeHidden();

  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  const kept = await page.evaluate((key) => localStorage.getItem(key), CLOSED_KEY);
  expect(kept).toBeNull();
});

/**
 * What: When Chrome reports the app installed, a browser tab shows no card; once the app is
 *       removed and the user comes back to the tab, the card appears again.
 * How: Make Chrome answer "installed", open the app; expect no card. Change the answer to
 *      "not installed" and send "visibilitychange"; expect the card.
 * Interface: install.isInstalledOnPhone → navigator.getInstalledRelatedApps; install.InstallHelp.onVisible
 * Specifics: Chrome's answer is planted: a test browser has no installed app.
 */
test("installed, then removed: the card comes back on returning to the tab", async ({ page }) => {
  await fakeInstalledAnswer(page, true);
  await openApp(page);
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#install-help")).toBeHidden();

  await page.evaluate(() => {
    Reflect.set(window, "installedNow", false);
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("#install-help")).toBeVisible();
});
