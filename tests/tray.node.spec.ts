// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Bad-input tests of the tray's one calculation, nearestHeight (src/tray.ts, docs/GUI.md section 2):
// where the finger left the handle, even far outside the screen, always gives one of the three heights.
import { test, expect } from "playwright/test";
import { nearestHeight } from "../src/tray.ts";

/** A phone screen's height, in pixels. */
const SCREEN = 800;

/**
 * What: A finger let go near each height gives that height.
 * How: Let go at 90%, 50%, and 12% of the way down the screen; expect small, half, and full.
 * Interface: tray.Tray.onHandleUp → tray.nearestHeight
 */
test("the finger's place gives the nearest height", () => {
  expect(nearestHeight(SCREEN * 0.9, SCREEN)).toBe("small");
  expect(nearestHeight(SCREEN * 0.5, SCREEN)).toBe("half");
  expect(nearestHeight(SCREEN * 0.12, SCREEN)).toBe("full");
});

/**
 * What: Unusual places still give a height, never an error: above or below the screen, or a screen with
 *       no height.
 * How: Let go at -500, 0, the screen's bottom, 5000, NaN, and with a screen 0 pixels high; expect one of
 *      the three heights each time, the nearest one where there is one.
 * Interface: tray.Tray.onHandleUp → tray.nearestHeight
 * Specifics: Pointer events can report a finger outside the screen when the drag goes past its edge.
 */
test("a finger outside the screen still gives a height", () => {
  expect(nearestHeight(-500, SCREEN)).toBe("full");
  expect(nearestHeight(0, SCREEN)).toBe("full");
  expect(nearestHeight(SCREEN, SCREEN)).toBe("small");
  expect(nearestHeight(5000, SCREEN)).toBe("small");
  expect(nearestHeight(Number.NaN, SCREEN)).toBe("small");
  expect(nearestHeight(100, 0)).toBe("small");
});
