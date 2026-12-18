// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker (DESIGN.md section 10.2): reads a trip file's text and lists every problem, each
// with its rule, its level (Error, Ask, Note), where it is in the file, and a plain message.
// Plain TypeScript with no page, no storage, and no network, so the same file runs on the phone
// and in Node (the tests now, trip-db's check on GitHub later): one set of rules everywhere.
// The privacy rules (P1 to P7) are in check-privacy.ts, for group and public trips only.

import { FORMAT_MAJOR, FORMAT_VERSION, type Trip } from "./trip.ts";
import checkShape from "./trip-shape.cjs";
import { quote, shapeProblems } from "./shape-messages.ts";
import { checkLinks, checkTexts } from "./check-safety.ts";
import { checkPrivacy, type PrivateDetails } from "./check-privacy.ts";
import { unknownFields } from "./known-fields.ts";
import iconSet from "../../icons/icons.json" with { type: "json" };

/** Error: not accepted until fixed. Ask: the user confirms first. Note: shown, never blocking. */
export type Level = "error" | "ask" | "note";

/** One problem of a trip file. */
export type Problem = {
  /** The rule's number in DESIGN.md section 10.2, such as "I7". */
  rule: string;
  level: Level;
  /** Where in the file, such as "/sites/3/lat"; "" for the whole file. */
  where: string;
  /** What is wrong and how to fix it, in plain words. */
  message: string;
};

/** What the checker found: the trip, when the file is one, and its problems. */
export type CheckResult = { trip: Trip | null; problems: Problem[] };

/**
 * What the trip is checked for (DESIGN.md section 10.2, "Contexts"), so each rule applies only where
 * it is right: "own", a trip kept on this phone only; "group", a group trip, or a change to one sent by
 * another member; "public", a trip for the Trips repository, checked on GitHub when it is published or
 * changed, and on the phone before a request to publish it is sent. Rules I10 and I11 are for public
 * trips only, so a group trip may keep its apartment; the privacy rules P1 to P7 never run on "own".
 */
export type CheckContext = "own" | "group" | "public";

/**
 * A file's largest size, 0.5 MB (DESIGN.md section 10, limits), so a file cannot freeze the phone: about
 * ten times a real trip, and more than the biggest honest one (~470 KB). A file's size is in bytes and a
 * text's length in characters; a character takes one byte or more, so a file within the limit is always
 * a text within it too.
 */
export const MAX_FILE_SIZE = 500_000;

/** The problem of a file over MAX_FILE_SIZE (rule I1); the size in it comes from MAX_FILE_SIZE itself. */
export const TOO_LARGE: Problem = {
  rule: "I1",
  level: "error",
  where: "",
  message: `This file is too large for a trip: the most is ${MAX_FILE_SIZE / 1_000_000} MB.`,
};

/** The icon IDs of the app's icon set (DESIGN.md section 5.4), with the version each was added in. */
const ICONS = new Map<string, string>();
for (const icon of iconSet.icons) ICONS.set(icon.id, icon.since);

/** Turns a version such as "1.10" into numbers, so 1.10 comes after 1.9. */
function versionParts(version: string): number[] {
  return version.split(".").map(Number);
}

/** Says whether version a is the same as b or older. */
function isSameOrOlder(a: string, b: string): boolean {
  const [aMajor = 0, aMinor = 0] = versionParts(a);
  const [bMajor = 0, bMinor = 0] = versionParts(b);
  // prettier-ignore
  return (aMajor < bMajor) || ((aMajor === bMajor) && (aMinor <= bMinor));
}

/** A problem of level Error about the whole file. */
function fileError(rule: string, message: string): Problem {
  return { rule, level: "error", where: "", message };
}

/** Rule I1: the text is JSON, an object, and not too large. Returns the parsed object, or null. */
function readJson(text: string, problems: Problem[]): object | null {
  if (text.length > MAX_FILE_SIZE) {
    problems.push(TOO_LARGE);
    return null;
  }
  // A byte-order mark, an invisible first character some Windows editors add, is not part of the trip.
  const withoutMark = text.startsWith("\uFEFF") ? text.slice(1) : text;
  let data: unknown;
  try {
    data = JSON.parse(withoutMark);
  } catch {
    problems.push(fileError("I1", "This file is not a trip: it is not valid JSON."));
    return null;
  }
  // prettier-ignore
  if ((typeof data !== "object") || (data === null) || Array.isArray(data)) {
    problems.push(fileError("I1", "This file is not a trip: a trip is a group of fields { }, not a list or a value."));
    return null;
  }
  return data;
}

/**
 * Rule I2: the format version is one this app reads (DESIGN.md section 11.1). The same major opens;
 * an older major has no conversion yet, so it is obsolete; a newer major needs a newer app.
 *
 * @returns  Whether the checker may go on.
 */
function checkVersion(data: object, problems: Problem[]): boolean {
  const version: unknown = Reflect.get(data, "formatVersion");
  if (typeof version !== "string") return true; // missing or not text: the schema says so (I3)
  const major = Number(version.split(".")[0]);
  if (major > FORMAT_MAJOR) {
    problems.push(fileError("I2", "This trip needs a newer version of the app."));
    return false;
  }
  if (major < FORMAT_MAJOR) {
    const needed = `it needs format ${FORMAT_VERSION}`;
    const message = `This trip is in an old format (${version}) that this app no longer reads; ${needed}.`;
    problems.push(fileError("I2", message));
    return false;
  }
  return true;
}

/** Rule I6: every ID is unique, in one list. */
function checkUnique(ids: string[], what: string, where: string, problems: Problem[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      const message = `Two ${what} have the same ID "${quote(id)}".`;
      problems.push({ rule: "I6", level: "error", where, message });
    }
    seen.add(id);
  }
}

