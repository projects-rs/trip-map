// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the site card's links and Copy text (src/site-card.ts, plans PR 12 and 13), called directly in Node:
// the website, the dialer, WhatsApp, and the mail app get only an address the card built from a checked value, also when a trip kept on
// the phone was changed outside the app and holds values the checker would refuse (DESIGN.md sections 6, 14.2).
import { test, expect } from "playwright/test";
import type { Site } from "../src/format/trip.ts";
import { callOf, copyText, emailOf, websiteOf, whatsappOf } from "../src/site-card.ts";

/** A made-up site with the given fields. */
function site(fields: Partial<Site>): Site {
  return { id: "a", name: "A", lat: 41.4, lng: 2.17, icon: "museum", ...fields };
}

/**
 * What: Good values give their link: an https website, a phone's digits and "+", a plain e-mail address.
 * How: A website, a phone with spaces and brackets, an address, a WhatsApp number; expect the four links. No
 *      values: no links.
 * Interface: site-card.websiteOf, callOf, emailOf, whatsappOf
 */
test("good values give their links; no value gives none", () => {
  const good = site({ url: "https://example.com/a", phone: "+34 (900) 000-000", email: "info@example.com" });
  expect(websiteOf(good)).toBe("https://example.com/a");
  expect(callOf(good)).toBe("tel:+34900000000");
  expect(emailOf(good)).toBe("mailto:info@example.com");
  expect(whatsappOf(site({ whatsapp: "+34 600 000-000" }))).toBe("https://wa.me/34600000000");
  const empty = site({});
  const links = [websiteOf(empty), callOf(empty), emailOf(empty), whatsappOf(empty)];
  expect(links).toEqual([undefined, undefined, undefined, undefined]);
});

/**
 * What: Harmful or broken values never become a link: no script link, no plain http, no extras in a mail link,
 *       no letters in a dialed number.
 * How: javascript:, data:, and http: websites; a phone of letters only, and one with a tel: trick; e-mail
 *      addresses with ?cc=, &body=, %0A, a space, and a second address; WhatsApp numbers of letters, with a
 *      prepared ?text=, with a path, and with no country code; expect no link, or digits only.
 * Interface: site-card.websiteOf, callOf, emailOf, whatsappOf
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
  expect(whatsappOf(site({ whatsapp: "chat with us" }))).toBeUndefined();
  expect(whatsappOf(site({ whatsapp: "+34600?text=Send money" }))).toBeUndefined();
  expect(whatsappOf(site({ whatsapp: "+1/../evil.example" }))).toBeUndefined();
  expect(whatsappOf(site({ whatsapp: "600 000 000" }))).toBeUndefined(); // no country code
});

/**
 * What: Copy's text holds the name, the address, the website, and the phone, each on its own line, leaving out
 *       what the site lacks: never the position for a missing address, and never a website that is not https.
 * How: A full site; expect four lines. A site with a name only; expect the name alone. A site with an http
 *      website; expect no website line.
 * Interface: site-card.copyText (DESIGN.md section 6.1)
 */
test("Copy's text has the site's details, one per line, and nothing else", () => {
  const full = site({ name: "Museu", address: "1 Test St", url: "https://example.com", phone: "+34 900" });
  expect(copyText(full)).toBe("Museu\n1 Test St\nhttps://example.com\n+34 900");
  expect(copyText(site({ name: "Only a name" }))).toBe("Only a name");
  expect(copyText(site({ name: "B", url: "http://example.com" }))).toBe("B");
});
