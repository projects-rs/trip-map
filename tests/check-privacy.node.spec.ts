// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the trip checker's privacy rules, P1 to P7 (DESIGN.md section 10.2), called directly in Node,
// with no page: each rule with a text it must catch and a near miss it must let pass, the contexts they
// run in, and unusual and bad inputs (section 13.4). Fake data only: a made-up trip, phone, and address.
import { test, expect } from "playwright/test";
import { checkTrip, type CheckContext, type CheckResult } from "../src/format/check-trip.ts";
import type { PrivateDetails } from "../src/format/check-privacy.ts";

/** A made-up phone and e-mail address, typed by the user before sharing. */
const MY_DETAILS: PrivateDetails = { phone: "+1 202-555-0143", email: "dana.levi@example.com" };

/** A valid, made-up trip file with the given sites, and one legend entry listing the first of them. */
function tripFile(sites: Record<string, unknown>[], firstId: string): string {
  return JSON.stringify({
    formatVersion: "3.0",
    iconSetVersion: "1.0",
    revision: 1,
    id: "test-trip",
    title: "Test trip",
    place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
    sites,
    legends: [
      { id: "day", name: "Day", entries: [{ id: "day-1", name: "Day 1", color: "#E8590C", sites: [firstId] }] },
    ],
  });
}

/** A small trip file: an apartment with the given description and extra fields, and a museum with hours. */
function tripWith(description: string, extra: Record<string, string> = {}): string {
  const flat = { id: "flat", name: "Apartment", lat: 41.1, lng: 2.1, icon: "home", desc: description, ...extra };
  const museum = { id: "museum", name: "Museum", lat: 41.2, lng: 2.2, icon: "museum", hours: { mon: "09:00-18:00" } };
  return tripFile([flat, museum], "flat");
}

/** The privacy problems only, as "rule level", such as "P1 error", easy to compare. */
function privacyRules(result: CheckResult): string[] {
  const rules: string[] = [];
  for (const problem of result.problems) {
    if (problem.rule.startsWith("P")) rules.push(`${problem.rule} ${problem.level}`);
  }
  return rules;
}

/** Checks a trip with one description, as a group trip by default, with the user's made-up details. */
function check(description: string, context: CheckContext = "group", details: PrivateDetails = MY_DETAILS): string[] {
  return privacyRules(checkTrip(tripWith(description), context, details));
}

/**
 * What: The privacy rules never run on the user's own trip, which stays on the phone.
 * How: A description full of private details, checked as "own"; expect no P problem and the trip back.
 * Interface: check-trip.checkTrip → check-privacy.checkPrivacy (context "own")
 */
test("the user's own trip gets no privacy check", () => {
  const description = "Call 2025550143, dana.levi@example.com, card 4111 1111 1111 1111, door code 4471, Fri 11";
  const result = checkTrip(tripWith(description), "own", MY_DETAILS);
  expect(privacyRules(result)).toEqual([]);
  expect(result.trip).not.toBeNull();
});

/**
 * What: P1 finds the user's own phone in any form, asks about a number one digit away, and lets a
 *       place's number pass.
 * How: The typed phone is "+1 202-555-0143"; descriptions with the same number written as 2025550143,
 *      +12025550143, and 001 202 555 0143; one digit different or missing; a museum's number; and a number in
 *      another country (+44) with the same last 9 digits, which is not the user's.
 * Interface: check-privacy.checkPrivacy, rule P1
 */
test("rule P1: the user's own phone", () => {
  expect(check("Call 2025550143")).toEqual(["P1 error"]);
  expect(check("Call +12025550143")).toEqual(["P1 error"]);
  expect(check("Call 202-555-0144")).toEqual(["P1 ask"]);
  expect(check("Call 202555014")).toEqual(["P1 ask"]);
  expect(check("Bookings: +34 900 123 456")).toEqual([]);
  expect(check("Call 001 202 555 0143")).toEqual(["P1 error"]);
  expect(check("Call +1 202-555-0144")).toEqual(["P1 ask"]);
  expect(check("Call +44 202 555 0143")).toEqual([]); // another country: the same last 9 digits, another number
  const result = checkTrip(tripWith("Call 2025550143"), "group", MY_DETAILS);
  expect(result.trip).toBeNull(); // an error: the trip is not shared until it is fixed
  expect(result.problems[0]?.message).toBe('Site "Apartment" holds your phone number. Remove it.');
});

/**
 * What: P2 finds the user's own e-mail, asks about the same name at another domain or alone, and lets
 *       a place's address pass.
 * How: The typed address is dana.levi@example.com; descriptions with it in capitals, at another domain,
 *      the name alone, and a museum's address.
 * Interface: check-privacy.checkPrivacy, rule P2
 */
