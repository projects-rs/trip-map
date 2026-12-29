// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker (DESIGN.md section 10.2): reads a trip file's text and lists every problem, each
// with its rule, its level (Error, Ask, Note), where it is in the file, and a plain message.
// Plain TypeScript with no page, no storage, and no network, so the same file runs on the phone
// and in Node (the tests now, trip-db's check on GitHub later): one set of rules everywhere.
// The privacy rules (P1 to P8) come in the next pull request.
//
// The security rules have their own section below. Links: rules R2 to R6 of DESIGN.md section 14.3.2, the
// one place where every link rule is decided (R1, https only, is in the schema): no bare internet address,
// link shortener, hidden user name, or unusual port; a lookalike address is asked about. Texts: rules S1 and
// S2 of section 10.2: no markup or script, no hidden characters, in every text of the file, also in fields
// the format does not know, so nothing can hide there.

import { FORMAT_MAJOR, FORMAT_VERSION, type Site, type Trip } from "./trip.ts";
import checkShape from "./trip-shape.cjs";
import { ownerOf, pointerPart, quote, shapeProblems } from "./shape-messages.ts";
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
 * changed, and on the phone before a request to publish it is sent. Today only rules I10 and I11
 * depend on it: public only, so a group trip may keep its apartment, and an own or group trip its notes.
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

/**
 * Rules I10 and I11, for a trip for the Trips repository only: credit and license, no group-only site, and no
 * note. A note is private: it stays on the phone and in a group, never in trip-db (DESIGN.md section 10.2).
 */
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
  for (const [index, site] of trip.sites.entries()) checkPublicSite(site, `/sites/${index}`, problems);
}

