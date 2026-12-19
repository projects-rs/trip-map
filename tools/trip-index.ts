// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks the trips of trip-db and writes its registry, registry.json, the list the app's trip list reads
// (DESIGN.md section 12.1, plan PR 31). trip-db's own workflows run it, from a fixed version of trip-map.
//
//   trips/<region>/<country>/<id>.json   a public trip: the checker's public rules (no Error, no Ask), in
//                                        the folders of its place.country (tools/countries.ts), named by id
//   trips/test-trips/<id>.json           a test trip: the same checks, in no place's folder
//   trips/test-trips/bad/<rule>-….json   a trip broken on purpose: it must give exactly the problem of the
//                                        rule its name starts with (i7-missing-site.json: I7), and nothing
//                                        worse; so the bad trips stay bad, and test the checker
//
// The privacy rules are not part of the check while they are postponed (DESIGN.md section 10.2).
// Two uses (the owner's decision): on a trip-db pull request, "check" with the trips it adds or changes
// reports their problems only, since the others were checked when they were merged, and prints the trip
// list as it will be; when trip-db is published, "write" checks every trip and writes the registry, which
// is never stored in the repository. With any problem it lists them all and writes nothing. Run
// "npm run build" once first: the checker needs the schema's code it builds.
//
// Run with: node tools/trip-index.ts <trip-db folder> check [trip files…]
//           node tools/trip-index.ts <trip-db folder> write <registry file>

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkTrip, MAX_FILE_SIZE, TOO_LARGE, type Problem } from "../src/format/check-trip.ts";
import type { Trip } from "../src/format/trip.ts";
import { COUNTRIES, folderName } from "./countries.ts";

/** The folder of trip-db that holds the trips, at trip-db's top. */
const TRIPS = "trips";

/** The folders of the test trips, and of the bad ones among them. */
const TEST_TRIPS = `${TRIPS}/test-trips/`;
const BAD_TRIPS = `${TEST_TRIPS}bad/`;

/** The region the registry gives every test trip, so the trip list shows them as a group of their own. */
const TEST_REGION = "Test trips";

/** A bad trip's file name: the rule it breaks (i7), then words. */
const BAD_NAME = /^([a-z]+[0-9]+)-[a-z0-9-]+\.json$/;

/** One trip of the registry. The app's trip list needs title and file; the rest tells it where the trip is. */
export type RegistryEntry = {
  id: string;
  uid?: string;
  title: string;
  region: string;
  countryName?: string;
  country?: string;
  city?: string;
  file: string;
  created?: string;
  changed?: string;
};

/** A name in trips/: lowercase letters, digits, and "-", with ".json" for a file, as the app accepts. */
const PLAIN_NAME = /^[a-z0-9-]+(\.json)?$/;

/**
 * Every plain file under a folder, as paths joined by "/" from the folder's parent (trips/…). Anything else
 * is a problem: a link, which could point at a file of the machine that publishes (security review of plan
 * PR 31, finding 1), and a name with other signs, which could forge lines in the check's output.
 */
function filesUnder(top: string, folder: string, problems: string[]): string[] {
  const files: string[] = [];
  for (const item of readdirSync(join(top, folder), { withFileTypes: true })) {
    const path = `${folder}/${item.name}`;
    const isPlain = item.isFile() || item.isDirectory();
    if (!isPlain || !PLAIN_NAME.test(item.name)) {
      problems.push(
        `${JSON.stringify(path)}: only folders and trip files, named with a-z, 0-9, and "-", belong in ${TRIPS}/`,
      );
    } else if (item.isDirectory()) {
      files.push(...filesUnder(top, path, problems));
    } else {
      files.push(path);
    }
  }
  return files;
}

/** The file's name without its folders and its ".json". */
function baseName(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return name.replace(/\.json$/, "");
}

/** The problems of level Error or Ask, each as one line naming its rule. */
function seriousProblems(problems: Problem[]): string[] {
  const lines: string[] = [];
  for (const problem of problems) {
    if (problem.level === "note") continue; // a note never stops a trip
    lines.push(`${problem.rule} ${problem.where}: ${problem.message}`);
  }
  return lines;
}

/** Why a public trip is not in the folders of its country, or not named by its id; [] when it is. */
function placeProblems(path: string, trip: Trip): string[] {
  if (path.startsWith(TEST_TRIPS)) {
    // A test trip is in no place's folder; only its name is checked.
    if (baseName(path) === trip.id) return [];
    return [`its file is not named by its id, "${trip.id}"`];
  }
  const country = COUNTRIES[trip.place.country];
  if (country === undefined) {
    return [`its country, "${trip.place.country}", is not in tools/countries.ts: add it there`];
  }
  const expected = `${TRIPS}/${folderName(country.region)}/${folderName(country.name)}/${trip.id}.json`;
  if (path === expected) return [];
  return [`a trip of ${country.name}, with id "${trip.id}", belongs in ${expected}`];
}

/** The registry's entry for a good trip, read from the checked trip; a test trip's region is TEST_REGION. */
function entryOf(path: string, trip: Trip): RegistryEntry {
  const country = COUNTRIES[trip.place.country];
  const isTest = path.startsWith(TEST_TRIPS);
  const region = isTest ? TEST_REGION : (country?.region ?? "");
  const entry: RegistryEntry = { id: trip.id, uid: trip.uid, title: trip.title, region };
  entry.countryName = country?.name;
  entry.country = trip.place.country;
  entry.city = trip.place.city;
  entry.file = path;
  entry.created = trip.created;
  entry.changed = trip.changed;
  return entry;
}

