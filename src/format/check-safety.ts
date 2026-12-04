// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip checker's security rules (DESIGN.md section 10.2, rules S2 to S5; S1, https only, is in
// the schema). Links: no bare internet address, link shortener, hidden user name, or unusual port;
// a lookalike address is asked about. Texts: no markup or script, no hidden characters, in every
// text of the file, also in fields the format does not know, so nothing can hide there.

import type { Trip } from "./trip.ts";
import type { Problem } from "./check-trip.ts";
import { ownerOf } from "./shape-messages.ts";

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

/** Finds a bare internet address, such as 185.23.4.9, or one in brackets, such as [::1] (rule R2). */
const BARE_ADDRESS = /^(\d{1,3}(\.\d{1,3}){3}|\[.*\])$/;

/** Finds markup or script in a text: a tag such as <img or </script, an on…= handler, or javascript: (rule S4). */
const MARKUP = /<\s*\/?\s*[a-z]|\bon[a-z]+\s*=|javascript\s*:/i;

/**
 * Finds a hidden character (rule S5): control characters, zero-width spaces, and the marks that
 * turn text right to left or back, which can make a name read differently than it is. Allowed: tab,
 * new line, the zero-width joiner (it builds emoji such as 👨‍👩‍👧) and non-joiner (Persian), and the
 * plain left-to-right and right-to-left marks that Hebrew and Arabic text uses (U+200E, U+200F).
 */
const HIDDEN =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/;

/**
 * Checks one site's link (rules S2 and S3). The schema has already made sure it starts with https://.
 *
 * @returns  The link's problems; none for a plain link.
 */
function linkProblems(link: string, owner: string, where: string): Problem[] {
  let address: URL;
  try {
    address = new URL(link);
  } catch {
    return [{ rule: "S2", level: "error", where, message: `${owner}: this link is not a working address.` }];
  }
  const host = address.hostname;
  const isBare = BARE_ADDRESS.test(host);
  const isShortener = SHORTENERS.includes(host.replace(/^www\./, ""));
  // prettier-ignore
  const hasUserName = (address.username !== "") || (address.password !== "");
  const hasPort = address.port !== "";
  if (isBare || isShortener || hasUserName || hasPort) {
    return [{ rule: "S2", level: "error", where, message: `${owner}: this link hides where it goes.` }];
  }
  // The browser writes letters from other alphabets in a link's address as xn--…: a lookalike
  // address, such as booking.com with a Cyrillic "і", shows here in its real form.
  if (host.split(".").some((part) => part.startsWith("xn--"))) {
    const message = `${owner}: this link's address uses unusual letters. It really goes to ${host}; is that right?`;
    return [{ rule: "S3", level: "ask", where, message }];
  }
  return [];
}

/** Checks the link of every site (rules S2 and S3). */
export function checkLinks(trip: Trip): Problem[] {
  const problems: Problem[] = [];
  for (const [index, site] of trip.sites.entries()) {
    if (site.url === undefined) continue;
    problems.push(...linkProblems(site.url, `Site "${site.name}"`, `/sites/${index}/url`));
  }
  return problems;
}

/** One text of the file, and where it is, such as "/sites/3/desc". */
type FoundText = { path: string; text: string };

/**
 * How deep a file may nest groups { } and lists [ ] (DESIGN.md section 10, limits). A trip nests
 * at most 6 levels (trip, legends, a legend, entries, an entry, its sites); deeper is never a trip,
 * and a file nested thousands of levels deep would make every path in it long enough to fill the memory.
 */
export const MAX_DEPTH = 12;

/**
 * Lists every text in the file, in every field, also in fields the format does not know, and the
 * field names themselves. A loop with its own list of places still to visit, not a function that
 * calls itself, so the depth is counted and stopped at MAX_DEPTH.
 *
 * @returns  The texts, and where the file first goes deeper than MAX_DEPTH (null when it does not).
 */
function allTexts(data: unknown): { texts: FoundText[]; tooDeepAt: string | null } {
  const texts: FoundText[] = [];
  let tooDeepAt: string | null = null;
  const toVisit: { path: string; value: unknown; depth: number }[] = [{ path: "", value: data, depth: 0 }];
  let next = toVisit.pop();
  while (next !== undefined) {
    const { path, value, depth } = next;
    if (typeof value === "string") texts.push({ path, text: value });
    // prettier-ignore
    const isGroup = (typeof value === "object") && (value !== null);
    // prettier-ignore
    if (isGroup && (depth >= MAX_DEPTH)) tooDeepAt ??= path;
    // prettier-ignore
    const canOpen = isGroup && (depth < MAX_DEPTH); // named, so Prettier still lays out the block below
    if (canOpen) {
      for (const [key, child] of Object.entries(value)) {
        texts.push({ path, text: key });
        toVisit.push({ path: `${path}/${key}`, value: child, depth: depth + 1 });
      }
    }
    next = toVisit.pop();
  }
  return { texts, tooDeepAt };
}

/**
 * Checks that the file is not nested deeper than MAX_DEPTH (rule I5), then every text in it for
 * markup and hidden characters (rules S4 and S5). A file nested too deep is never a trip, so it
 * gets that one problem and nothing more, as a file that is not JSON does (decided 2026-12-04).
 *
 * @param data  The parsed file, before or after the schema check.
 * @returns  The problems, and whether the file is too deep, so the checker stops there.
 */
export function checkTexts(data: unknown): { problems: Problem[]; isTooDeep: boolean } {
  const problems: Problem[] = [];
  const { texts, tooDeepAt } = allTexts(data);
  if (tooDeepAt !== null) {
    const message = `${ownerOf(tooDeepAt, data)} is nested too deeply; a trip goes at most ${MAX_DEPTH} levels deep.`;
    problems.push({ rule: "I5", level: "error", where: tooDeepAt, message });
    return { problems, isTooDeep: true };
  }
  for (const { path, text } of texts) {
    const hasMarkup = MARKUP.test(text);
    const hasHidden = HIDDEN.test(text);
    if (!hasMarkup && !hasHidden) continue; // nearly every text: nothing to report
    const owner = ownerOf(path, data); // named only when a message needs it
    if (hasMarkup) {
      const message = `${owner} contains code-like text (such as <img or javascript:), which is not allowed.`;
      problems.push({ rule: "S4", level: "error", where: path, message });
    }
    if (hasHidden) {
      const message = `${owner} contains hidden characters, which can make a text read differently than it is.`;
      problems.push({ rule: "S5", level: "error", where: path, message });
    }
  }
  return { problems, isTooDeep: false };
}
