// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of a pin's slices (src/pin-slices.ts, plan PR 10), called directly in Node: the group colors
// of each site in a legend, at most three slices and "+N", grey for no group, and colors or sites a
// trip should not hold.
import { test, expect } from "playwright/test";
import type { Legend } from "../src/format/trip.ts";
import { MAX_SLICES, OTHER_COLOR, pieBackground, pinSlices, siteColors } from "../src/pin-slices.ts";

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
  expect(pinSlices(siteColors(undefined).get("a"))).toEqual({ colors: [OTHER_COLOR], more: 0 });
  expect(pinSlices(siteColors(legend([])).get("a"))).toEqual({ colors: [OTHER_COLOR], more: 0 });

  const colors = siteColors(
    legend([
      ["red; background: url(https://example.invalid/x)", ["a"]],
      ["red", ["b"]],
      ["#12345", ["c"]],
      ["#abcdef", ["d", "d"]],
      ["#abcdef", ["ghost"]],
    ]),
  );
  expect(colors.get("a")).toEqual([OTHER_COLOR]);
  expect(colors.get("b")).toEqual([OTHER_COLOR]);
  expect(colors.get("c")).toEqual([OTHER_COLOR]);
  expect(pinSlices(colors.get("d"))).toEqual({ colors: ["#abcdef", "#abcdef"], more: 0 });
  expect(colors.get("ghost")).toEqual(["#abcdef"]);
  expect(pieBackground(pinSlices(colors.get("a")).colors)).not.toContain("url");
});
