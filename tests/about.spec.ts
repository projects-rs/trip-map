// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Phone tests of More and Settings and About (docs/GUI.md, screen 13, flow 39; plan PR 38): the version, the
// privacy notice, and the notices list. Fake data only: blank map images, no trip.
import { readFileSync, readdirSync } from "node:fs";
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

/** Opens the app with blank map images and no trip, then opens More → Settings and About. */
async function openAbout(page: Page): Promise<void> {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_TILE }),
  );
  await page.goto("index.html");
  await expect(page.locator("#view-add-trip")).toBeVisible();
  await page.locator("#tray-more").tap();
  await expect(page.locator("#view-more")).toBeVisible();
  await page.locator("#more-about").tap();
  await expect(page.locator("#view-about")).toBeVisible();
}

/**
 * What: More opens its view; Settings and About shows the app's version from package.json, and opens Privacy
 *       and Notices one step further; ‹ goes back one step each time.
 * How: Tap More, then Settings and About; expect "Version <package.json's version>". Open Privacy, tap ‹,
 *      open Notices, tap ‹ twice; expect More again.
 * Interface: UI-10 → tray.Tray; UI-39 → about.connectAbout → app-version.APP_VERSION
 */
test("More opens Settings and About, with the version, Privacy, and Notices", async ({ page }) => {
  await openAbout(page);
  const version: unknown = JSON.parse(readFileSync("package.json", "utf8")).version;
  await expect(page.locator("#about-version")).toHaveText(`Version ${String(version)}`);
  await expect(page.locator("#tray-more")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#about-privacy").tap();
  await expect(page.locator("#view-privacy")).toBeVisible();
  await page.locator("#view-privacy .back").tap();
  await page.locator("#about-notices").tap();
  await expect(page.locator("#view-notices")).toBeVisible();
  await page.locator("#view-notices .back").tap();
  await page.locator("#view-about .back").tap();
  await expect(page.locator("#view-more")).toBeVisible();
});

/**
 * What: The privacy notice names every outside server the page may load from, so a new one cannot be added
 *       to the security policy without telling the user (DESIGN.md section 14.2).
 * How: Read every https:// and wss:// address in the page's security policy; expect each one's host in the privacy text,
 *      and "GitHub Pages" for the app's own address.
 * Interface: index.html's security policy ↔ the privacy notice (#privacy-list)
 * Threat: a new outside service added quietly. Hazard: the user's area or position sent without being told.
 */
test("the privacy notice names every server the security policy allows", async ({ page }) => {
  await openAbout(page);
  await page.locator("#about-privacy").tap();
  const policy = (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")) ?? "";
  const privacy = (await page.locator("#privacy-list").textContent()) ?? "";
  const hosts: string[] = [];
  for (const match of policy.matchAll(/(?:https|wss):\/\/([^\s;'/]+)/g)) hosts.push(match[1] ?? ""); // each outside host
  expect(hosts.length).toBeGreaterThan(0);
  for (const host of hosts) expect(privacy, `the privacy notice names ${host}`).toContain(host);
  expect(privacy).toContain("GitHub Pages");
});

/**
 * What: Notices links every license the build publishes with the app, and each link opens a real file.
 * How: List site/licenses/; expect a link to each file in Notices, and each linked file to load.
 * Interface: tools/assemble-site.ts (site/licenses/) ↔ the notices list (#notices-list)
 */
test("Notices links every published license, and each one loads", async ({ page }) => {
  await openAbout(page);
  await page.locator("#about-notices").tap();
  for (const file of readdirSync("site/licenses")) {
    const link = page.locator(`#notices-list a[href="licenses/${file}"]`);
    await expect(link, `Notices links licenses/${file}`).toHaveCount(1);
    const answer = await page.request.get(`licenses/${file}`);
    expect(answer.ok(), `licenses/${file} loads`).toBe(true);
  }
});
