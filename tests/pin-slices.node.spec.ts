// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of a pin's slices (src/pin-slices.ts, plans PR 10 and 11), called directly in Node: the group
// colors of each site in a legend, at most three slices and "+N", grey for no group, which pins hidden
// groups leave out, and colors or sites a trip should not hold.
import { test, expect } from "playwright/test";
import type { Legend } from "../src/format/trip.ts";
import {
  MAX_SLICES,
  OTHER_COLOR,
  OTHER_ID,
  entryColor,
  pieBackground,
  pinSlices,
  siteColors,
  sitePin,
} from "../src/pin-slices.ts";

/** No group hidden. */
const NONE: ReadonlySet<string> = new Set<string>();

/** A made-up legend: each entry is [color, the sites it lists]. */
function legend(entries: [string, string[]][]): Legend {
  const list: Legend["entries"] = [];
  for (const [color, sites] of entries) {
    list.push({ id: `e${list.length}`, name: `Entry ${list.length}`, color, sites });
  }
  return { id: "kind", name: "Kind", entries: list };
}

/**
 * What: Each site gets its groups' colors in legend order; up to three slices, and the rest counted as "+N";
 *       a site in no group gets one grey slice.
 * How: A legend of five entries: site "a" in one, "b" in two, "c" in all five; expect their slices; and "d",
 *      in none, grey.
 * Interface: pin-slices.siteColors, pinSlices
 */
test("slices follow the legend, at most three, then +N; no group is grey", () => {
  const colors = siteColors(
    legend([
      ["#111111", ["a", "b", "c"]],
      ["#222222", ["b", "c"]],
      ["#333333", ["c"]],
      ["#444444", ["c"]],
      ["#555555", ["c"]],
    ]),
    NONE,
  );
  expect(pinSlices(colors.get("a"))).toEqual({ colors: ["#111111"], more: 0 });
  expect(pinSlices(colors.get("b"))).toEqual({ colors: ["#111111", "#222222"], more: 0 });
  expect(pinSlices(colors.get("c"))).toEqual({ colors: ["#111111", "#222222", "#333333"], more: 2 });
  expect(pinSlices(colors.get("c")).colors).toHaveLength(MAX_SLICES);
  expect(pinSlices(colors.get("d"))).toEqual({ colors: [OTHER_COLOR], more: 0 });
});

/**
 * What: The slices are drawn as equal parts of a circle: one color fills it, three share it in thirds.
 * How: Draw one color, then three; expect the conic-gradient text.
 * Interface: pin-slices.pieBackground
 */
test("slices are equal parts of the circle", () => {
  expect(pieBackground(["#111111"])).toBe("conic-gradient(#111111 0% 100%)");
  const thirds = pieBackground(["#111111", "#222222", "#333333"]);
  expect(thirds).toMatch(
    /^conic-gradient\(#111111 0% 33\.3+\d*%, #222222 33\.3+\d*% 66\.6+\d*%, #333333 66\.6+\d*% 100%\)$/,
  );
});

/**
 * What: A trip with no legend, an empty legend, a color the format does not allow, a site listed twice in
 *       one entry, or an entry naming a site that does not exist never breaks the pins, and no text from
 *       the trip reaches the page's style.
 * How: No legend and an empty one give grey; a color with CSS in it ("red; background: url(x)") and a
 *      named color become grey; a site listed twice counts twice; an unknown site is kept apart.
 * Interface: pin-slices.siteColors, pinSlices
 * Threat: CSS injection: a trip's color text written into the pin's style (CWE-79 family).
 * Hazard: A crafted color could load an outside image (tracking the user) or hide the map.
 */
test("bad legends give grey pins, and never reach the style", () => {
  expect(pinSlices(siteColors(undefined, NONE).get("a"))).toEqual({ colors: [OTHER_COLOR], more: 0 });
  expect(pinSlices(siteColors(legend([]), NONE).get("a"))).toEqual({ colors: [OTHER_COLOR], more: 0 });

  const colors = siteColors(
    legend([
      ["red; background: url(https://example.invalid/x)", ["a"]],
      ["red", ["b"]],
      ["#12345", ["c"]],
      ["#abcdef", ["d", "d"]],
      ["#abcdef", ["ghost"]],
    ]),
    NONE,
  );
  expect(colors.get("a")).toEqual([OTHER_COLOR]);
  expect(colors.get("b")).toEqual([OTHER_COLOR]);
  expect(colors.get("c")).toEqual([OTHER_COLOR]);
  expect(pinSlices(colors.get("d"))).toEqual({ colors: ["#abcdef", "#abcdef"], more: 0 });
  expect(colors.get("ghost")).toEqual(["#abcdef"]);
  expect(pieBackground(pinSlices(colors.get("a")).colors)).not.toContain("url");
});

/**
 * What: Hidden groups leave a pin's slices; a site stays while any of its groups is shown; a site whose groups
 *       are all hidden has no pin; a site in no group shows grey until "Other" is hidden.
 * How: Site "a" in entries e0 and e1, "b" only in e1, "c" in none. Hide e1: "a" keeps e0's slice, "b" is
 *      gone, "c" is grey. Hide "Other" too: "c" is gone. Hide an id the legend does not have: nothing changes.
 * Interface: pin-slices.siteColors, sitePin (docs/GUI.md, screen 1, UI-03)
 */
test("hidden groups leave the pins; a site stays while one of its groups is shown", () => {
  const twoGroups = legend([
    ["#111111", ["a"]],
    ["#222222", ["a", "b"]],
  ]);
  const someHidden = new Set(["e1"]);
  const colors = siteColors(twoGroups, someHidden);
  expect(sitePin(colors.get("a"), someHidden)).toEqual({ colors: ["#111111"], more: 0 });
  expect(sitePin(colors.get("b"), someHidden)).toBeNull();
  expect(sitePin(colors.get("c"), someHidden)).toEqual({ colors: [OTHER_COLOR], more: 0 });

  const otherHidden = new Set(["e1", OTHER_ID]);
  expect(sitePin(siteColors(twoGroups, otherHidden).get("c"), otherHidden)).toBeNull();

  const unknownHidden = new Set(["no-such-entry", ""]);
  const unchanged = siteColors(twoGroups, unknownHidden);
  expect(sitePin(unchanged.get("a"), unknownHidden)).toEqual({ colors: ["#111111", "#222222"], more: 0 });
  expect(sitePin(unchanged.get("b"), unknownHidden)).toEqual({ colors: ["#222222"], more: 0 });
});

/**
 * What: A chip's color dot gets only a color the format allows; anything else becomes grey.
 * How: Give a good color, CSS text, a named color, and an empty text; expect the good one kept, grey for
 *      the rest.
 * Interface: pin-slices.entryColor (used by legend.ts for the chips and the Legend view)
 * Threat: CSS injection through an entry's color written into the dot's style (CWE-79 family).
 * Hazard: A crafted color could load an outside image (tracking the user) or cover the screen.
 */
test("a chip's color is only a color the format allows", () => {
  expect(entryColor("#A1b2C3")).toBe("#A1b2C3");
  expect(entryColor("red; background: url(https://example.invalid/x)")).toBe(OTHER_COLOR);
  expect(entryColor("red")).toBe(OTHER_COLOR);
  expect(entryColor("")).toBe(OTHER_COLOR);
});
