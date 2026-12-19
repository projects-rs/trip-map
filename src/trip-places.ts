// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Groups the trip list's trips by place (docs/GUI.md screen 4, DESIGN.md section 12.1, plan PR 25): by
// region, then by country, with how many trips each holds. Only places that have trips appear, since the
// groups are made from the trips themselves. A calculation with no memory, so plain functions.

/** One trip of the list: what its row shows, where it is, and its file in trip-db. */
export type ListedTrip = { title: string; city: string; region: string; country: string; file: string };

/** A group of the list, a region or a country, and its trips. */
export type PlaceGroup = { name: string; trips: ListedTrip[] };

/** The region of a trip the registry places nowhere, such as one from an older registry. */
export const OTHER_PLACES = "Other places";

/** The region trip-db's registry gives its test trips (tools/trip-index.ts in plan PR 31). */
export const TEST_TRIPS = "Test trips";

/**
 * Whether a region's trips are shown at once, with no level of countries: the test trips and the trips
 * placed nowhere are not a place, so a country level would add a tap and say nothing.
 */
export function hasNoCountries(region: string): boolean {
  // prettier-ignore
  return (region === TEST_TRIPS) || (region === OTHER_PLACES);
}

/**
 * The trips grouped by a name each gives (its region, or its country), in the order of the names, with
 * the test trips and the trips placed nowhere last. Each group keeps its trips in the registry's order.
 */
export function groupTrips(trips: ListedTrip[], nameOf: (trip: ListedTrip) => string): PlaceGroup[] {
  const groups = new Map<string, ListedTrip[]>();
  for (const trip of trips) {
    const name = nameOf(trip);
    const group = groups.get(name) ?? [];
    group.push(trip);
    groups.set(name, group);
  }
  const result: PlaceGroup[] = [];
  for (const [name, groupTrips] of groups) result.push({ name, trips: groupTrips });
  result.sort(byName);
  return result;
}

/** A group's place in the order: every place first, then the test trips, then the trips placed nowhere. */
function rank(name: string): number {
  if (name === TEST_TRIPS) return 1;
  if (name === OTHER_PLACES) return 2;
  return 0;
}

/** Orders groups by rank, then by name. */
function byName(a: PlaceGroup, b: PlaceGroup): number {
  const difference = rank(a.name) - rank(b.name);
  if (difference !== 0) return difference;
  return a.name.localeCompare(b.name, "en");
}

/** A group's row: its name and how many trips it holds. */
export function groupLabel(group: PlaceGroup): string {
  const count = group.trips.length;
  return `${group.name} · ${count} ${count === 1 ? "trip" : "trips"}`;
}

/** A trip's row: its title, and its city when it has one. */
export function tripLabel(trip: ListedTrip): string {
  return trip.city === "" ? trip.title : `${trip.title} (${trip.city})`;
}
