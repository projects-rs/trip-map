// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of tools/trip-index.ts (DESIGN.md sections 12.1 and 13.4): trip-db's check and its registry. The
// script runs from the top when loaded, so each test writes a small fake trip-db in a new temporary folder,
// runs the script on it, and deletes the folder. Fake trips only; the real trip-db is never touched.
// In Node, with no page: run once, not once per phone.
import { test, expect } from "playwright/test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

/** The script under test, found from the repository's root, where npm runs the tests. */
const SCRIPT = resolve("tools/trip-index.ts");

/** A small, valid, made-up public trip in Spain. */
function trip(id: string, country = "ES"): Record<string, unknown> {
  return {
    formatVersion: "3.0",
    iconSetVersion: "1.0",
    revision: 1,
    id,
    title: `Trip ${id}`,
    place: { country, city: "Testville", timezone: "Europe/Madrid" },
    copyright: "© 2026 The Trip Map authors",
    license: "CC-BY-4.0",
    sites: [{ id: "museum-a", name: "Museum A", lat: 41.39, lng: 2.17, icon: "museum" }],
    legends: [],
  };
}

/** A fake trip-db's files: each path from its top, and its content (text, or an object written as JSON). */
type TripDb = Record<string, unknown>;

/**
 * Runs the script on a fake trip-db, with these arguments after the folder. Gives its exit code, what it
 * printed, and the registry it wrote, if any (to registry.json beside the folder).
 */