/**
 * Rules I6 and I7: every ID is unique, and every site an entry lists exists. The two checks share
 * the list of site IDs, so they are one function, in two separate blocks.
 */
function checkIdsAndReferences(trip: Trip, problems: Problem[]): void {
  const siteIds = trip.sites.map((site) => site.id); // shared by both checks

  // I6: IDs are unique: the sites, the legends, and the entries of each legend.
  checkUnique(siteIds, "sites", "/sites", problems);
  const legendIds = trip.legends.map((legend) => legend.id);
  checkUnique(legendIds, "legends", "/legends", problems);
  for (const [l, legend] of trip.legends.entries()) {
    const entryIds = legend.entries.map((entry) => entry.id);
    checkUnique(entryIds, `entries in legend "${quote(legend.name)}"`, `/legends/${l}/entries`, problems);
  }

  // I7: references: an entry lists its sites by ID, and every such ID must be a real site.
  const known = new Set(siteIds);
  for (const [l, legend] of trip.legends.entries()) {
    for (const [e, entry] of legend.entries.entries()) {
      for (const id of entry.sites) {
        if (known.has(id)) continue; // a real site: fine
        const message = `Entry "${quote(entry.name)}" lists site "${quote(id)}", which does not exist.`;
        problems.push({ rule: "I7", level: "error", where: `/legends/${l}/entries/${e}/sites`, message });
      }
    }
  }
}

/** Rule I9: every icon is in the icon set, at the version the trip names (DESIGN.md section 5.4). */
function checkIcons(trip: Trip, problems: Problem[]): void {
  for (const [index, site] of trip.sites.entries()) {
    const since = ICONS.get(site.icon);
    // prettier-ignore
    if ((since !== undefined) && isSameOrOlder(since, trip.iconSetVersion)) continue;
    const whichIcon = `Site "${quote(site.name)}" uses icon "${quote(site.icon)}"`;
    const message = `${whichIcon}, which is not in icon set ${trip.iconSetVersion}.`;
    problems.push({ rule: "I9", level: "error", where: `/sites/${index}/icon`, message });
  }
}

/**
 * The licenses a public trip may have (DESIGN.md section 10): CC BY 4.0, the normal one, and ODbL 1.0, for a trip
 * built mostly from OpenStreetMap's data (security review of plan PR 7, question Q1).
 */
const TRIP_LICENSES = ["CC-BY-4.0", "ODbL-1.0"];

/** Rules I10 and I11, for a trip for the Trips repository only: credit and license, and no group-only site. */
function checkPublic(trip: Trip, problems: Problem[]): void {
  const copyright = trip.copyright?.trim() ?? "";
  if (copyright === "") {
    problems.push(fileError("I10", 'A public trip needs a copyright, such as "© 2026 The Trip Map authors".'));
  }
  const license = trip.license ?? "";
  if (!TRIP_LICENSES.includes(license)) {
    const message = `A public trip's license must be ${TRIP_LICENSES.join(" or ")}, not "${quote(license)}".`;
    problems.push(fileError("I10", message));
  }
  for (const [index, site] of trip.sites.entries()) {
    if (site.groupOnly !== true) continue;
    const message = `Site "${quote(site.name)}" is for the group only and cannot be public.`;
    problems.push({ rule: "I11", level: "error", where: `/sites/${index}`, message });
  }
}

/** Rule I12, notes only: a site in no entry, and an entry with no site. */
function checkUnused(trip: Trip, problems: Problem[]): void {
  const listed = new Set<string>();
  for (const [l, legend] of trip.legends.entries()) {
    for (const [e, entry] of legend.entries.entries()) {
      for (const id of entry.sites) listed.add(id);
      if (entry.sites.length > 0) continue;
      const message = `Entry "${quote(entry.name)}" has no sites.`;
      problems.push({ rule: "I12", level: "note", where: `/legends/${l}/entries/${e}`, message });
    }
  }
  if (trip.legends.length === 0) return; // no legends at all: nothing to be listed in
  for (const [index, site] of trip.sites.entries()) {
    if (listed.has(site.id)) continue;
    const message = `Site "${quote(site.name)}" is in no legend entry, so it shows in "Other".`;
    problems.push({ rule: "I12", level: "note", where: `/sites/${index}`, message });
  }
}

/**
 * Checks a trip file (DESIGN.md section 10.2). The file is refused when any problem has the level
 * Error; the trip is still returned with problems of level Ask or Note, for the user to decide.
 *
 * @param text  The file's whole text.
 * @param context  What the trip is checked for: "own", "group", or "public".
 * @param details  What the user typed before sharing or sending (rules P1, P2, P6); none by default.
 */
export function checkTrip(text: string, context: CheckContext, details: PrivateDetails = {}): CheckResult {
  const problems: Problem[] = []; // every check adds its problems to the one list it is given
  const data = readJson(text, problems);
  // prettier-ignore
  if ((data === null) || !checkVersion(data, problems)) return { trip: null, problems };
  const isNotATrip = checkTexts(data, problems);
  if (isNotATrip) return { trip: null, problems }; // too deep, or a list too long: nothing more to check
  if (!checkShape(data)) {
    shapeProblems(checkShape.errors ?? [], data, problems);
    return { trip: null, problems };
  }
  checkIdsAndReferences(data, problems);
  checkIcons(data, problems);
  if (context === "public") checkPublic(data, problems); // I10, I11: never on an own or group trip
  checkLinks(data, problems);
  if (context !== "own") checkPrivacy(data, context, details, problems); // P1 to P7: shared trips only
  checkUnused(data, problems);
  unknownFields(data, problems);
  const hasError = problems.some((problem) => problem.level === "error");
  return { trip: hasError ? null : data, problems };
}