test("rule P2: the user's own e-mail", () => {
  expect(check("Write to Dana.Levi@Example.com")).toEqual(["P2 error"]);
  expect(check("Write to dana.levi@other.org")).toEqual(["P2 ask"]);
  expect(check("Ask dana.levi for the key")).toEqual(["P2 ask"]);
  expect(check("Write to info@museum.example")).toEqual([]);
});

/**
 * What: P3 finds card numbers and IBANs by their check digits, and passport or ID numbers by the word
 *       before them; a long number that fails the check passes.
 * How: A test card number (Luhn valid), the same with its last digit changed, a test IBAN, a passport
 *      number, and an ordinary word "id".
 * Interface: check-privacy.checkPrivacy, rule P3
 */
test("rule P3: card, bank, and ID numbers", () => {
  expect(check("Paid with 4111 1111 1111 1111")).toEqual(["P3 error"]);
  expect(check("Ticket 4111 1111 1111 1112")).toEqual([]);
  expect(check("Deposit to DE89 3704 0044 0532 0130 00")).toEqual(["P3 error"]);
  expect(check("Passport 12345678")).toEqual(["P3 error"]);
  expect(check("Bring an id, room 12345")).toEqual([]);
});

/**
 * What: P4 asks about codes and passwords next to a value, also in Hebrew and in a field the format does
 *       not know, and lets ordinary uses of the same words pass.
 * How: "Door code 4471", "wifi: HomeNet", "קוד כניסה 1234", a field "doorCode": "4321"; and "dress code
 *      is smart" and "tap a pin to open it", with no value; postal and ZIP codes, also as a field "postalCode".
 * Interface: check-privacy.checkPrivacy, rule P4
 */
test("rule P4: codes and passwords", () => {
  expect(check("Door code 4471")).toEqual(["P4 ask"]);
  expect(check("wifi: HomeNet")).toEqual(["P4 ask"]);
  expect(check("קוד כניסה 1234")).toEqual(["P4 ask"]);
  expect(privacyRules(checkTrip(tripWith("Nice flat", { doorCode: "4321" }), "group", MY_DETAILS))).toEqual(["P4 ask"]);
  expect(check("The dress code is smart")).toEqual([]);
  expect(check("Tap a pin to open it")).toEqual([]);
  expect(check("Postal code 08001")).toEqual([]);
  expect(check("ZIP code 10001")).toEqual([]);
  expect(privacyRules(checkTrip(tripWith("Nice flat", { postalCode: "08001" }), "group", MY_DETAILS))).toEqual([]);
});

/**
 * What: P5 asks about links that may open a personal booking, and lets an ordinary link pass.
 * How: Links with ?token=, &booking=, and a long random part; and a plain museum link.
 * Interface: check-privacy.checkPrivacy, rule P5
 */
test("rule P5: links with a personal code", () => {
  expect(check("See https://hotel.example/reservation?token=8f2a9c")).toEqual(["P5 ask"]);
  expect(check("See https://hotel.example/stay?lang=en&booking=77")).toEqual(["P5 ask"]);
  expect(check("See https://hotel.example/b/a8F3k29xQ7mZp41LwR5t")).toEqual(["P5 ask"]);
  expect(check("See https://museum.example/visit/opening-hours")).toEqual([]);
});

/**
 * What: P6 asks about private names in a public trip only: from the names list, or after words such as
 *       "ask for"; a place's name passes.
 * How: "Ask for Daniel Cohen" as public and as group; a name from the names list; "Saint Mark" alone.
 * Interface: check-privacy.checkPrivacy, rule P6
 */
test("rule P6: private names, public trips only", () => {
  expect(check("Ask for Daniel Cohen", "public")).toEqual(["P6 ask"]);
  expect(check("Ask for Daniel Cohen", "group")).toEqual([]);
  expect(check("Tamar keeps the keys", "public", { names: ["Tamar"] })).toEqual(["P6 ask"]);
  expect(check("The church of Saint Mark", "public")).toEqual([]);
});

/**
 * What: P7 asks about dates of travel in texts, and lets a place's own dates and "24/7" pass.
 * How: "Fri 11", "Dec 10", "11/12", "2026-12-11"; and "Open 24/7", "Built in 1882", "Open Mon 9:00-18:00",
 *      "Sat 10.30 to 14.00", and opening hours.
 * Interface: check-privacy.checkPrivacy, rule P7
 */