function runIndex(files: TripDb, args: string[]): { code: number | null; output: string; registry: string } {
  const folder = mkdtempSync(join(tmpdir(), "trip-map-index-"));
  try {
    const top = join(folder, "trip-db");
    for (const [name, content] of Object.entries(files)) {
      const path = join(top, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content));
    }
    mkdirSync(join(top, "trips"), { recursive: true });
    const out = join(folder, "registry.json");
    const realArgs = args.map((arg) => (arg === "OUT" ? out : arg));
    const result = spawnSync(process.execPath, [SCRIPT, top, ...realArgs], { encoding: "utf8" });
    const registry = existsSync(out) ? readFileSync(out, "utf8") : "";
    return { code: result.status, output: result.stdout + result.stderr, registry };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A good trip-db: a public trip in its place, a test trip, and a bad test trip that is bad as its name says. */
const GOOD_DB: TripDb = {
  "trips/europe/spain/madrid-test.json": trip("madrid-test"),
  "trips/test-trips/haifa-test.json": trip("haifa-test", "IL"),
  "trips/test-trips/bad/i1-cut-off.json": JSON.stringify(trip("cut-off")).slice(0, 80),
};

/**
 * What: A good trip-db passes, and "write" gives the registry the app reads, with region and country names.
 * How: Check every trip, then write the registry; expect exit 0, three trips, Spain's in Europe, the test
 *      trips in "Test trips", and the bad trip titled as one.
 * Interface: tools/trip-index.ts check | write → registry.json (DESIGN.md section 12.1)
 */
test("a good trip-db passes, and its registry names each trip's place", () => {
  expect(runIndex(GOOD_DB, ["check"]).code).toBe(0);
  const result = runIndex(GOOD_DB, ["write", "OUT"]);
  expect(result.code, result.output).toBe(0);
  const trips: Record<string, unknown>[] = JSON.parse(result.registry).trips;
  expect(trips).toHaveLength(3);
  expect(trips[0]).toMatchObject({ id: "madrid-test", region: "Europe", countryName: "Spain", country: "ES" });
  expect(trips[0]?.["file"]).toBe("trips/europe/spain/madrid-test.json");
  expect(trips[1]).toMatchObject({ id: "i1-cut-off", title: "Bad trip: i1-cut-off", region: "Test trips" });
  expect(trips[2]).toMatchObject({ id: "haifa-test", region: "Test trips", countryName: "Israel" });
});

/**
 * What: Each kind of misplaced or misnamed trip is refused, with a message that says where it belongs.
 * How: A trip in the wrong country's folder, one named unlike its id, one of a country missing from the
 *      table, and a non-trip file; expect exit 1, each problem named, and no registry written.
 * Interface: tools/trip-index.ts write → placeProblems, checkFile
 */
test("a trip in the wrong place, or a file that is no trip, is refused", () => {
  const db: TripDb = {
    "trips/asia/israel/wrong-country.json": trip("wrong-country"),
    "trips/test-trips/other-name.json": trip("not-the-name"),
    "trips/europe/nowhere/unknown.json": trip("unknown", "ZZ"),
    "trips/europe/spain/notes.txt": "not a trip",
  };
  const result = runIndex(db, ["write", "OUT"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain("belongs in trips/europe/spain/wrong-country.json");
  expect(result.output).toContain('its file is not named by its id, "not-the-name"');
  expect(result.output).toContain("is not in tools/countries.ts");
  expect(result.output).toContain('"trips/europe/spain/notes.txt": only folders and trip files');
  expect(result.registry).toBe("");
});

/**
 * What: A bad test trip must stay bad exactly as its name says.
 * How: A bad trip that is in fact good, one with a second mistake, and one whose name has no rule;
 *      expect each named.
 * Interface: tools/trip-index.ts check → checkBad
 */
test("a bad test trip that is not bad as its name says is refused", () => {
  const db: TripDb = {
    "trips/test-trips/bad/i7-missing-site.json": trip("fixed"),
    "trips/test-trips/bad/r6-link.json": { ...trip("two"), copyright: "" },
    "trips/test-trips/bad/no-rule.json": trip("no-rule"),
  };
  const result = runIndex(db, ["check"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain("the checker no longer finds I7");
  expect(result.output).toContain("no longer finds R6");
  expect(result.output).toContain("besides R6, also I10");
  expect(result.output).toContain("a bad trip's name starts with the rule it breaks");
});

/**
 * What: On a pull request, only the trips it adds or changes are judged; an id used twice is always found.
 * How: A broken old trip and a good new one: checking the new one passes, checking all fails. Two trips
 *      with the same id in different folders fail even when only one is checked.
 * Interface: tools/trip-index.ts check <files> → main, duplicateProblems
 */
test("check judges only the named trips, and always finds an id used twice", () => {
  const db: TripDb = {
    "trips/europe/spain/old.json": { ...trip("old"), copyright: "" },
    "trips/europe/spain/new.json": trip("new"),
  };
  expect(runIndex(db, ["check", "trips/europe/spain/new.json"]).code).toBe(0);
  expect(runIndex(db, ["check"]).code).toBe(1);
  const twice: TripDb = { "trips/europe/spain/same.json": trip("same"), "trips/test-trips/same.json": trip("same") };
  const result = runIndex(twice, ["check", "trips/europe/spain/same.json"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain('the same id "same"');
});

/**
 * What: Wrong, empty, and harmful inputs give a clear refusal, never a crash.
 * How: No arguments, an unknown action, a folder with no trips/, a file over 0.5 MB, an empty file, a list
 *      instead of a trip, and a title with markup; expect exit 1 with a message, and no registry.
 * Interface: tools/trip-index.ts → taskOf, checkFile, the checker
 * Threat: a trip file made to crash the check, or to put markup into the trip list.
 * Hazard: a broken check lets a bad trip through, or a published list carries markup.
 */
test("wrong, empty, and harmful inputs are refused clearly", () => {
  expect(spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" }).stderr).toContain("Usage:");
  expect(runIndex(GOOD_DB, ["publish"]).output).toContain("Usage:");
  const noTrips = spawnSync(process.execPath, [SCRIPT, tmpdir() + "/no-such-trip-db", "check"], { encoding: "utf8" });
  expect(noTrips.status).toBe(1);
  const odd: TripDb = {
    "trips/europe/spain/huge.json": " ".repeat(500_001),
    "trips/europe/spain/empty.json": "",
    "trips/europe/spain/list.json": "[]",
  };
  const result = runIndex(odd, ["check"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain("huge.json: I1 This file is too large");
  expect(result.output).toContain("empty.json: I1");
  expect(result.output).toContain("list.json: I1");
  const markup = { "trips/europe/spain/markup.json": { ...trip("markup"), title: "<img src=x onerror=alert(1)>" } };
  const refused = runIndex(markup, ["write", "OUT"]);
  expect(refused.code).toBe(1);
  expect(refused.output).toMatch(/markup\.json: S\d/);
  expect(refused.registry).toBe("");
});

/**
 * What: A link in trips/, and a file name with other signs, are refused, so a link cannot bring a file of
 *       the publishing machine onto the site.
 * How: A link named like a bad trip, pointing at a file outside trips/; a trip file named with a space and
 *      a capital; expect exit 1 and both named, and no registry.
 * Interface: tools/trip-index.ts write → filesUnder
 * Specifics: Skipped where this computer does not allow making links (Windows without developer mode).
 * Threat: a symbolic link in a pull request (security review of plan PR 31, finding 1).
 * Hazard: a secret of the publishing machine published on the public site.
 */
test("a link, or a file with an odd name, is refused", () => {
  const folder = mkdtempSync(join(tmpdir(), "trip-map-link-"));
  let canLink = true;
  try {
    writeFileSync(join(folder, "secret.txt"), "not a trip");
    symlinkSync(join(folder, "secret.txt"), join(folder, "probe"));
  } catch {
    canLink = false; // no right to make links here: the test cannot run, so it is skipped below
  }
  rmSync(folder, { recursive: true, force: true });
  test.skip(!canLink, "this computer does not allow making links");
  const db: TripDb = { "trips/test-trips/Odd Name.json": trip("odd") };
  const result = runIndexWithLink(db, "trips/test-trips/bad/i1-link.json");
  expect(result.code).toBe(1);
  expect(result.output).toContain('"trips/test-trips/bad/i1-link.json": only folders and trip files');
  expect(result.output).toContain('"trips/test-trips/Odd Name.json": only folders and trip files');
  expect(result.registry).toBe("");
});

/** Like runIndex with "write", with also a link at this path, pointing at a file outside trips/. */
function runIndexWithLink(files: TripDb, link: string): { code: number | null; output: string; registry: string } {
  const folder = mkdtempSync(join(tmpdir(), "trip-map-index-"));
  try {
    const top = join(folder, "trip-db");
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(top, name)), { recursive: true });
      writeFileSync(join(top, name), typeof content === "string" ? content : JSON.stringify(content));
    }
    writeFileSync(join(folder, "secret.txt"), "a secret of the machine");
    mkdirSync(dirname(join(top, link)), { recursive: true });
    symlinkSync(join(folder, "secret.txt"), join(top, link));
    const out = join(folder, "registry.json");
    const result = spawnSync(process.execPath, [SCRIPT, top, "write", out], { encoding: "utf8" });
    const registry = existsSync(out) ? readFileSync(out, "utf8") : "";
    return { code: result.status, output: result.stdout + result.stderr, registry };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
