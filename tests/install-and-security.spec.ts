// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of installing the app on the home screen and of the browser security
// policy (DESIGN.md sections 3.1 and 14.3; plan PR 2).
// Fake data only: a fake GPS position and blank map images (DESIGN.md section 13.4).
import { test, expect, type Page } from "playwright/test";

/** A fake position in Haifa, near the test trip's hotel (step 0b). */
const HAIFA = { latitude: 32.8156, longitude: 34.9892, accuracy: 20 };

/** A 1×1 grey PNG image, sent instead of every real map image. */
const BLANK_TILE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4BwAA3gDdx9CV6QAAAABJRU5ErkJggg==",
  "base64",
);

/** Answers every request for a map image with BLANK_TILE, so the tests never load OpenStreetMap's server. */
async function fakeTiles(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
}

/**
 * Records every rule of the security policy the page breaks, in window.policyBreaks.
 * Playwright adds this listener before the page's own code, and the policy does not apply to it.
 */
async function recordPolicyBreaks(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const breaks: string[] = [];
    Reflect.set(window, "policyBreaks", breaks);
    document.addEventListener("securitypolicyviolation", (event) => {
      breaks.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
}

/** The rules of the security policy the page has broken so far. */
async function policyBreaks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const breaks: unknown = Reflect.get(window, "policyBreaks");
    return Array.isArray(breaks) ? breaks.map(String) : [];
  });
}

/** A PNG image's width and height, read from its header (bytes 16 to 23). */
function pngSize(png: Buffer): string {
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

// Every test also fails if the page threw an error the user cannot see, and if the
// page asked for a file of our own site and did not get it (DESIGN.md section 13.9.8).
let pageErrors: string[] = [];
let missingFiles: string[] = [];
test.beforeEach(({ page, baseURL }) => {
  pageErrors = [];
  missingFiles = [];
  // prettier-ignore
  const ours = (url: string): boolean => (baseURL !== undefined) && url.startsWith(baseURL);
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    // prettier-ignore
    if (ours(response.url()) && (response.status() >= 400)) missingFiles.push(`${response.status()} ${response.url()}`);
  });
});
test.afterEach(() => {
  expect(pageErrors, "errors thrown by the page during the test").toEqual([]);
  expect(missingFiles, "files of our site the page asked for and did not get").toEqual([]);
});

/**
 * What: The manifest that lets the phone install the app is served, says what the
 *       design asks, and every icon it lists is a PNG of the size it claims.
 * How: Read manifest.webmanifest from the built site. Expect the name "ZiziTripo",
 *      a full-screen ("standalone") view starting at the app's own folder, and for
 *      each icon a PNG whose real width and height match its "sizes".
 * Interface: the phone's browser → manifest.webmanifest → app-icon/*.png (DESIGN.md section 3.1)
 */
test("the manifest is served and its icons are the sizes it lists", async ({ request }) => {
  const response = await request.get("manifest.webmanifest");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest: unknown = await response.json();
  expect(manifest).toMatchObject({ name: "ZiziTripo", display: "standalone", start_url: "./", scope: "./" });

  const icons: unknown = Reflect.get(Object(manifest), "icons");
  if (!Array.isArray(icons)) throw new Error("the manifest has no icon list");
  expect(icons.length).toBeGreaterThanOrEqual(2);
  for (const icon of icons) {
    const image = await request.get(String(Reflect.get(icon, "src")));
    expect(image.headers()["content-type"]).toBe("image/png");
    expect(pngSize(await image.body())).toBe(Reflect.get(icon, "sizes"));
  }
});

/**
 * What: The page points the phone to the manifest, the iPhone's own icon, and the
 *       app's color, so "Add to Home Screen" installs the app with its icon and name.
 * How: Open the app. Expect a manifest link, an apple-touch-icon that loads as a
 *      180×180 PNG, and the theme color.
 * Interface: index.html → manifest.webmanifest, app-icon/apple-touch-icon.png (DESIGN.md section 3.1)
 * Specifics: Map images are replaced by a blank image.
 */
test("the page links the manifest, the iPhone icon, and the theme color", async ({ page, request }) => {
  await fakeTiles(page);
  await page.goto("index.html");

  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "manifest.webmanifest");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1a73e8");
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const image = await request.get(appleIcon ?? "");
  expect(pngSize(await image.body())).toBe("180x180");
});

