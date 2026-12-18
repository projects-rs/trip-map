// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of tripTextIn (src/paste-trip.ts, plan PR 35), which finds a trip inside a pasted text, called directly
// in Node, with no page: the usual shapes of a pasted trip, and unusual and bad texts (DESIGN.md section 13.4).
// Fake data only.
import { test, expect } from "playwright/test";
import { tripTextIn } from "../src/paste-trip.ts";

/** A made-up trip's text, as an AI chat or a message would hold it. */
const TRIP = '{ "title": "Test trip", "sites": [{ "id": "a" }] }';

/**
 * What: A trip pasted alone, or with the words and ``` marks an AI chat adds around it, comes out as the
 *       trip's text only.
 * How: The trip alone; with spaces and new lines around it; inside ```json … ```; after "Here is your trip:"
 *      and before "Enjoy!". Expect the trip's text each time.
 * Interface: paste-trip.tripTextIn
 */
test("a pasted trip is found inside the words around it", () => {
  expect(tripTextIn(TRIP)).toBe(TRIP);
  expect(tripTextIn(`\n  ${TRIP}  \n`)).toBe(TRIP);
  expect(tripTextIn(`\`\`\`json\n${TRIP}\n\`\`\``)).toBe(TRIP);
  expect(tripTextIn(`Here is your trip:\n${TRIP}\nEnjoy!`)).toBe(TRIP);
});

/**
 * What: A text that holds no trip is given back trimmed, never changed or lost, so the checker can say
 *       clearly that it is not a trip.
 * How: Empty text, spaces only, words only, a "}" before a "{", and a trip cut off before its end.
 * Interface: paste-trip.tripTextIn
 */
test("a text with no whole trip is given back for the checker to refuse", () => {
  expect(tripTextIn("")).toBe("");
  expect(tripTextIn("   \n ")).toBe("");
  expect(tripTextIn(" Hello, no trip here ")).toBe("Hello, no trip here");
  expect(tripTextIn("} backwards {")).toBe("} backwards {");
  expect(tripTextIn('{ "title": "Cut off", "sites": [')).toBe('{ "title": "Cut off", "sites": [');
});

/**
 * What: Unusual and harmful texts are handled as plain text: right-to-left words, emoji, hidden characters,
 *       and markup stay inside the trip's text, untouched, for the checker to read.
 * How: A trip whose title is Hebrew with emoji, after a zero-width space; a trip holding markup.
 * Interface: paste-trip.tripTextIn
 * Threat: Markup in a pasted text (stored XSS).
 * Hazard: The app would show it as HTML. tripTextIn only cuts text; the checker (rule S1) refuses markup.
 */
test("unusual and harmful texts are cut as plain text", () => {
  const hebrew = '{ "title": "טיול 🙂" }';
  expect(tripTextIn(`\u200B${hebrew}`)).toBe(hebrew);
  const markup = '{ "title": "<img src=x onerror=alert(1)>" }';
  expect(tripTextIn(markup)).toBe(markup);
});

/**
 * What: A very large pasted text is cut quickly, so pasting it cannot freeze the phone.
 * How: 2 million letters with a trip in the middle; expect the trip back in under half a second.
 * Interface: paste-trip.tripTextIn (speed)
 * Threat: A huge paste built to slow the app (denial of service).
 * Hazard: The screen would freeze. The checker then refuses a text above 0.5 MB (rule I1).
 */
test("a very large paste is cut quickly", () => {
  const filler = "a".repeat(1_000_000);
  const start = Date.now();
  expect(tripTextIn(`${filler}${TRIP}${filler}`)).toBe(TRIP);
  expect(Date.now() - start).toBeLessThan(500);
});
