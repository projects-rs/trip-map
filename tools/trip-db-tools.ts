// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks the trips of trip-db and writes its registry, registry.json, the list the app's trip list reads
// (DESIGN.md section 12.1, plan PR 31). trip-db's own workflows run it, from a fixed version of trip-map.
//
//   trips/<region>/<country>/<id>.json   a public trip: the checker's public rules (no Error, no Ask), in
//                                        the folders of its place.country (tools/countries.ts), named by id
//   trips/test-trips/<id>.json           a test trip: the same checks, in no place's folder
//
// Trips broken on purpose are not kept here: the checker's unit tests hold them (tests/check-trip.node.spec.ts).
//
// The privacy rules are not part of the check while they are postponed (DESIGN.md section 10.2).
// Two uses (the owner's decision): on a trip-db pull request, "check" reads and judges only the trips it adds
// or changes, since the others were checked when they were merged; it compares their ids with the registry
// trip-db's website holds, which the workflow downloads, and prints the trip list as it will be; with any
// problem it lists them all. When trip-db is published, "write" updates the published registry with only the
// trips the merge added or changed, and drops a trip whose file is gone; with no published registry, "-", it
// builds it from every trip, which trip-db's workflow also does when the published registry cannot be read. The
// registry is never stored in the repository. A trip passed the check and the
// owner's approval at its pull request, which is enough (the owner's decision), so a problem found then is only
// a warning, and a trip with an Error, which the checker cannot read, is left out of the list; nothing stops
// it. Run "npm run build" once first: the checker needs the schema's code it builds.
//
// Run with: node tools/trip-db-tools.ts <trip-db folder> check <published registry, or -> [trip files…]
//           node tools/trip-db-tools.ts <trip-db folder> write <registry file> <published registry, or -> [trip files…]

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { checkTrip } from "../src/format/check-trip.ts";
import type { Trip } from "../src/format/trip.ts";
import { COUNTRIES, folderName } from "./countries.ts";

/** The folder of trip-db that holds the trips, at trip-db's top. */
const TRIPS_FOLDER = "trips";

/** The folder of the test trips. */
const TEST_TRIPS_FOLDER = `${TRIPS_FOLDER}/test-trips/`;

/** The region the registry gives every test trip, so the trip list shows them as a group of their own. */
const TEST_REGION = "Test trips";

/** What the tool gets instead of the published registry before trip-db's first publish: there is none yet. */
const NO_REGISTRY = "-";

/** The published registry is outside data, so it is read only up to this size: about 30,000 trips. */
const MAX_REGISTRY_SIZE = 10_000_000;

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

/** Why a public trip is not in the folders of its country, or not named by its id; [] when it is. */
function folderAndNameProblems(tripPath: string, trip: Trip): string[] {
  if (tripPath.startsWith(TEST_TRIPS_FOLDER)) {
    // A test trip is in no place's folder; only its name is checked.
    if (posix.basename(tripPath, ".json") === trip.id) return [];
    return [`its file is not named by its id, "${trip.id}"`];
  }
  const country = COUNTRIES[trip.place.country];
  if (country === undefined) {
    return [`its country, "${trip.place.country}", is not in tools/countries.ts: add it there`];
  }
  const expected = `${TRIPS_FOLDER}/${folderName(country.region)}/${folderName(country.name)}/${trip.id}.json`;
  if (tripPath === expected) return [];
  return [`a trip of ${country.name}, with id "${trip.id}", belongs in ${expected}`];
}

/** The registry's entry for a good trip, read from the checked trip; a test trip's region is TEST_REGION. */
function makeRegistryEntry(tripPath: string, trip: Trip): RegistryEntry {
  const country = COUNTRIES[trip.place.country];
  const isTest = tripPath.startsWith(TEST_TRIPS_FOLDER);
  const region = isTest ? TEST_REGION : (country?.region ?? "");
  const entry: RegistryEntry = { id: trip.id, uid: trip.uid, title: trip.title, region, file: tripPath };
  entry.countryName = country?.name;
  entry.country = trip.place.country;
  entry.city = trip.place.city;
  entry.created = trip.created;
  entry.changed = trip.changed;
  return entry;
}

