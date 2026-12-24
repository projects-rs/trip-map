// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of tools/trip-db-tools.ts (DESIGN.md sections 12.1 and 13.4): trip-db's check and its registry. The
// script runs from the top when loaded, so each test writes a small fake trip-db in a new temporary folder,
// runs the script on it, and deletes the folder. Fake trips only; the real trip-db is never touched.
// In Node, with no page: run once, not once per phone.
import { test, expect } from "playwright/test";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

/** The script under test, found from the repository's root, where npm runs the tests. */
const SCRIPT = resolve("tools/trip-db-tools.ts");

/** The one site of the made-up trip. */
const SITE = { id: "museum-a", name: "Museum A", lat: 41.39, lng: 2.17, icon: "museum" };

/** A small, valid, made-up public trip in Spain, with a new uid of its own. */
function trip(id: string, country = "ES"): Record<string, unknown> {
  return {
    formatVersion: "3.0",
    iconSetVersion: "1.0",
    revision: 1,
    id,
    uid: randomUUID(),
    title: `Trip ${id}`,
    place: { country, city: "Testville", timezone: "Europe/Madrid" },
    copyright: "© 2026 The Trip Map authors",
    license: "CC-BY-4.0",
    sites: [SITE],
    legends: [],
  };
}

/** A fake trip-db's files: each path from its top, and its content (text, or an object written as JSON). */
type TripDb = Record<string, unknown>;

/**
 * Runs the script on a fake trip-db, with these arguments after the folder. Gives its exit code, what it
 * printed, and the registry it wrote, if any (to registry.json beside the folder). The argument "PUBLISHED"
 * becomes the path of a published registry with this content (text, or an object written as JSON), beside it.
 */
