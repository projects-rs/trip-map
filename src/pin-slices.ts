// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// What a site's pin shows from the active legend (DESIGN.md section 5.1): the colors of the
// groups it is in, at most three, and how many more there are. Plain functions with no memory,
// kept apart from pins.ts so the Node tests run them without the browser and Leaflet.

import type { Legend } from "./format/trip.ts";

/** The pin of a site in no group of the legend: neutral grey (DESIGN.md section 5.1). */
export const OTHER_COLOR = "#9e9e9e";

/** At most this many slices on a pin; the other groups become "+N" (DESIGN.md section 5.1). */
export const MAX_SLICES = 3;

/** Finds a color the trip format allows: # and six hexadecimal digits (the schema's "color"). */
const COLOR = /^#[0-9A-Fa-f]{6}$/;

/** A pin's look: the colors of its slices, in legend order, and how many groups are left out. */
export type PinSlices = { colors: string[]; more: number };

/**
 * Each site's group colors in a legend, in legend order, walked once for the whole trip: asking
 * every entry for every site would be slow on a trip with many sites and groups. A color the
 * format does not allow (the checker refuses it first) becomes grey, so a trip's text never
 * reaches the page's style.
 */
export function siteColors(legend: Legend | undefined): Map<string, string[]> {
  const colors = new Map<string, string[]>();
  const entries = legend?.entries ?? [];
  for (const entry of entries) {
    const color = COLOR.test(entry.color) ? entry.color : OTHER_COLOR;
    for (const siteId of entry.sites) {
      const list = colors.get(siteId) ?? [];
      list.push(color);
      colors.set(siteId, list);
    }
  }
  return colors;
}

/** A site's slices from its group colors: grey when it is in no group, at most MAX_SLICES, and the rest counted. */
export function pinSlices(colors: string[] | undefined): PinSlices {
  // prettier-ignore
  if ((colors === undefined) || (colors.length === 0)) return { colors: [OTHER_COLOR], more: 0 };
  const shown = colors.slice(0, MAX_SLICES);
  return { colors: shown, more: colors.length - shown.length };
}

/** The CSS background that draws the colors as equal slices of a circle, clockwise from the top. */
export function pieBackground(colors: string[]): string {
  const share = 100 / colors.length;
  const parts: string[] = [];
  for (let i = 0; i < colors.length; i++) {
    parts.push(`${colors[i]} ${share * i}% ${share * (i + 1)}%`);
  }
  return `conic-gradient(${parts.join(", ")})`;
}