/** One trip's result: its registry entry (null when the checker cannot read it), its problems, and its notes. */
type TripFileResult = { entry: RegistryEntry | null; problems: string[]; notes: string[] };

/**
 * Reads one trip file and judges it with the app's own checker, which parses the JSON, refuses a file too large,
 * and applies the public rules; then checks its folder and name. Every line starts with the file's path. A Note
 * never stops a trip (D3), but it is kept so the owner sees it.
 */
function checkTripFile(tripDbFolder: string, tripPath: string): TripFileResult {
  const result: TripFileResult = { entry: null, problems: [], notes: [] };
  if (!tripPath.endsWith(".json")) {
    result.problems.push(`${tripPath}: only trip files, .json, belong in ${TRIPS_FOLDER}/`);
    return result;
  }
  const checked = checkTrip(readFileSync(join(tripDbFolder, tripPath), "utf8"), "public");
  // Each of the checker's problems by its level: a Note to notes, an Error or Ask to problems.
  for (const problem of checked.problems) {
    const line = `${tripPath}: ${problem.rule} ${problem.where}: ${problem.message}`;
    if (problem.level === "note") {
      result.notes.push(line);
    } else {
      result.problems.push(line);
    }
  }
  const trip = checked.trip;
  if (trip === null) return result; // the checker could not read it: no entry
  for (const line of folderAndNameProblems(tripPath, trip)) result.problems.push(`${tripPath}: ${line}`);
  result.entry = makeRegistryEntry(tripPath, trip);
  return result;
}

/**
 * Adds the uid problems (DESIGN.md 12.1): a public trip with no uid; a changed trip whose uid is not its published
 * one, since a trip keeps its uid; and a uid two trips share. Only the uid identifies a trip, so two files with
 * the same name, the same id, in different folders are fine. The published entries come first, so each problem
 * names the new trip. The same uid twice for one file is a trip and its new version.
 */
function addSharedIdProblems(entries: RegistryEntry[], problems: string[]): void {
  const fileOfUid = new Map<string, string>();
  const uidOfFile = new Map<string, string>();
  for (const entry of entries) {
    if (entry.uid === undefined) {
      problems.push(`${entry.file}: this trip has no uid; every public trip needs one`);
      continue;
    }
    const publishedUid = uidOfFile.get(entry.file);
    // prettier-ignore
    if ((publishedUid !== undefined) && (publishedUid !== entry.uid)) {
      problems.push(`${entry.file}: its uid changed from "${publishedUid}"; a trip keeps its uid`);
    }
    const first = fileOfUid.get(entry.uid);
    // prettier-ignore
    if ((first !== undefined) && (first !== entry.file)) {
      problems.push(`${entry.file}: the same uid "${entry.uid}" as ${first}`);
    }
    fileOfUid.set(entry.uid, entry.file);
    uidOfFile.set(entry.file, entry.uid);
  }
}

/**
 * The published trips, from the registry on trip-db's website (DESIGN.md 12.1): their uids, so a new trip cannot
 * take one and a changed trip keeps its own, and the starting list that write updates. Leaves out a trip whose
 * file is gone (moved or removed), so the next registry no longer holds it. Our own publish job wrote every entry
 * from a checked trip, so entries are trusted as they are. A string is the problem that stops the tool.
 */
function publishedEntries(tripDbFolder: string, registryFile: string): RegistryEntry[] | string {
  if (registryFile === NO_REGISTRY) return [];
  let registry: unknown;
  try {
    if (statSync(registryFile).size > MAX_REGISTRY_SIZE) return `${registryFile}: the published registry is too large`;
    registry = JSON.parse(readFileSync(registryFile, "utf8"));
  } catch {
    return `${registryFile}: the published registry is missing, or not JSON`; // statSync or JSON.parse failed
  }
  const trips: unknown = new Map(Object.entries(registry ?? {})).get("trips");
  if (!Array.isArray(trips)) return `${registryFile}: the published registry holds no list of trips`;
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the owner's approved cast
  const published = trips as RegistryEntry[];
  return published.filter((trip) => existsSync(join(tripDbFolder, trip.file))); // a trip whose file is gone leaves
}