/**
 * What: The browser security policy stops code that is not part of the app from
 *       running, even when it is already inside the page.
 * How: Open the app, then plant a script with inline code in the page, as harmful
 *      text that got past every other check would. Expect the code not to run, and
 *      the browser to report the broken "script-src" rule.
 * Interface: index.html's security policy → the browser (DESIGN.md section 14.3, threat 1)
 * Threat: Code injected through outside text (cross-site scripting, XSS).
 * Hazard: The injected code could read the user's location, trips, or keys, or send them away.
 */
test("the security policy blocks a planted script", async ({ page }) => {
  await recordPolicyBreaks(page);
  await fakeTiles(page);
  await page.goto("index.html");

  await page.evaluate(() => {
    const planted = document.createElement("script");
    planted.textContent = "window.plantedCodeRan = true;";
    document.body.append(planted);
  });

  expect(await page.evaluate(() => Reflect.get(window, "plantedCodeRan"))).toBeUndefined();
  await expect.poll(() => policyBreaks(page)).toContainEqual(expect.stringMatching(/^script-src/));
});

/**
 * What: The app itself breaks no rule of its security policy: the map, its images,
 *       Leaflet's styles, and "My location" all work under it.
 * How: Allow location with a fake position, open the app, tap "My location" until
 *      the blue dot shows, and drag the map. Expect no broken rule at all.
 * Interface: index.html's security policy → map.createMap(), location.MyLocation, Leaflet (DESIGN.md section 14.3)
 * Specifics: Fake GPS position; map images are replaced by a blank image.
 */
test("the app breaks no rule of its own security policy", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HAIFA);
  await recordPolicyBreaks(page);
  await fakeTiles(page);
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible(); // with no trip, Trips opens first on "Add trip"
  await page.locator("#tray-trips").tap(); // and its button closes it (plan PR 33)

  await page.locator("#my-location").tap();
  await expect(page.locator(".blue-dot")).toBeVisible();
  const map = await page.locator("#map").boundingBox();
  if (!map) throw new Error("the map is not on the screen");
  await page.mouse.move(map.x + map.width / 2, map.y + map.height / 2);
  await page.mouse.down();
  await page.mouse.move(map.x + map.width / 2 + 80, map.y + map.height / 2 + 40, { steps: 5 });
  await page.mouse.up();

  expect(await policyBreaks(page)).toEqual([]);
});

/** The only places outside our own site the app may contact: OpenStreetMap's map server (DESIGN.md 14.2). */
const ALLOWED_OUTSIDE = ["https://tile.openstreetmap.org/"];

/**
 * What: Nothing leaves the phone except to our own site and the map server: no tracker,
 *       no analytics, no other website, while the map and "My location" are used.
 * How: Record every request the page makes, open the app, tap "My location", and drag
 *      the map. Expect every address to be our site's, the map server's, or inline data.
 * Interface: the whole app → the network (DESIGN.md sections 14.2 and 14.3)
 * Specifics: Fake GPS position; map images are replaced by a blank image, but their requests are still seen.
 * Threat: A tracker, an analytics script, or code that sends data to another website (data leaving the phone).
 * Hazard: The user's location, trips, or habits would reach someone the design never named.
 */
test("nothing leaves the phone except to our site and the map server", async ({ page, context, baseURL }) => {
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    // prettier-ignore
    const isOurs = (baseURL !== undefined) && url.startsWith(baseURL);
    const isInline = url.startsWith("data:") || url.startsWith("blob:");
    const isAllowed = ALLOWED_OUTSIDE.some((place) => url.startsWith(place));
    if (!isOurs && !isInline && !isAllowed) elsewhere.push(url);
  });
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(HAIFA);
  await fakeTiles(page);
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible(); // with no trip, Trips opens first on "Add trip"
  await page.locator("#tray-trips").tap(); // and its button closes it (plan PR 33)

  await page.locator("#my-location").tap();
  await expect(page.locator(".blue-dot")).toBeVisible();
  const map = await page.locator("#map").boundingBox();
  if (!map) throw new Error("the map is not on the screen");
  await page.mouse.move(map.x + map.width / 2, map.y + map.height / 2);
  await page.mouse.down();
  await page.mouse.move(map.x + map.width / 2 - 60, map.y + map.height / 2 - 30, { steps: 5 });
  await page.mouse.up();
  await page.waitForLoadState("networkidle");

  expect(elsewhere, "requests to places the design does not name").toEqual([]);
});