test("rule P7: dates of travel", () => {
  expect(check("Dinner on Fri 11")).toEqual(["P7 ask"]);
  expect(check("We arrive Dec 10")).toEqual(["P7 ask"]);
  expect(check("Check-in 11/12")).toEqual(["P7 ask"]);
  expect(check("Booked for 2026-12-11")).toEqual(["P7 ask"]);
  expect(check("Open 24/7")).toEqual([]);
  expect(check("Built in 1882")).toEqual([]);
  expect(check("Opening hours are on the card")).toEqual([]);
  expect(check("Open Mon 9:00-18:00")).toEqual([]);
  expect(check("Sat 10.30 to 14.00")).toEqual([]);
});

/**
 * What: Missing, empty, and malformed details are skipped, never a crash or a false finding.
 * How: Details with no parts, empty texts, a phone with letters, a phone too short, an address that is
 *      not one, and names that are empty or one letter; the trip holds numbers and words that would
 *      match a careless rule.
 * Interface: check-privacy.checkPrivacy (its details)
 */
test("bad details: missing, empty, or malformed", () => {
  const description = "Room 545 on floor 2, call 2025550143, see a or b";
  expect(check(description, "public", {})).toEqual([]);
  expect(check(description, "public", { phone: "", email: "", names: [] })).toEqual([]);
  expect(check(description, "public", { phone: "abc-def", email: "not-an-address" })).toEqual([]);
  expect(check(description, "public", { phone: "0545", names: ["", "  ", "a"] })).toEqual([]);
});

/**
 * What: Unusual and harmful texts are read safely: right-to-left text, emoji, hidden characters around a
 *       number, and markup; the messages quote found text as plain text, shortened.
 * How: A Hebrew text with the user's phone; emoji; markup holding a door code (also stopped by S1).
 * Interface: check-privacy.checkPrivacy, messages
 * Threat: Markup in a trip text, shown in a message (stored XSS).
 * Hazard: The report would run code from a trip file.
 */
test("unusual texts: Hebrew, emoji, and markup", () => {
  expect(check("להתקשר 2025550143 🙂")).toEqual(["P1 error"]);
  expect(check("🏠🔑 Door code 4471 ✅")).toEqual(["P4 ask"]);
  const result = checkTrip(tripWith("<b>Door code 4471</b>"), "group", MY_DETAILS);
  const rules: string[] = [];
  for (const problem of result.problems) rules.push(problem.rule);
  expect(rules).toContain("S1");
  expect(rules).toContain("P4");
});

/**
 * What: A trip at the format's limits is checked quickly: 500 sites, each with a long description full of
 *       numbers, words, and links, so the rules cannot freeze the phone.
 * How: Build 500 sites with descriptions of about 860 characters, each ending with a door code, so the
 *      file is just under its 0.5 MB limit (a larger one is refused at once by rule I1, and would test
 *      nothing); check as public with all details; expect every door code found, in under 2 seconds.
 * Interface: check-trip.checkTrip → check-privacy.checkPrivacy (speed)
 * Threat: A file built to make the privacy rules slow (denial of service).
 * Hazard: The checker would freeze the app, or pass its time limit, so the trip could not be checked.
 */
test("a trip at the limits is checked in time", () => {
  const filler = "Room 12 floor 3 https://museum.example/a/b ask for help, code word ".repeat(14).slice(0, 850);
  const sites: Record<string, unknown>[] = [];
  for (let i = 0; i < 500; i++) {
    sites.push({ id: `s${i}`, name: `Site ${i}`, lat: 41, lng: 2, icon: "museum", desc: `${filler} Door code 4471` });
  }
  const file = tripFile(sites, "s0");
  const start = Date.now();
  const result = checkTrip(file, "public", { ...MY_DETAILS, names: ["Tamar", "Yossi"] });
  expect(Date.now() - start).toBeLessThan(2000);
  const doorCodes = privacyRules(result).filter((rule) => rule === "P4 ask");
  expect(doorCodes.length).toBe(500); // every site was read, not refused before the privacy rules
});

/**
 * What: A very long text with no "@" is read quickly when looking for e-mail addresses, and an address
 *      at its end is still found.
 * How: A field of 480,000 letters, then the user's address with a full stop after it, checked as a group
 *      trip; expect a P2 error in under 2 seconds.
 * Interface: check-trip.checkTrip → check-privacy.checkPrivacy, rule P2 (speed)
 * Threat: A text built so a search for addresses tries every place as an address's start (ReDoS).
 * Hazard: The checker would pass its time limit, so the trip could not be checked or shared.
 */
test("a long text without an address is read in time", () => {
  const longText = `${"a".repeat(480_000)} dana.levi@example.com.`;
  const start = Date.now();
  const result = checkTrip(tripWith("Hello", { notes: longText }), "group", MY_DETAILS);
  expect(Date.now() - start).toBeLessThan(2000);
  expect(privacyRules(result)).toEqual(["P2 error"]);
});