/** Orders the registry by region, country, then title, so the same trips always give the same file. */
function compareByPlace(a: RegistryEntry, b: RegistryEntry): number {
  const keyA = `${a.region}\n${a.countryName ?? ""}\n${a.title}`;
  const keyB = `${b.region}\n${b.countryName ?? ""}\n${b.title}`;
  return keyA.localeCompare(keyB, "en");
}

/**
 * Text from trips, made safe to print: control characters other than a line break become "?", so a title
 * cannot change the terminal or add commands to GitHub's log (security review of plan PR 31, finding 4).
 */
function safeToPrint(text: string): string {
  return text.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "?");
}

/** One line per trip of the list, as the app's trip list will group it: region › country › title. */
function tripListLines(entries: RegistryEntry[]): string[] {
  const lines: string[] = [];
  for (const entry of entries) {
    const place = [entry.region, entry.countryName ?? ""].filter((part) => part !== "").join(" › ");
    lines.push(`  ${place} › ${entry.title}   (${entry.file})`);
  }
  return lines;
}

/** The command line of "check": the published registry (or "-"), and the trip files to judge (none: every trip). */
type CheckArgs = { action: "check"; tripDbFolder: string; publishedRegistry: string; tripsToCheck: string[] };

/** The command line of "write": the same, and the path to write the new registry to. */
type WriteArgs = {
  action: "write";
  tripDbFolder: string;
  registryFile: string;
  publishedRegistry: string;
  tripsToCheck: string[];
};

/**
 * Reads and verifies the command line: "check" with the published registry (or "-") and the trip files a pull
 * request adds or changes (none: every trip); "write" with the new registry's path first, then the same.
 * null when it makes no sense.
 */
function readArgs(args: string[]): CheckArgs | WriteArgs | null {
  const [tripDbFolder, action, ...rest] = args;
  // prettier-ignore
  if ((tripDbFolder === undefined) || !existsSync(join(tripDbFolder, TRIPS_FOLDER))) return null;
  if (action === "check") {
    const [publishedRegistry, ...tripsToCheck] = rest;
    if (publishedRegistry === undefined) return null;
    return { action, tripDbFolder, publishedRegistry, tripsToCheck };
  }
  if (action !== "write") return null;
  const [registryFile, publishedRegistry, ...files] = rest;
  // prettier-ignore
  if ((registryFile === undefined) || (publishedRegistry === undefined)) return null;
  // With no published registry, the new one is built from every trip, so no published trip is lost
  const tripsToCheck = publishedRegistry === NO_REGISTRY ? [] : files;
  return { action, tripDbFolder, registryFile, publishedRegistry, tripsToCheck };
}

/** Every file under trips/, in all its folders, as its path from the trip-db folder (trips/…, with "/"). */
function allTripFiles(tripDbFolder: string): string[] {
  const paths: string[] = [];
  for (const item of readdirSync(join(tripDbFolder, TRIPS_FOLDER), { recursive: true, withFileTypes: true })) {
    if (item.isDirectory()) continue;
    paths.push(relative(tripDbFolder, join(item.parentPath, item.name)).split(sep).join("/"));
  }
  return paths;
}

/** Prints the notes apart from the problems: they never fail anything, but the owner sees them. */
function printNotes(notes: string[]): void {
  if (notes.length === 0) return;
  console.log(safeToPrint(`${notes.length} note(s), which never stop a trip:\n${notes.join("\n")}`));
}

/**
 * The check on a trip-db pull request (DESIGN.md 12.1): judges the trips given (none: every trip), and compares
 * their uids with the published registry. Any problem fails it (exit 1); otherwise it prints the trip list as it
 * will be after the merge.
 */
