// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the trip list's grouping by place (src/trip-places.ts, plan PR 25), called directly in Node:
// the order of the groups, their counts, and unusual names from the registry.
import { test, expect } from "playwright/test";
import { type ListedTrip, OTHER_PLACES, TEST_TRIPS, groupLabel, groupTrips, tripLabel } from "../src/trip-places.ts";

/** A made-up trip in a region and country. */
function trip(title: string, region: string, country: string): ListedTrip {
  return { title, city: "", region, country, file: `trips/${title}.json` };
}

/**
 * What: Regions are sorted by name, with the test trips and the trips placed nowhere last; each group keeps
 *       its trips in the registry's order, and says how many it holds.
 * How: Five made-up trips in four regions, out of order; group by region; expect the order and the labels.
 * Interface: trip-places.groupTrips, groupLabel
 */
test("groups are sorted, with the test trips and other places last", () => {
  const trips = [
    trip("t1", OTHER_PLACES, ""),
    trip("t2", TEST_TRIPS, ""),
    trip("t3", "Europe", "Spain"),
    trip("t4", "Asia", "Israel"),
    trip("t5", "Europe", "France"),
  ];
  const groups = groupTrips(trips, (each) => each.region);
  const labels: string[] = [];
  for (const group of groups) labels.push(groupLabel(group));
  expect(labels).toEqual(["Asia · 1 trip", "Europe · 2 trips", "Test trips · 1 trip", "Other places · 1 trip"]);
  expect(groups[1]?.trips[0]?.title).toBe("t3");
});

/**
 * What: No trips give no groups; names with accents, right-to-left text, or markup are grouped as plain
 *       names, never changed.
 * How: Group an empty list; then trips in "Türkiye", "ישראל", and "<b>X</b>"; expect three groups with
 *      those exact names, and a trip's label without "()" when it has no city.
 * Interface: trip-places.groupTrips, tripLabel
 * Threat: a registry entry with markup in its country name.
 * Hazard: none here: the text is shown with textContent (src/trip-list.ts); this checks it is kept as given.
 */
test("unusual names are kept as plain names", () => {
  expect(groupTrips([], (each) => each.region)).toEqual([]);
  const trips = [trip("a", "Asia", "Türkiye"), trip("b", "Asia", "ישראל"), trip("c", "Asia", "<b>X</b>")];
  const names: string[] = [];
  for (const group of groupTrips(trips, (each) => each.country)) names.push(group.name);
  expect(names.sort()).toEqual(["<b>X</b>", "Türkiye", "ישראל"].sort());
  expect(tripLabel(trips[0] ?? trip("", "", ""))).toBe("a");
});
