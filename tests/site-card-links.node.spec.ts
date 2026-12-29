// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the site card's links (src/site-card.ts, plan PR 12), called directly in Node: the website, the
// dialer, and the mail app get only an address the card built from a checked value, also when a trip kept on
// the phone was changed outside the app and holds values the checker would refuse (DESIGN.md sections 6, 14.2).
import { test, expect } from "playwright/test";
import type { Site } from "../src/format/trip.ts";
import { callOf, emailOf, websiteOf } from "../src/site-card.ts";

/** A made-up site with the given fields. */
function site(fields: Partial<Site>): Site {
  return { id: "a", name: "A", lat: 41.4, lng: 2.17, icon: "museum", ...fields };
}

/**
 * What: Good values give their link: an https website, a phone's digits and "+", a plain e-mail address.
 * How: A website, a phone with spaces and brackets, an address; expect the three links. No values: no links.
 * Interface: site-card.websiteOf, callOf, emailOf
 */
test("good values give their links; no value gives none", () => {
  const good = site({ url: "https://example.com/a", phone: "+34 (900) 000-000", email: "info@example.com" });
  expect(websiteOf(good)).toBe("https://example.com/a");
  expect(callOf(good)).toBe("tel:+34900000000");
  expect(emailOf(good)).toBe("mailto:info@example.com");
  const empty = site({});
  expect([websiteOf(empty), callOf(empty), emailOf(empty)]).toEqual([undefined, undefined, undefined]);
});

/**
 * What: Harmful or broken values never become a link: no script link, no plain http, no extras in a mail link,
 *       no letters in a dialed number.
 * How: javascript:, data:, and http: websites; a phone of letters only, and one with a tel: trick; e-mail
 *      addresses with ?cc=, &body=, %0A, a space, and a second address; expect no link, or digits only.
 * Interface: site-card.websiteOf, callOf, emailOf
 * Threat: a trip kept on the phone changed by another site on the same origin (DESIGN.md section 14.2), or a
 *         checker gap, carrying a link the checker refuses.
 * Hazard: code run from a link, or a mail app sending a copy or a message the user did not write.
 */
test("harmful values never become links", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,x", "http://example.com", " https://x.com"]) {
    expect(websiteOf(site({ url })), url).toBeUndefined();
  }
  expect(callOf(site({ phone: "call me" }))).toBeUndefined();
  expect(callOf(site({ phone: "123;ext=9,tel:999" }))).toBe("tel:1239999");
  const mails = [
    "a@b.co?cc=evil@x.com",
    "a@b.co&body=hi",
    "a@b.co%0Abcc:x@y.z",
    "a @b.co",
    "a@b.co,c@d.co",
    "a@b.co;c@d.co",
  ];
  for (const email of mails) {
    expect(emailOf(site({ email })), email).toBeUndefined();
  }
});