function runIndex(
  files: TripDb,
  args: string[],
  published?: unknown,
): { code: number | null; output: string; registry: string } {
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
    const publishedFile = join(folder, "published.json");
    if (published !== undefined) {
      writeFileSync(publishedFile, typeof published === "string" ? published : JSON.stringify(published));
    }
    const paths = new Map([
      ["OUT", out],
      ["PUBLISHED", publishedFile],
    ]);
    const realArgs = args.map((arg) => paths.get(arg) ?? arg);
    const result = spawnSync(process.execPath, [SCRIPT, top, ...realArgs], { encoding: "utf8" });
    const registry = existsSync(out) ? readFileSync(out, "utf8") : "";
    return { code: result.status, output: result.stdout + result.stderr, registry };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A good trip-db: a public trip in its place, and a test trip. */
const GOOD_DB: TripDb = {
  "trips/europe/spain/madrid-test.json": trip("madrid-test"),
  "trips/test-trips/haifa-test.json": trip("haifa-test", "IL"),
};

/**
 * What: A good trip-db passes, and "write" gives the registry the app reads, with region and country names.
 * How: Check every trip, then write the registry; expect exit 0, two trips, Spain's in Europe, and the test
 *      trip in "Test trips".
 * Interface: tools/trip-db-tools.ts check | write → registry.json (DESIGN.md section 12.1)
 */
test("a good trip-db passes, and its registry names each trip's place", () => {
  expect(runIndex(GOOD_DB, ["check", "-"]).code).toBe(0);
  const result = runIndex(GOOD_DB, ["write", "OUT", "-"]);
  expect(result.code, result.output).toBe(0);
  const trips: Record<string, unknown>[] = JSON.parse(result.registry).trips;
  expect(trips).toHaveLength(2);
  expect(trips[0]).toMatchObject({ id: "madrid-test", region: "Europe", countryName: "Spain", country: "ES" });
  expect(trips[0]?.["file"]).toBe("trips/europe/spain/madrid-test.json");
  expect(trips[1]).toMatchObject({ id: "haifa-test", region: "Test trips", countryName: "Israel" });
});

/**
 * What: Each kind of misplaced or misnamed trip is refused, with a message that says where it belongs.
 * How: A trip in the wrong country's folder, one named unlike its id, one of a country missing from the
 *      table, and a non-trip file; expect exit 1 and each problem named.
 * Interface: tools/trip-db-tools.ts check → folderAndNameProblems, checkTripFile
 */
test("a trip in the wrong place, or a file that is no trip, is refused", () => {
  const db: TripDb = {
    "trips/asia/israel/wrong-country.json": trip("wrong-country"),
    "trips/test-trips/other-name.json": trip("not-the-name"),
    "trips/europe/nowhere/unknown.json": trip("unknown", "ZZ"),
    "trips/europe/spain/notes.txt": "not a trip",
  };
  const result = runIndex(db, ["check", "-"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain("belongs in trips/europe/spain/wrong-country.json");
  expect(result.output).toContain('its file is not named by its id, "not-the-name"');
  expect(result.output).toContain("is not in tools/countries.ts");
  expect(result.output).toContain("trips/europe/spain/notes.txt: only trip files, .json, belong in trips/");
});

/**
 * What: When trip-db is published, every trip is listed as it is, without the checker: a trip with a question
 *       (Ask) the owner approved at its pull request is listed like any other.
 * How: A good trip and an approved trip with a lookalike link (R6, Ask); "write" exits 0 and lists both.
 * Interface: tools/trip-db-tools.ts write (DESIGN.md section 12.1)
 */
test("publishing lists every trip as it is, without checking it again", () => {
  const db: TripDb = {
    "trips/europe/spain/good.json": trip("good"),
    "trips/europe/spain/approved.json": {
      ...trip("approved"),
      sites: [{ ...SITE, url: "https://book\u0456ng.example/" }],
    },
  };
  const result = runIndex(db, ["write", "OUT", "-"]);
  expect(result.code, result.output).toBe(0);
  const ids: unknown[] = [];
  for (const entry of JSON.parse(result.registry).trips) ids.push(entry.id);
  expect(ids.sort()).toEqual(["approved", "good"]);
});

/**
 * What: On a pull request, only the trips it adds or changes are judged. Only the uid identifies a trip: two
 *       files with the same name, the same id, in different folders pass; a trip with no uid fails.
 * How: A broken old trip and a good new one: checking the new one passes, checking all fails. Two trips with
 *      the same id and different uids in different folders pass; the same with one uid removed fails.
 * Interface: tools/trip-db-tools.ts check - <files> → allTripFiles, addSharedIdProblems (DESIGN.md 12.1)
 */
test("check judges only the named trips; only the uid identifies a trip", () => {
  const db: TripDb = {
    "trips/europe/spain/old.json": { ...trip("old"), copyright: "" },
    "trips/europe/spain/new.json": trip("new"),
  };
  expect(runIndex(db, ["check", "-", "trips/europe/spain/new.json"]).code).toBe(0);
  expect(runIndex(db, ["check", "-"]).code).toBe(1);
  const twice: TripDb = { "trips/europe/spain/same.json": trip("same"), "trips/test-trips/same.json": trip("same") };
  const both = ["check", "-", "trips/europe/spain/same.json", "trips/test-trips/same.json"];
  const sameName = runIndex(twice, both);
  expect(sameName.code, sameName.output).toBe(0);
  const noUid = { ...twice, "trips/test-trips/same.json": { ...trip("same"), uid: undefined } };
  const result = runIndex(noUid, both);
  expect(result.code).toBe(1);
  expect(result.output).toContain("trips/test-trips/same.json: this trip has no uid");
});

/**
 * What: Wrong, empty, and harmful inputs give a clear refusal, never a crash.
 * How: No arguments, an unknown action, a folder with no trips/, a file over 0.5 MB, an empty file, a list
 *      instead of a trip, and a title with markup; expect exit 1 with a message.
 * Interface: tools/trip-db-tools.ts → readArgs, checkTripFile, the checker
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
  const result = runIndex(odd, ["check", "-"]);
  expect(result.code).toBe(1);
  expect(result.output).toContain("huge.json: I1 : This file is too large");
  expect(result.output).toContain("empty.json: I1");
  expect(result.output).toContain("list.json: I1");
  const markup = { "trips/europe/spain/markup.json": { ...trip("markup"), title: "<img src=x onerror=alert(1)>" } };
  const refused = runIndex(markup, ["check", "-"]);
  expect(refused.code).toBe(1);
  expect(refused.output).toMatch(/markup\.json: S\d/);
});

/**
 * What: A file not named by its trip's id, here with a space and a capital, fails the check on a pull
 *       request; publishing does not check it again (the owner's decision).
 * How: A trip file "Odd Name.json" with id "odd": "check" exits 1 and names it; "write" exits 0.
 * Interface: tools/trip-db-tools.ts check and write → folderAndNameProblems
 * Hazard: a badly named file merged into trip-db.
 */
test("a file with an odd name fails the check; publishing does not check it again", () => {
  const db: TripDb = { "trips/test-trips/Odd Name.json": trip("odd") };
  const checked = runIndex(db, ["check", "-"]);
  expect(checked.code).toBe(1);
  expect(checked.output).toContain("trips/test-trips/Odd Name.json: its file is not named by its id");
  const published = runIndex(db, ["write", "OUT", "-"]);
  expect(published.code).toBe(0);
});

/**
 * What: A checker Note (level Note, rule I12) never fails the check, but is shown to the owner, apart from
 *       the problems, when checking (DESIGN.md section 10.2; the owner's decision D3).
 * How: A public trip with a misspelled field, "adress"; "check" exits 0 and prints the note naming I12 and
 *      the field; "write" exits 0 and lists the trip.
 * Interface: tools/trip-db-tools.ts check and write → checkTripFile → tripList (the notes)
 */
test("a checker note never fails the check, but is shown", () => {
  const db: TripDb = { "trips/europe/spain/noted.json": { ...trip("noted"), adress: "Calle Mayor 1" } };
  const checked = runIndex(db, ["check", "-"]);
  expect(checked.code).toBe(0);
  expect(checked.output).toContain("1 note(s), which never stop a trip:");
  expect(checked.output).toMatch(/trips\/europe\/spain\/noted\.json: I12 .*adress/);
  const published = runIndex(db, ["write", "OUT", "-"]);
  expect(published.code).toBe(0);
  expect(published.registry).toContain('"id": "noted"');
});

/** A made-up uid, in the UUID form the checker asks for. */
const UID = "4f1c2a3b-5d6e-4f70-8a9b-0c1d2e3f4a5b";

/** A published registry entry for a made-up trip at this path. */
function published(id: string, file: string, uid?: string): Record<string, unknown> {
  return { id, uid, title: `Trip ${id}`, region: "Europe", countryName: "Spain", file };
}

/**
 * What: A pull request's trips are compared with the published registry: a new trip may not take a published
 *       trip's uid, a changed trip keeps its own, and a moved trip's old entry no longer counts.
 * How: A registry with "old", with a uid, at trips/europe/spain/old.json. A new trip with the same uid fails, on
 *      the new trip; the changed old.json passes with its uid, and fails with another; "old" moved to
 *      old-moved.json passes, as its old file is gone. The trip list holds the published trip and the new one.
 * Interface: tools/trip-db-tools.ts check <published registry> <files> → publishedEntries, addSharedIdProblems
 * Hazard: two trips with one uid, or a trip whose uid changed, which the app would mix up (DESIGN.md 12.1).
 */
test("check compares the new trips' uids with the published registry", () => {
  const registry = { trips: [published("old", "trips/europe/spain/old.json", UID)] };
  const old = { "trips/europe/spain/old.json": { ...trip("old"), uid: UID } };
  const newUid = { "trips/europe/spain/old.json": trip("old") };
  const changedUid = runIndex(newUid, ["check", "PUBLISHED", "trips/europe/spain/old.json"], registry);
  expect(changedUid.code).toBe(1);
  expect(changedUid.output).toContain(`trips/europe/spain/old.json: its uid changed from "${UID}"`);
  const takesUid = { ...old, "trips/europe/spain/other.json": { ...trip("other"), uid: UID } };
  const sameUid = runIndex(takesUid, ["check", "PUBLISHED", "trips/europe/spain/other.json"], registry);
  expect(sameUid.output).toContain(`the same uid "${UID}"`);
  const changed = runIndex(old, ["check", "PUBLISHED", "trips/europe/spain/old.json"], registry);
  expect(changed.code, changed.output).toBe(0);
  const moved = { "trips/europe/spain/old-moved.json": { ...trip("old-moved"), uid: UID } };
  expect(runIndex(moved, ["check", "PUBLISHED", "trips/europe/spain/old-moved.json"], registry).code).toBe(0);
  const added = { ...old, "trips/europe/spain/new.json": trip("new") };
  const list = runIndex(added, ["check", "PUBLISHED", "trips/europe/spain/new.json"], registry);
  expect(list.code, list.output).toBe(0);
  expect(list.output).toContain("The trip list, 2 trips:");
});

/**
 * What: When publishing, "write" updates the published registry with only the merge's trips: a changed trip
 *       replaces its entry, a new one is added, a trip whose file is gone leaves the list. A broken published
 *       registry stops it, so no published trip is dropped.
 * How: A registry with "old" and "gone" (no file); old.json changed to a new title, and new.json added. "write"
 *      with new.json and old.json gives old (new title) and new, not gone. With a broken registry: exit 1, no file.
 * Interface: tools/trip-db-tools.ts write <registry> <published registry> <files> → publishedEntries, write
 * Hazard: a registry that loses published trips, or keeps a deleted one.
 */
test("write updates the published registry with the merge's trips", () => {
  const registry = { trips: [published("old", "trips/europe/spain/old.json", UID), published("gone", "trips/x.json")] };
  const db: TripDb = {
    "trips/europe/spain/old.json": { ...trip("old"), uid: UID, title: "Old, changed" },
    "trips/europe/spain/new.json": trip("new"),
  };
  const files = ["trips/europe/spain/new.json", "trips/europe/spain/old.json"];
  const result = runIndex(db, ["write", "OUT", "PUBLISHED", ...files], registry);
  expect(result.code, result.output).toBe(0);
  const titles = JSON.parse(result.registry).trips.map((entry: { title: string }) => entry.title);
  expect(titles.sort()).toEqual(["Old, changed", "Trip new"].sort());
  const broken = runIndex(db, ["write", "OUT", "PUBLISHED", ...files], "{ cut");
  expect(broken.code).toBe(1);
  expect(broken.registry).toBe("");
});

/**
 * What: A published registry that is missing, too large, not JSON, or holds no list of trips stops the check with
 *       a clear message, never a crash.
 * How: Run "check" with each broken registry; expect exit 1 and the message.
 * Interface: tools/trip-db-tools.ts check → publishedEntries
 * Threat: a broken or tampered download.
 * Hazard: a check that crashes, or misses a shared id.
 */
test("a broken published registry is refused clearly", () => {
  const db: TripDb = { "trips/europe/spain/new.json": trip("new") };
  const args = ["check", "PUBLISHED", "trips/europe/spain/new.json"];
  const broken: [unknown, string][] = [
    [undefined, "the published registry is missing, or not JSON"],
    [" ".repeat(10_000_001), "the published registry is too large"],
    ["{ cut", "the published registry is missing, or not JSON"],
    [[], "holds no list of trips"],
    [{ trips: "none" }, "holds no list of trips"],
  ];
  for (const [registry, message] of broken) {
    const result = runIndex(db, args, registry);
    expect(result.code).toBe(1);
    expect(result.output).toContain(message);
  }
});