/** Checks a good trip, public or test; adds its problems, and gives its entry when it has none. */
function checkGood(path: string, text: string, problems: string[]): RegistryEntry | null {
  const result = checkTrip(text, "public");
  const found = seriousProblems(result.problems);
  const trip = result.trip;
  if (trip !== null) found.push(...placeProblems(path, trip));
  for (const line of found) problems.push(`${path}: ${line}`);
  // prettier-ignore
  if ((trip === null) || (found.length > 0)) return null;
  return entryOf(path, trip);
}

/** Checks a bad trip: exactly the problem its name promises, and nothing else of level Error or Ask. */
function checkBad(path: string, text: string, problems: string[]): RegistryEntry | null {
  const name = baseName(path);
  const match = BAD_NAME.exec(`${name}.json`);
  if (match === null) {
    problems.push(`${path}: a bad trip's name starts with the rule it breaks, such as i7-missing-site.json`);
    return null;
  }
  const rule = (match[1] ?? "").toUpperCase();
  const found = checkTrip(text, "public").problems.filter((problem) => problem.level !== "note");
  const others = found.filter((problem) => problem.rule !== rule);
  if (found.length === others.length) problems.push(`${path}: the checker no longer finds ${rule} in it`);
  for (const other of others) problems.push(`${path}: besides ${rule}, also ${other.rule}: ${other.message}`);
  return { id: name, title: `Bad trip: ${name}`, region: TEST_REGION, file: path };
}

/** Checks one file of trips/, by the folder it is in. */
function checkFile(top: string, path: string, problems: string[]): RegistryEntry | null {
  if (!path.endsWith(".json")) {
    problems.push(`${path}: only trip files, .json, belong in ${TRIPS}/`);
    return null;
  }
  if (statSync(join(top, path)).size > MAX_FILE_SIZE) {
    problems.push(`${path}: ${TOO_LARGE.rule} ${TOO_LARGE.message}`); // refused before it is read, as on the phone
    return null;
  }
  const text = readFileSync(join(top, path), "utf8");
  if (path.startsWith(BAD_TRIPS)) return checkBad(path, text, problems);
  return checkGood(path, text, problems);
}

/** Adds a problem for every id or uid two trips share: each names one trip, wherever it is. */
function duplicateProblems(entries: RegistryEntry[], problems: string[]): void {
  const seen = new Map<string, string>();
  for (const entry of entries) {
    const keys = [`id "${entry.id}"`];
    if (entry.uid !== undefined) keys.push(`uid "${entry.uid}"`);
    for (const key of keys) {
      const first = seen.get(key);
      if (first !== undefined) problems.push(`${entry.file}: the same ${key} as ${first}`);
      seen.set(key, entry.file);
    }
  }
}

/** Orders the registry by region, country, then title, so the same trips always give the same file. */
function byPlace(a: RegistryEntry, b: RegistryEntry): number {
  const keyA = `${a.region}\n${a.countryName ?? ""}\n${a.title}`;
  const keyB = `${b.region}\n${b.countryName ?? ""}\n${b.title}`;
  return keyA.localeCompare(keyB, "en");
}

/**
 * Text from trips, made safe to print: control characters other than a line break become "?", so a title
 * cannot change the terminal or add commands to GitHub's log (security review of plan PR 31, finding 4).
 */
function plainText(text: string): string {
  return text.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "?");
}

/** One line per trip of the list, as the app's trip list will group it: region › country › title. */
function listLines(entries: RegistryEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of entries) {
    const place = [entry.region, entry.countryName ?? ""].filter((part) => part !== "").join(" › ");
    lines.push(`  ${place} › ${entry.title}   (${entry.file})`);
  }
  return lines;
}

/** What to do, read from the command line; null when it is not understood. */
type Task = { top: string; write: string | null; checked: string[] | null };

/**
 * Reads the command line: "check" with the trip files a pull request adds or changes (none: every trip), or
 * "write" with the registry's path, which checks every trip.
 */
function taskOf(args: string[]): Task | null {
  const [top, action, ...rest] = args;
  // prettier-ignore
  if ((top === undefined) || !existsSync(join(top, TRIPS))) return null;
  // prettier-ignore
  if ((action === "write") && (rest.length === 1)) return { top, write: rest[0] ?? null, checked: null };
  if (action === "check") return { top, write: null, checked: rest.length === 0 ? null : rest };
  return null;
}

/** Checks the trips; prints the problems of the checked ones and the list; writes the registry if asked. */
function main(args: string[]): number {
  const task = taskOf(args);
  if (task === null) {
    console.error(`Usage: node tools/trip-index.ts <trip-db folder> check [trip files…] | write <registry file>`);
    return 1;
  }
  const all: string[] = [];
  const entries: RegistryEntry[] = [];
  for (const path of filesUnder(task.top, TRIPS, all).sort()) {
    const entry = checkFile(task.top, path, all);
    if (entry !== null) entries.push(entry);
  }
  const checked = task.checked; // null: every trip
  const isNamed = (line: string): boolean => checked?.some((path) => line.startsWith(`${path}:`)) ?? true;
  const problems = all.filter((line) => isNamed(line) || line.startsWith('"')); // a wrong name: always
  duplicateProblems(entries, problems); // always: a new trip may take an old one's id
  entries.sort(byPlace);
  if (problems.length > 0) {
    console.error(plainText(`${problems.length} problem(s):\n${problems.join("\n")}`));
    return 1;
  }
  console.log(plainText(`The trip list, ${entries.length} trips:\n${listLines(entries).join("\n")}`));
  if (task.write !== null) writeFileSync(task.write, `${JSON.stringify({ trips: entries }, null, 2)}\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