/** Rule I11 for one site of a public trip: not group-only, and no note (its own function: complexity limit). */
function checkPublicSite(site: Site, where: string, problems: Problem[]): void {
  if (site.groupOnly === true) {
    const message = `Site "${quote(site.name)}" is for the group only and cannot be public.`;
    problems.push({ rule: "I11", level: "error", where, message });
  }
  // An empty note holds nothing private, so only a note with text is refused.
  const note = site.note?.trim() ?? "";
  if (note !== "") {
    const message = `Site "${quote(site.name)}" has a note. Notes are private and cannot be in a public trip.`;
    problems.push({ rule: "I11", level: "error", where, message });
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

// ---- The security rules: links (R2 to R6, DESIGN.md section 14.3.2) and texts (S1, S2, section 10.2) ----

/** Link shorteners (section 14.3.2, rule R3): they hide where a link really goes. */
const SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rebrand.ly",
  "cutt.ly",
  "tiny.cc",
  "shorturl.at",
];

/**
 * Says whether a link's host is a link shortener (rule R3): the shortener itself, or any address under it,
 * such as www.bit.ly or m.tiny.cc (security review of plan PR 7, finding S1). The "." before the name keeps
 * notbit.ly from matching bit.ly.
 */
function isShortener(host: string): boolean {
  for (const name of SHORTENERS) {
    // prettier-ignore
    if ((host === name) || host.endsWith(`.${name}`)) return true;
  }
  return false;
}

/** Finds a bare internet address, such as 185.23.4.9, or one in brackets, such as [::1] (rule R2). */
const BARE_ADDRESS = /^(\d{1,3}(\.\d{1,3}){3}|\[.*\])$/;

/** Finds markup or script in a text: a tag such as <img or </script, an on…= handler, or javascript: (rule S1). */
const MARKUP = /<\s*\/?\s*[a-z]|\bon[a-z]+\s*=|javascript\s*:/i;

/**
 * Finds a hidden character (rule S2): control characters, zero-width spaces, and the marks that
 * turn text right to left or back, which can make a name read differently than it is. Also (security
 * review of plan PR 7, finding S2): the soft hyphen (U+00AD), the combining grapheme joiner (U+034F),
 * the Hangul fillers (U+115F, U+1160, U+3164, U+FFA0), the Mongolian vowel separator (U+180E), the
 * annotation marks (U+FFF9 to U+FFFB), and the tag characters (U+E0000 to U+E007F), invisible letters
 * that can carry hidden instructions for an AI that reads the trip. The "u" at the end reads the text
 * as whole characters, which the tag characters need.
 * Allowed: tab, new line, the zero-width joiner (it builds emoji such as a family) and non-joiner
 * (Persian), the plain left-to-right and right-to-left marks that Hebrew and Arabic text uses (U+200E,
 * U+200F), and the variation selectors (U+FE00 to U+FE0F), which pick an emoji's colour form, as in a red heart.
 */
const HIDDEN = new RegExp(
  "[" +
    "\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F-\\u009F\\u00AD\\u034F\\u115F\\u1160\\u180E\\u200B" +
    "\\u202A-\\u202E\\u2060-\\u2064\\u2066-\\u2069\\u3164\\uFEFF\\uFFA0\\uFFF9-\\uFFFB\\u{E0000}-\\u{E007F}" +
    "]",
  "u",
);

/** A link problem of level Error, about one rule of DESIGN.md section 14.3.2. */
function linkError(rule: string, where: string, message: string): Problem[] {
  return [{ rule, level: "error", where, message }];
}

/**
 * Checks one site's link with rules R2 to R6 of DESIGN.md section 14.3.2, the one place where every
 * link rule is decided; R1 (https only) is in the schema. Stops at the first rule broken: one
 * message per link is enough to fix it.
 *
 * @returns  The link's problem; none for a plain link.
 */
function linkProblems(link: string, owner: string, where: string): Problem[] {
  let address: URL;
  try {
    address = new URL(link);
  } catch {
    return linkError("R1", where, `${owner}: this link is not a working address.`);
  }
  // A trailing dot ("bit.ly.") names the same site, so it is dropped before comparing.
  const host = address.hostname.replace(/\.$/, "");
  if (BARE_ADDRESS.test(host)) {
    return linkError("R2", where, `${owner}: this link is a bare internet address, which hides where it goes.`);
  }
  if (isShortener(host)) {
    return linkError("R3", where, `${owner}: this link uses a link shortener, which hides where it goes.`);
  }
  // prettier-ignore
  if ((address.username !== "") || (address.password !== "")) {
    return linkError("R4", where, `${owner}: this link hides a name before "@"; it really goes to ${quote(host)}.`);
  }
  if (address.port !== "") {
    return linkError("R5", where, `${owner}: this link uses an unusual port (:${address.port}).`);
  }
  // The browser writes letters from other alphabets in a link's address as xn--…: a lookalike
  // address, such as booking.com with a Cyrillic "і", shows here in its real form.
  if (host.split(".").some((part) => part.startsWith("xn--"))) {
    const realPlace = `It really goes to ${quote(host)}; is that right?`;
    const message = `${owner}: this link's address uses unusual letters. ${realPlace}`;
    return [{ rule: "R6", level: "ask", where, message }];
  }
  return [];
}

/** Checks the link of every site (rules R2 to R6, section 14.3.2), and adds what it finds to problems. */
function checkLinks(trip: Trip, problems: Problem[]): void {
  for (const [index, site] of trip.sites.entries()) {
    if (site.url === undefined) continue;
    problems.push(...linkProblems(site.url, `Site "${quote(site.name)}"`, `/sites/${index}/url`));
  }
}

/** One text of the file, and where it is, such as "/sites/3/desc". */
type FoundText = { path: string; text: string };

/**
 * How deep a file may nest groups { } and lists [ ] (DESIGN.md section 10, limits). A trip nests
 * at most 6 levels (trip, legends, a legend, entries, an entry, its sites); deeper is never a trip,
 * and a file nested thousands of levels deep would make every path in it long enough to fill the memory.
 */
const MAX_DEPTH = 12;

/**
 * The longest list a trip may have, read from the schema by the build (500 sites). A longer list is never
 * a trip, and checking it item by item, as the schema would, can freeze the phone: a 40,000-item list took
 * seconds (security review of plan PR 7, finding M1). So it is refused before the schema sees it.
 */
const MAX_LIST = checkShape.longestList;

/** Where the walk stopped, and why: a group nested too deep, or a list too long (with its length). */
type Stop = { path: string; tooDeep: boolean; length: number };

/** Why a value is not opened: past MAX_DEPTH, or a list longer than MAX_LIST; null when it is opened. */
function stopFor(value: unknown, path: string, depth: number): Stop | null {
  // prettier-ignore
  if ((typeof value !== "object") || (value === null)) return null;
  if (depth >= MAX_DEPTH) return { path, tooDeep: true, length: 0 };
  // prettier-ignore
  if (Array.isArray(value) && (value.length > MAX_LIST)) return { path, tooDeep: false, length: value.length };
  return null;
}

/**
 * Lists every text in the file, in every field, also in fields the format does not know, and the
 * field names themselves. A loop with its own list of places still to visit, not a function that
 * calls itself, so the depth is counted; a group past MAX_DEPTH, or a list longer than MAX_LIST, is
 * not opened, and the first such place is kept.
 *
 * @returns  The texts, and where the walk first stopped (null when it never did).
 */
function allTexts(data: unknown): { texts: FoundText[]; stop: Stop | null } {
  const texts: FoundText[] = [];
  let stop: Stop | null = null;
  const toVisit: { path: string; value: unknown; depth: number }[] = [{ path: "", value: data, depth: 0 }];
  let next = toVisit.pop();
  while (next !== undefined) {
    const { path, value, depth } = next;
    if (typeof value === "string") texts.push({ path, text: value });
    const stopHere = stopFor(value, path, depth);
    stop ??= stopHere;
    // prettier-ignore
    const canOpen = (typeof value === "object") && (value !== null) && (stopHere === null);
    if (canOpen) {
      for (const [key, child] of Object.entries(value)) {
        texts.push({ path, text: key });
        toVisit.push({ path: `${path}/${pointerPart(key)}`, value: child, depth: depth + 1 });
      }
    }
    next = toVisit.pop();
  }
  return { texts, stop };
}

/** The problem of a file the walk stopped in: nested too deep, or a list too long (rule I5). */
function stopProblem(stop: Stop, data: unknown): Problem {
  const owner = ownerOf(stop.path, data);
  // The list's name: the path's last part that is not a place in a list, such as "sites".
  const names = stop.path.split("/").filter((part) => !/^\d*$/.test(part));
  const list = names[names.length - 1] ?? "a list";
  const message = stop.tooDeep
    ? `${owner} is nested too deeply; a trip goes at most ${MAX_DEPTH} levels deep.`
    : `${owner} has ${stop.length} "${quote(list)}"; the most a list may hold is ${MAX_LIST}.`;
  return { rule: "I5", level: "error", where: stop.path, message };
}

/**
 * Checks that the file is not nested deeper than MAX_DEPTH and holds no list longer than MAX_LIST
 * (rule I5), then every text in it for markup and hidden characters (rules S1 and S2). A file that
 * breaks either limit is never a trip, so it gets that one problem and nothing more, as a file that is
 * not JSON does.
 *
 * @param data  The parsed file, before or after the schema check.
 * @param problems  The list the problems found are added to.
 * @returns  Whether the file is not a trip, so the checker stops there.
 */
function checkTexts(data: unknown, problems: Problem[]): boolean {
  const { texts, stop } = allTexts(data);
  if (stop !== null) {
    problems.push(stopProblem(stop, data));
    return true;
  }
  for (const { path, text } of texts) {
    const hasMarkup = MARKUP.test(text);
    const hasHidden = HIDDEN.test(text);
    if (!hasMarkup && !hasHidden) continue; // nearly every text: nothing to report
    const owner = ownerOf(path, data); // named only when a message needs it
    if (hasMarkup) {
      const message = `${owner} contains code-like text (such as <img or javascript:), which is not allowed.`;
      problems.push({ rule: "S1", level: "error", where: path, message });
    }
    if (hasHidden) {
      const message = `${owner} contains hidden characters, which can make a text read differently than it is.`;
      problems.push({ rule: "S2", level: "error", where: path, message });
    }
  }
  return false;
}

/**
 * Checks a trip file (DESIGN.md section 10.2). The file is refused when any problem has the level
 * Error; the trip is still returned with problems of level Ask or Note, for the user to decide.
 *
 * @param text  The file's whole text.
 * @param context  What the trip is checked for: "own", "group", or "public".
 */
export function checkTrip(text: string, context: CheckContext): CheckResult {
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
  checkUnused(data, problems);
  unknownFields(data, problems);
  const hasError = problems.some((problem) => problem.level === "error");
  return { trip: hasError ? null : data, problems };
}
