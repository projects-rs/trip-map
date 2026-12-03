// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks that the two descriptions of the trip format agree (DESIGN.md sections 10 and 11.1):
// the schema, schema/trip-<FORMAT_VERSION>.json, and the example trip in DESIGN.md section 10.
//
// The checking itself is done by Ajv, the standard JSON Schema checker, used here as a test tool only
// (it never reaches the phone). It reads the schema once, checks every rule in it, and lists each problem
// with where it is in the trip, such as "/sites/0/lat must be <= 90".
// The tests only read the repository's files.
import { test, expect } from "playwright/test";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { FORMAT_VERSION } from "../src/format/trip.ts";

/** A JSON dictionary: text keys, values of any kind. */
type Dictionary = Record<string, unknown>;

/** The schema of the current format, such as schema/trip-3.0.json. */
const SCHEMA_FILE = `schema/trip-${FORMAT_VERSION}.json`;

/**
 * The checker Ajv builds from the schema. allErrors: list every problem, not only the first.
 * Ajv is given no way to load other schemas, so it reads nothing outside this file; it also stops here,
 * at start-up, if the schema itself is broken (a "$ref" to a rule that does not exist).
 */
const checkTrip = new Ajv2020({ allErrors: true }).compile(JSON.parse(readFileSync(SCHEMA_FILE, "utf8")));

/** Every problem of a trip, such as "/sites/0/lat must be <= 90"; an empty list when it follows the schema. */
function problemsOf(trip: unknown): string[] {
  if (checkTrip(trip)) return [];
  const problems: string[] = [];
  for (const error of checkTrip.errors ?? []) {
    problems.push(`${error.instancePath} ${error.message ?? ""}`);
  }
  return problems;
}

/** The example trip in DESIGN.md section 10: the first ```json block after the section's heading. */
function designExample(): Dictionary {
  const design = readFileSync("docs/DESIGN.md", "utf8");
  const section = design.slice(design.indexOf("## 10. Trip file format"));
  // A ```json block: its text, between the opening line and the closing ```.
  const found = /```json\r?\n([\s\S]*?)\r?\n```/.exec(section);
  if (found === null) throw new Error("DESIGN.md section 10 has no JSON example");
  return JSON.parse(found[1] ?? "");
}

/**
 * What: The example trip in DESIGN.md section 10 follows the schema, and is in the current format.
 * How: Read the example from DESIGN.md and check it with Ajv; expect no problem.
 * Interface: DESIGN.md section 10 ↔ the current schema
 */
test("the design's example trip follows the schema", () => {
  const example = designExample();
  expect(example["formatVersion"]).toBe(FORMAT_VERSION);
  expect(problemsOf(example)).toEqual([]);
});

/**
 * What: Broken trips are caught, so the test above proves something.
 * How: Break the example in one way at a time: legends with the old "groups", no place, a color "red",
 *      an http link, latitude 141, latitude as text, a phone "call me", an e-mail that is not an address, an e-mail with a hidden text ("?body="), which the old, looser pattern let through,
 *      the same site twice in an entry; expect at least one problem each.
 * Interface: the current schema
 */
test("broken trips are caught", () => {
  const site = { id: "x", name: "X", lat: 1, lng: 1, icon: "museum" };
  const broken: ((trip: Dictionary) => void)[] = [
    (trip) => (trip["legends"] = [{ id: "day", name: "Day", groups: [] }]),
    (trip) => delete trip["place"],
    (trip) => (trip["legends"] = [{ id: "d", name: "D", entries: [{ id: "a", name: "A", color: "red", sites: [] }] }]),
    (trip) => (trip["sites"] = [{ ...site, url: "http://x.com" }]),
    (trip) => (trip["sites"] = [{ ...site, lat: 141 }]),
    (trip) => (trip["sites"] = [{ ...site, lat: "41" }]),
    (trip) => (trip["sites"] = [{ ...site, phone: "call me" }]),
    (trip) => (trip["sites"] = [{ ...site, email: "not an address" }]),
    (trip) => (trip["sites"] = [{ ...site, email: "info@museum.com?body=Send%20your%20passport&x=.com" }]),
    (trip) =>
      (trip["legends"] = [
        { id: "d", name: "D", entries: [{ id: "a", name: "A", color: "#112233", sites: ["x", "x"] }] },
      ]),
  ];
  for (const breakIt of broken) {
    const trip = designExample();
    breakIt(trip);
    expect(problemsOf(trip).length, breakIt.toString()).toBeGreaterThan(0);
  }
});