function check(args: CheckArgs): number {
  const problems: string[] = [];
  const notes: string[] = [];
  const entries: RegistryEntry[] = [];
  const isAllTrips = args.tripsToCheck.length === 0;
  const tripPaths = isAllTrips ? allTripFiles(args.tripDbFolder) : args.tripsToCheck;
  for (const tripPath of tripPaths) {
    const result = checkTripFile(args.tripDbFolder, tripPath);
    problems.push(...result.problems);
    notes.push(...result.notes);
    if (result.entry !== null) entries.push(result.entry);
  }
  printNotes(notes);
  // Every trip read needs no registry: every uid is in the trips themselves
  const published = isAllTrips ? [] : publishedEntries(args.tripDbFolder, args.publishedRegistry);
  let known: RegistryEntry[] = entries;
  if (typeof published === "string") {
    problems.push(published);
  } else {
    known = [...published, ...entries]; // published first, so a uid problem names the new trip
    addSharedIdProblems(known, problems);
  }
  if (problems.length > 0) {
    console.error(safeToPrint(`${problems.length} problem(s):\n${problems.join("\n")}`));
    return 1;
  }
  // The trip list as it will be after the merge: a trip just read replaces its published line
  const byFile = new Map<string, RegistryEntry>();
  for (const entry of known) byFile.set(entry.file, entry);
  const listed = [...byFile.values()].sort(compareByPlace);
  console.log(safeToPrint(`The trip list, ${listed.length} trips:\n${tripListLines(listed).join("\n")}`));
  return 0;
}

/**
 * Writes the registry when trip-db is published (DESIGN.md 12.1): the published one, with the lines of the trips
 * given replaced or added, and the trips whose file is gone dropped; with "-", from every trip. Every trip passed
 * the checker and the owner's approval at its pull request, so it is read as it is, not checked again. A published
 * registry that cannot be read fails it (exit 1), so the workflow builds the registry from every trip instead.
 */
function write(args: WriteArgs): number {
  const published = publishedEntries(args.tripDbFolder, args.publishedRegistry);
  if (typeof published === "string") {
    console.error(safeToPrint(published));
    return 1;
  }
  // One line per file: a trip just read replaces its published line
  const byFile = new Map<string, RegistryEntry>();
  for (const entry of published) byFile.set(entry.file, entry);
  const isAllTrips = args.tripsToCheck.length === 0;
  const tripPaths = isAllTrips ? allTripFiles(args.tripDbFolder) : args.tripsToCheck;
  for (const tripPath of tripPaths) {
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the owner's approved cast: checked at its PR
    const trip = JSON.parse(readFileSync(join(args.tripDbFolder, tripPath), "utf8")) as Trip;
    byFile.set(tripPath, makeRegistryEntry(tripPath, trip));
  }
  const listed = [...byFile.values()].sort(compareByPlace);
  writeFileSync(args.registryFile, `${JSON.stringify({ trips: listed }, null, 2)}\n`);
  console.log(`The registry holds ${listed.length} trips`);
  return 0;
}

/**
 * Runs "check" or "write" and gives the exit code: 0 when all is well, 1 when a check finds a problem or the
 * command line makes no sense. args are the words after the program's name, in this order:
 *   1. the trip-db folder, which must hold trips/;
 *   2. what to do, "check" or "write";
 *   3. for "write" only: the file to write the new registry to;
 *   4. the published registry, downloaded from trip-db's website, or "-" before the first publish; then the
 *      trip files to read, as paths from the trip-db folder; none means every trip.
 *
 *   node tools/trip-db-tools.ts ../trip-db check registry.json trips/asia/israel/tel-aviv-4-days.json  (a PR)
 *   node tools/trip-db-tools.ts ../trip-db check -                                     (every trip, on a laptop)
 *   node tools/trip-db-tools.ts ../trip-db write site/registry.json registry.json trips/…   (when publishing)
 */
function main(args: string[]): number {
  const verified = readArgs(args);
  if (verified === null) {
    console.error(
      `Usage: node tools/trip-db-tools.ts <trip-db folder> check | write <registry file>, then <published registry, or -> [trip files…]`,
    );
    return 1;
  }
  if (verified.action === "check") return check(verified);
  return write(verified);
}

process.exitCode = main(process.argv.slice(2));
