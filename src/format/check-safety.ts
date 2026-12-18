// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker's security rules. Links: rules R2 to R6 of DESIGN.md section 14.3.2, the one place
// where every link rule is decided (R1, https only, is in the schema): no bare internet address, link
// shortener, hidden user name, or unusual port; a lookalike address is asked about. Texts: rules S1 and
// S2 of section 10.2: no markup or script, no hidden characters, in every text of the file, also in
// fields the format does not know, so nothing can hide there.

import type { Trip } from "./trip.ts";
import type { Problem } from "./check-trip.ts";
import { ownerOf, pointerPart, quote } from "./shape-messages.ts";
import checkShape from "./trip-shape.cjs";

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
export function checkLinks(trip: Trip, problems: Problem[]): void {
  for (const [index, site] of trip.sites.entries()) {
    if (site.url === undefined) continue;
    problems.push(...linkProblems(site.url, `Site "${quote(site.name)}"`, `/sites/${index}/url`));
  }
}

/**
 * One text of the file, and where it is, such as "/sites/3/desc"; a field name has the path of the group
 * it is in, and isKey true. Shared with the privacy rules (check-privacy.ts), which read the same texts.
 */
export type FoundText = { path: string; text: string; isKey: boolean };

/**
 * How deep a file may nest groups { } and lists [ ] (DESIGN.md section 10, limits). A trip nests
 * at most 6 levels (trip, legends, a legend, entries, an entry, its sites); deeper is never a trip,
 * and a file nested thousands of levels deep would make every path in it long enough to fill the memory.
 */
export const MAX_DEPTH = 12;

/**
 * The longest list a trip may have, read from the schema by the build (500 sites). A longer list is never
 * a trip, and checking it item by item, as the schema would, can freeze the phone: a 40,000-item list took
 * seconds (security review of plan PR 7, finding M1). So it is refused before the schema sees it.
 */
export const MAX_LIST = checkShape.longestList;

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
export function allTexts(data: unknown): { texts: FoundText[]; stop: Stop | null } {
  const texts: FoundText[] = [];
  let stop: Stop | null = null;
  const toVisit: { path: string; value: unknown; depth: number }[] = [{ path: "", value: data, depth: 0 }];
  let next = toVisit.pop();
  while (next !== undefined) {
    const { path, value, depth } = next;
    if (typeof value === "string") texts.push({ path, text: value, isKey: false });
    const stopHere = stopFor(value, path, depth);
    stop ??= stopHere;
    // prettier-ignore
    const canOpen = (typeof value === "object") && (value !== null) && (stopHere === null);
    if (canOpen) {
      for (const [key, child] of Object.entries(value)) {
        texts.push({ path, text: key, isKey: true });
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
export function checkTexts(data: unknown, problems: Problem[]): boolean {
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
