// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Bad-input tests of linkSitesOnly (src/add-trip.ts, plan PR 34), which decides whether "Remove the link"
// can answer a report's questions, and which sites' links it removes. Called directly, with no page.
import { test, expect } from "playwright/test";
import { linkSitesOnly } from "../src/add-trip.ts";
import type { Problem } from "../src/format/check-trip.ts";

/** A made-up question (level Ask) at this place in the trip. */
function question(where: string): Problem {
  return { rule: "R6", level: "ask", where, message: "made up" };
}

/**
 * What: The sites whose links the questions are about are named, in order; errors and notes are ignored.
 * How: Questions at "/sites/3/url" and "/sites/0/url", with an error and a note elsewhere; expect [3, 0].
 *      No questions at all; expect none.
 * Interface: add-trip.linkSitesOnly
 */
test("questions about site links name their sites", () => {
  const error: Problem = { rule: "I7", level: "error", where: "/legends/0", message: "made up" };
  const note: Problem = { rule: "I12", level: "note", where: "/madeUp", message: "made up" };
  expect(linkSitesOnly([question("/sites/3/url"), error, note, question("/sites/0/url")])).toEqual([3, 0]);
  expect(linkSitesOnly([])).toEqual([]);
  expect(linkSitesOnly([error, note])).toEqual([]);
});

/**
 * What: When any question is not about a site's link, no link is offered for removal, since removing
 *       links would not answer it; a place that only looks like a link's is not one.
 * How: A link question with a question about a site's description; and single questions at unusual
 *      places: "", "/sites/x/url", "/sites/-1/url", "/sites//url", "/sites/3/url/extra", "/sites/3/URL",
 *      "/legends/0/sites/3/url", and one with a newline; expect none each time.
 * Interface: add-trip.linkSitesOnly
 * Threat: a question about something else answered by removing a link, so the trip opens unasked.
 * Hazard: a door code or a private detail the user never confirmed (plan PR 8's questions).
 */
test("a question about anything else offers no removal", () => {
  expect(linkSitesOnly([question("/sites/3/url"), question("/sites/3/desc")])).toEqual([]);
  const unusual = [
    "",
    "/sites/x/url",
    "/sites/-1/url",
    "/sites//url",
    "/sites/3/url/extra",
    "/sites/3/URL",
    "/legends/0/sites/3/url",
    "/sites/3/url\n/sites/4/url",
  ];
  for (const where of unusual) {
    expect(linkSitesOnly([question(where)]), `where: ${JSON.stringify(where)}`).toEqual([]);
  }
});

/**
 * What: A site number past the trip's end is passed on as a number, never a crash; the removal skips a
 *       site that does not exist (add-trip.AddTrip.onRemoveLinks uses "?.").
 * How: A question at "/sites/99999999999999999999/url"; expect one large number.
 * Interface: add-trip.linkSitesOnly
 */
test("a site number past the trip's end stays a number", () => {
  const sites = linkSitesOnly([question("/sites/99999999999999999999/url")]);
  expect(sites).toHaveLength(1);
  expect(Number.isFinite(sites[0])).toBe(true);
});
