// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Rule I12 (DESIGN.md section 10.2): a field the format does not know is noted, often a misspelling
// such as "adress". It is never refused, so a trip in a newer format (3.1) still opens (section 11.1).
// The known fields are read from the schema itself, so this list can never drift from it.

import type { Trip } from "./trip.ts";
import type { Problem } from "./check-trip.ts";
import schema from "../../schema/trip-3.0.json" with { type: "json" };

/** The fields of each kind of object in the format, from the schema. */
const KNOWN = {
  trip: Object.keys(schema.properties),
  place: Object.keys(schema.$defs.place.properties),
  view: Object.keys(schema.$defs.view.properties),
  area: Object.keys(schema.$defs.area.properties),
  site: Object.keys(schema.$defs.site.properties),
  hours: Object.keys(schema.$defs.hours.oneOf[1]?.properties ?? {}),
  legend: Object.keys(schema.$defs.legend.properties),
  entry: Object.keys(schema.$defs.entry.properties),
};

/** Notes each field of one object that is not in its known list. */
function noteUnknown(value: object, known: string[], owner: string, path: string, problems: Problem[]): void {
  for (const field of Object.keys(value)) {
    if (known.includes(field)) continue;
    const message = `${owner} has a field "${field}" that the app does not use. Is it misspelled?`;
    problems.push({ rule: "I12", level: "note", where: `${path}/${field}`, message });
  }
}

/** Lists every field of the trip that the format does not know, as notes. */
export function unknownFields(trip: Trip): Problem[] {
  const problems: Problem[] = [];
  noteUnknown(trip, KNOWN.trip, "The trip", "", problems);
  noteUnknown(trip.place, KNOWN.place, "The trip's place", "/place", problems);
  if (trip.start !== undefined) noteUnknown(trip.start, KNOWN.view, "The trip's start", "/start", problems);
  if (trip.offlineArea !== undefined) {
    noteUnknown(trip.offlineArea, KNOWN.area, "The trip's offline area", "/offlineArea", problems);
  }
  for (const [s, site] of trip.sites.entries()) {
    const owner = `Site "${site.name}"`;
    noteUnknown(site, KNOWN.site, owner, `/sites/${s}`, problems);
    if (typeof site.hours === "object") noteUnknown(site.hours, KNOWN.hours, owner, `/sites/${s}/hours`, problems);
  }
  for (const [l, legend] of trip.legends.entries()) {
    noteUnknown(legend, KNOWN.legend, `Legend "${legend.name}"`, `/legends/${l}`, problems);
    for (const [e, entry] of legend.entries.entries()) {
      noteUnknown(entry, KNOWN.entry, `Entry "${entry.name}"`, `/legends/${l}/entries/${e}`, problems);
    }
  }
  return problems;
}
