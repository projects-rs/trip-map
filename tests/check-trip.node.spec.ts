// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the trip checker (DESIGN.md section 10.2), called directly in Node, with no page:
// each rule with a trip that breaks it, and unusual and harmful inputs (section 13.4).
// Fake data only: a small made-up trip, changed one way at a time.
import { test, expect } from "playwright/test";
import { checkTrip, MAX_FILE_SIZE, type CheckContext, type CheckResult } from "../src/format/check-trip.ts";

/** A JSON dictionary: text keys, values of any kind. */
type Dictionary = Record<string, unknown>;

/** A small, valid, made-up trip: two sites, one legend. A new copy each time, so a test can change it. */
function goodTrip(): Dictionary {
  return {
    formatVersion: "3.0",
    iconSetVersion: "1.0",
    revision: 1,
    id: "test-trip",
    title: "Test trip",
    place: { country: "ES", city: "Testville", timezone: "Europe/Madrid" },
    sites: [
      { id: "museum-a", name: "Museum A", lat: 41.1, lng: 2.1, icon: "museum", url: "https://example.com/a" },
      { id: "cafe-b", name: "Café B", lat: 41.2, lng: 2.2, icon: "breakfast", hours: { mon: "09:00-18:00" } },
    ],
    legends: [
      {
        id: "day",
        name: "Day",
        entries: [{ id: "day-1", name: "Day 1", color: "#E8590C", sites: ["museum-a", "cafe-b"] }],
      },
    ],
  };
}

/** Says whether a value is a list of dictionaries, checking each item, so no unchecked type slips through. */
function isDictionaryList(value: unknown): value is Dictionary[] {
  if (!Array.isArray(value)) return false;
  for (const item of value) {
    // prettier-ignore
    const isDictionary = (typeof item === "object") && (item !== null) && !Array.isArray(item);
    if (!isDictionary) return false;
  }
  return true;
}

/** The trip's list of sites, to change in a test. */
function sitesOf(trip: Dictionary): Dictionary[] {
  const sites = trip["sites"];
  if (!isDictionaryList(sites)) throw new Error("the test trip has no list of sites");
  return sites;
}

/** The trip's first site, to change in a test. */
function firstSite(trip: Dictionary): Dictionary {
  const site = sitesOf(trip)[0];
  if (site === undefined) throw new Error("the test trip has no first site");
  return site;
}

/** Checks a trip given as an object, as the app checks its file; by default as the user's own trip. */
function check(trip: unknown, context: CheckContext = "own"): CheckResult {
  return checkTrip(JSON.stringify(trip), context);
}

/** The problems as "rule level", such as "I7 error", easy to compare. */
function rulesOf(result: CheckResult): string[] {
  const rules: string[] = [];
  for (const problem of result.problems) rules.push(`${problem.rule} ${problem.level}`);
  return rules;
}

/**
 * What: A valid trip passes with no problem, and comes back as a trip; so does a site's WhatsApp number (3.2).
 * How: Check the made-up trip; expect no problems and the trip's title. Add a WhatsApp number; still no problem.
 * Interface: check-trip.checkTrip
 */
test("a valid trip passes", () => {
  const trip = goodTrip();
  const result = check(trip);
  expect(result.problems).toEqual([]);
  expect(result.trip?.title).toBe("Test trip");
  firstSite(trip)["whatsapp"] = "+34 600 000 000";
  expect(check(trip).problems).toEqual([]);
});

/**
 * What: Rule I1: a file that is not a trip object is refused with a plain message.
 * How: Not JSON, a cut-off file, empty text, a list, a number, null, and a text over the size limit (0.5 MB);
 *      expect I1 each, and no trip. A file starting with an invisible byte-order mark is still read.
 * Interface: check-trip.checkTrip
 */
test("rule I1: not a trip object", () => {
  const bad = ["not json", '{"formatVersion": "3.0", ', "", "[]", "42", "null", " ".repeat(MAX_FILE_SIZE + 1)];
  for (const text of bad) {
    const result = checkTrip(text, "own");
    expect(rulesOf(result), JSON.stringify(text.slice(0, 30))).toEqual(["I1 error"]);
    expect(result.trip).toBeNull();
  }
  expect(checkTrip("\uFEFF" + JSON.stringify(goodTrip()), "own").problems).toEqual([]);
});

/**
 * What: Rule I2: format 3.x opens, an older or newer minor too; a newer major needs a newer app; an older major
 *       is obsolete.
 * How: formatVersion "3.0", "3.1", "3.2", "3.3"; expect no problem. Then "4.0" and "2.0"; expect one I2 error each.
 * Interface: check-trip.checkTrip ↔ format/trip.FORMAT_MAJOR
 */
test("rule I2: the format version", () => {
  const trip = goodTrip();
  for (const version of ["3.0", "3.1", "3.2", "3.3"]) {
    trip["formatVersion"] = version;
    expect(check(trip).problems, version).toEqual([]);
  }
  trip["formatVersion"] = "4.0";
  expect(check(trip).problems[0]?.message).toBe("This trip needs a newer version of the app.");
  trip["formatVersion"] = "2.0";
  expect(rulesOf(check(trip))).toEqual(["I2 error"]);
});

/** One way to break a trip, the rule it breaks, and the message expected. */
type BrokenCase = { breakIt: (trip: Dictionary) => void; rule: string; message: string };

/** Checks each broken trip: exactly one problem, with that rule and message, and no trip. */
function expectEachRefused(cases: BrokenCase[]): void {
  for (const { breakIt, rule, message } of cases) {
    const trip = goodTrip();
    breakIt(trip);
    const result = check(trip);
    const said: string[] = [];
    for (const problem of result.problems) said.push(`${problem.rule} ${problem.level} ${problem.message}`);
    expect(said).toEqual([`${rule} error ${message}`]);
    expect(result.trip).toBeNull();
  }
}

/**
 * What: Rules I3, I4, I5 (the schema), said in plain words that name the site.
 * How: Remove a site's lat; set lat 141, hours "9-18", lat as text, a country "Spain", a long description and note,
 *      a WhatsApp number with no country code, 501 sites; expect one problem each, with its rule and message. Wrong hours give one message, not three.
 * Interface: check-trip.checkTrip → trip-shape (Ajv's compiled schema) → shape-messages.shapeProblems
 */
test("rules I3 to I5: the schema, in plain words", () => {
  const manySites: Dictionary[] = [];
  for (let i = 0; i < 501; i++) manySites.push({ id: `s-${i}`, name: `S ${i}`, lat: 1, lng: 1, icon: "museum" });
  expectEachRefused([
    { breakIt: (trip) => delete firstSite(trip)["lat"], rule: "I3", message: 'Site "Museum A" has no "lat".' },
    {
      breakIt: (trip) => (firstSite(trip)["lat"] = 141),
      rule: "I4",
      message: 'Site "Museum A": "lat" must be at most 90.',
    },
    {
      breakIt: (trip) => (firstSite(trip)["lat"] = "41"),
      rule: "I3",
      message: 'Site "Museum A": "lat" should be a number.',
    },
    {
      breakIt: (trip) => (firstSite(trip)["hours"] = { mon: "9-18" }),
      rule: "I4",
      message: 'Site "Museum A": "mon" should look like 09:00-18:00.',
    },
    {
      breakIt: (trip) => (trip["place"] = { country: "Spain", timezone: "Europe/Madrid" }),
      rule: "I4",
      message: 'The trip: "country" should look like two capital letters, such as "ES".',
    },
    {
      breakIt: (trip) => (firstSite(trip)["desc"] = "x".repeat(2001)),
      rule: "I5",
      message: 'Site "Museum A": "desc" is too long; the most is 2000 characters.',
    },
    {
      breakIt: (trip) => (firstSite(trip)["note"] = "x".repeat(2001)),
      rule: "I5",
      message: 'Site "Museum A": "note" is too long; the most is 2000 characters.',
    },
    {
      breakIt: (trip) => (firstSite(trip)["whatsapp"] = "600 000 000"),
      rule: "I4",
      message: 'Site "Museum A": "whatsapp" should look like "+34 600 000 000", with its country code.',
    },
    {
      breakIt: (trip) => (trip["sites"] = manySites),
      rule: "I5",
      message: 'The trip has 501 "sites"; the most a list may hold is 500.',
    },
  ]);
});

/**
 * What: Rules I6, I7, I8: unique IDs, entries list sites that exist, and no site twice in one entry.
 * How: Two sites with the same ID; an entry listing "sagarda"; an entry listing a site twice; expect each refused.
 * Interface: check-trip.checkTrip
 */
test("rules I6 to I8: IDs and references", () => {
  const entry = (sites: string[]): Dictionary[] => [
    { id: "day", name: "Day", entries: [{ id: "day-1", name: "Day 1", color: "#E8590C", sites }] },
  ];
  expectEachRefused([
    {
      // A third site with the ID of the second: the entry's references stay valid, so only I6 is broken.
      breakIt: (trip) => sitesOf(trip).push({ ...firstSite(trip), id: "cafe-b" }),
      rule: "I6",
      message: 'Two sites have the same ID "cafe-b".',
    },
    {
      breakIt: (trip) => (trip["legends"] = entry(["museum-a", "cafe-b", "sagarda"])),
      rule: "I7",
      message: 'Entry "Day 1" lists site "sagarda", which does not exist.',
    },
    {
      breakIt: (trip) => (trip["legends"] = entry(["museum-a", "cafe-b", "cafe-b"])),
      rule: "I8",
      message: 'Entry "Day 1" lists the same site twice.',
    },
  ]);
});

/**
 * What: Rule I9: every icon is in the icon set, at the version the trip names (icons/icons.json).
 * How: An icon "castle-x"; then icon set version "0.9", older than every icon; expect I9 each.
 * Interface: check-trip.checkTrip ↔ icons/icons.json
 */
test("rule I9: icons from the icon set", () => {
  expectEachRefused([
    {
      breakIt: (trip) => (firstSite(trip)["icon"] = "castle-x"),
      rule: "I9",
      message: 'Site "Museum A" uses icon "castle-x", which is not in icon set 1.0.',
    },
  ]);
  const trip = goodTrip();
  trip["iconSetVersion"] = "0.9";
  expect(rulesOf(check(trip))).toEqual(["I9 error", "I9 error"]);
});

/**
 * What: Rules I10 and I11 apply to a public trip only: copyright and license, no group-only site, and no
 *       note. A group trip may keep its group-only site, such as the apartment, and an own trip its notes.
 * How: A trip with no license, a group-only site, and a note: as an own trip and as a group trip, no
 *      problem; as public, all refused; with a license, no group-only site, and an empty note, public passes.
 * Interface: check-trip.checkTrip (context)
 */
test("rules I10 and I11: public trips only", () => {
  const trip = goodTrip();
  firstSite(trip)["groupOnly"] = true;
  firstSite(trip)["note"] = "Door code 4471";
  expect(check(trip, "own").problems).toEqual([]);
  expect(check(trip, "group").problems).toEqual([]);
  const refused = rulesOf(check(trip, "public"));
  expect(refused).toEqual(["I10 error", "I10 error", "I11 error", "I11 error"]); // no copyright, no license
  trip["copyright"] = "© 2026 Test";
  trip["license"] = "CC-BY-4.0";
  firstSite(trip)["groupOnly"] = false;
  firstSite(trip)["note"] = " ";
  expect(check(trip, "public").problems).toEqual([]);
});

/**
 * What: Rule I12, notes only: an unknown field, a site in no entry, an empty entry. The trip still opens.
 * How: Add "adress" to a site, list only one site in the entry, add an empty entry; expect three notes and a trip.
 * Interface: check-trip.checkTrip → known-fields.unknownFields (the fields read from the schema)
 */
test("rule I12: notes do not stop the trip", () => {
  const trip = goodTrip();
  firstSite(trip)["adress"] = "Main street 1";
  trip["legends"] = [
    {
      id: "day",
      name: "Day",
      entries: [
        { id: "day-1", name: "Day 1", color: "#E8590C", sites: ["museum-a"] },
        { id: "day-2", name: "Day 2", color: "#112233", sites: [] },
      ],
    },
  ];
  const result = check(trip);
  expect(rulesOf(result)).toEqual(["I12 note", "I12 note", "I12 note"]);
  expect(result.problems[2]?.message).toBe(
    'Site "Museum A" has a field "adress" that the app does not use. Is it misspelled?',
  );
  expect(result.trip).not.toBeNull();
});

/**
 * What: Link rules R1 to R5 (DESIGN.md section 14.3.2): links must be https, and must not hide where they go.
 * How: http://, a bare address, a shortener, a hidden user name, an unusual port; expect each refused, with its
 *      own rule and message. (A javascript: link is also code-like text, rule S1: tested below.)
 * Interface: check-trip.checkTrip → trip-shape (R1) and check-trip.checkLinks (R2 to R5)
 * Threat: a link that opens a different site than it seems to (phishing), or runs code (javascript:).
 * Hazard: the user opens a harmful page from a trip they trust.
 */
test("link rules R1 to R5", () => {
  const withUrl =
    (url: string): BrokenCase["breakIt"] =>
    (trip) =>
      (firstSite(trip)["url"] = url);
  const site = 'Site "Museum A"';
  expectEachRefused([
    { breakIt: withUrl("http://example.com"), rule: "R1", message: `${site}: links must start with https://.` },
    {
      breakIt: withUrl("https://185.23.4.9/"),
      rule: "R2",
      message: `${site}: this link is a bare internet address, which hides where it goes.`,
    },
    {
      breakIt: withUrl("https://bit.ly/abc"),
      rule: "R3",
      message: `${site}: this link uses a link shortener, which hides where it goes.`,
    },
    {
      breakIt: withUrl("https://booking.com@evil.example/"),
      rule: "R4",
      message: `${site}: this link hides a name before "@"; it really goes to evil.example.`,
    },
    {
      breakIt: withUrl("https://example.com:8080/"),
      rule: "R5",
      message: `${site}: this link uses an unusual port (:8080).`,
    },
  ]);
});

/**
 * What: Link rule R6 (DESIGN.md section 14.3.2): a lookalike address is asked about, in its real form; the
 *       trip opens if the user agrees.
 * How: A link to "bookіng.com" with a Cyrillic "і"; expect one R6 question naming xn--…, and a trip.
 * Interface: check-trip.checkTrip → check-trip.checkLinks
 * Threat: a lookalike (homograph) address.
 * Hazard: the user trusts a page that only looks like a known site.
 */
test("link rule R6: lookalike addresses are asked about", () => {
  const trip = goodTrip();
  firstSite(trip)["url"] = "https://bookіng.com/";
  const result = check(trip);
  expect(rulesOf(result)).toEqual(["R6 ask"]);
  expect(result.problems[0]?.message).toContain("xn--");
  expect(result.trip).not.toBeNull();
});

/**
 * What: Rules S1 and S2: no markup or hidden characters, in any text, also in unknown fields and field names.
 * How: An <img onerror> name, <script> in an unknown field and in a note, javascript: as a field name, a zero-width space,
 *      and a right-to-left override; expect each refused, with the S rule first.
 * Interface: check-trip.checkTrip → check-trip.checkTexts
 * Threat: script injection (XSS) through a trip's text; a name that reads differently than it is.
 * Hazard: code from a trip running in the app, or a misleading name; plain text is the second wall (section 14.3).
 */
test("rules S1 and S2: harmful text anywhere", () => {
  const changes: [(trip: Dictionary) => void, string][] = [
    [(trip) => (firstSite(trip)["name"] = "<img src=x onerror=alert(1)>"), "S1"],
    [(trip) => (firstSite(trip)["notes"] = "<script>alert(1)</script>"), "S1"],
    [(trip) => (firstSite(trip)["note"] = "<script>alert(1)</script>"), "S1"],
    [(trip) => (trip["javascript:alert(1)"] = 1), "S1"],
    [(trip) => (firstSite(trip)["url"] = "javascript:alert(1)"), "S1"],
    [(trip) => (firstSite(trip)["name"] = "Museum\u200BA"), "S2"],
    [(trip) => (firstSite(trip)["desc"] = "Open \u202Edaily"), "S2"],
  ];
  for (const [breakIt, rule] of changes) {
    const trip = goodTrip();
    breakIt(trip);
    const result = check(trip);
    expect(result.problems[0]?.rule, rule).toBe(rule);
    expect(result.trip).toBeNull();
  }
});

/**
 * What: Ordinary text in any language is not mistaken for harmful text.
 * How: A Hebrew name with a right-to-left mark, an emoji family (zero-width joiners), a description with
 *      new lines and "<3", Arabic, and Chinese; expect no problem.
 * Interface: check-trip.checkTrip → check-trip.checkTexts
 */
test("ordinary text in any language passes", () => {
  const trip = goodTrip();
  firstSite(trip)["name"] = "מוזיאון חיפה\u200F";
  firstSite(trip)["desc"] = "Great for kids 👨\u200D👩\u200D👧\nLine two <3\nمتحف · 博物馆";
  expect(check(trip).problems).toEqual([]);
});

/**
 * What: Unusual shapes never crash or hang the checker: they are refused with a message.
 * How: An unknown field nested 100,000 levels deep, in a trip that also has no title and a <script> field:
 *      expect only the depth problem (rule I5), since the checker stops there. Then sites as an object; legends
 *      as text; a site that is a number; NaN and Infinity (JSON writes them as null); expect a list of problems
 *      each time, never an exception.
 * Interface: check-trip.checkTrip
 */
test("unusual shapes are refused, never a crash", () => {
  const deep = "[".repeat(100_000) + "]".repeat(100_000);
  const deepTrip = goodTrip();
  delete deepTrip["title"]; // would be "no title" (I3) if the checker went on
  deepTrip["note"] = "<script>"; // would be S4 if the checker went on
  const deepText = JSON.stringify(deepTrip).replace(/^\{/, `{"deep":${deep},`);
  const deepResult = checkTrip(deepText, "own");
  expect(deepResult.problems.map((problem) => problem.message)).toEqual([
    "The trip is nested too deeply; a trip goes at most 12 levels deep.",
  ]);
  expect(deepResult.trip).toBeNull();
  const changes: ((trip: Dictionary) => void)[] = [
    (trip) => (trip["sites"] = {}),
    (trip) => (trip["legends"] = "day"),
    (trip) => (trip["sites"] = [42]),
    (trip) => (firstSite(trip)["lat"] = NaN),
    (trip) => (firstSite(trip)["lng"] = Infinity),
  ];
  for (const breakIt of changes) {
    const trip = goodTrip();
    breakIt(trip);
    const result = check(trip);
    expect(result.problems.length, breakIt.toString()).toBeGreaterThan(0);
    expect(result.trip).toBeNull();
  }
});

/**
 * What: A list far longer than any trip allows is refused at once, before the schema checks it item by item,
 *       which could freeze the phone (security review of plan PR 7, finding M1).
 * How: One entry listing 40,000 site IDs, a file under the size limit; expect one problem only, rule I5, naming
 *      the entry and its list, no trip, and an answer in well under a second (it took 3.6 s before the fix).
 * Interface: check-trip.checkTrip → check-trip.checkTexts
 * Threat: a crafted file whose check takes far longer than its size suggests (a denial of service).
 * Hazard: the app freezes for many seconds on a phone.
 */
test("a list far too long is refused at once", () => {
  const ids: string[] = [];
  for (let i = 0; i < 40_000; i++) ids.push(`x${i}`);
  const trip = goodTrip();
  trip["legends"] = [
    { id: "day", name: "Day", entries: [{ id: "day-1", name: "Day 1", color: "#E8590C", sites: ids }] },
  ];
  const text = JSON.stringify(trip);
  expect(text.length).toBeLessThan(MAX_FILE_SIZE);
  const started = performance.now();
  const result = checkTrip(text, "own");
  const took = performance.now() - started;
  expect(result.problems.map((problem) => `${problem.rule} ${problem.message}`)).toEqual([
    'I5 Entry "Day 1" has 40000 "sites"; the most a list may hold is 500.',
  ]);
  expect(result.trip).toBeNull();
  expect(took, "milliseconds").toBeLessThan(500);
});

/**
 * What: Rule R3 also refuses a shortener written with a trailing dot, or through one of its subdomains, and
 *       does not mistake another site whose name merely ends the same way (security review of plan PR 7, S1).
 * How: Links to bit.ly. (trailing dot), m.tiny.cc, and www.bit.ly; expect R3 each. A link to notbit.ly; expect
 *      no problem.
 * Interface: check-trip.checkTrip → check-trip.checkLinks
 * Threat: a shortener hidden by an equivalent form of its address.
 * Hazard: a link that hides where it really goes, such as a fake booking page.
 */
test("link rule R3: shorteners in every form", () => {
  for (const url of ["https://bit.ly./abc", "https://m.tiny.cc/abc", "https://www.bit.ly/abc"]) {
    const trip = goodTrip();
    firstSite(trip)["url"] = url;
    expect(rulesOf(check(trip)), url).toEqual(["R3 error"]);
  }
  const trip = goodTrip();
  firstSite(trip)["url"] = "https://notbit.ly/abc";
  expect(check(trip).problems).toEqual([]);
});

/**
 * What: Rule S2 also refuses the less known invisible characters, above all the tag characters, which can carry
 *       hidden instructions for an AI that reads the trip; and still allows an emoji's colour form, as in ❤️
 *       (security review of plan PR 7, finding S2).
 * How: A description with each character in turn; expect S2 each. A description with "I ❤️ tapas"; expect none.
 * Interface: check-trip.checkTrip → check-trip.checkTexts
 * Threat: text that reads differently than it is, or hidden instructions for an AI (prompt injection).
 * Hazard: a misleading name, or an AI tool that reads the trip and follows instructions the user never saw.
 */
test("rule S2: the less known invisible characters", () => {
  const hidden = [0x00ad, 0x034f, 0x115f, 0x1160, 0x180e, 0x3164, 0xffa0, 0xfff9, 0xe0001, 0xe0041, 0xe007f];
  for (const code of hidden) {
    const trip = goodTrip();
    firstSite(trip)["desc"] = `Open${String.fromCodePoint(code)}daily`;
    expect(rulesOf(check(trip)), code.toString(16)).toEqual(["S2 error"]);
  }
  const trip = goodTrip();
  firstSite(trip)["desc"] = `I ${String.fromCodePoint(0x2764, 0xfe0f)} tapas`;
  expect(check(trip).problems).toEqual([]);
});

/**
 * What: A message quotes at most 60 characters of the file's own text, so a crafted file cannot make the report
 *       unreadable; a "/" or "~" in a field's name is written as JSON Pointer does in the place shown
 *       (security review of plan PR 7, finding S3).
 * How: A site with an unknown field whose name is 10,000 characters long; expect one note, its message under 150
 *      characters, ending the name with "…". A field named "a/b~c"; expect the place "/sites/0/a~1b~0c".
 * Interface: check-trip.checkTrip → known-fields.unknownFields → shape-messages.quote, pointerPart
 * Threat: a report flooded with the file's own text.
 * Hazard: the user cannot read the report, or copy it to the AI that wrote the trip.
 */
test("messages quote at most 60 characters of the file", () => {
  const trip = goodTrip();
  firstSite(trip)["x".repeat(10_000)] = 1;
  const [note] = check(trip).problems;
  expect(note?.rule).toBe("I12");
  expect(note?.message.length ?? 0).toBeLessThan(150);
  expect(note?.message).toContain(`"${"x".repeat(60)}…"`);
  const slashed = goodTrip();
  firstSite(slashed)["a/b~c"] = 1;
  expect(check(slashed).problems[0]?.where).toBe("/sites/0/a~1b~0c");
});

/**
 * What: Rule I10 checks what a public trip's copyright and license say, not only that they are there: the
 *       copyright is not empty, and the license is one the design names for trips (security review of plan PR 7, Q1).
 * How: A public trip with an empty copyright; then with the license "whatever"; expect I10 each. With
 *      "ODbL-1.0", expect no problem. An own trip with neither; expect no problem.
 * Interface: check-trip.checkTrip (context "public")
 */
test("rule I10: what a public trip's copyright and license say", () => {
  const trip = goodTrip();
  trip["copyright"] = "  ";
  trip["license"] = "CC-BY-4.0";
  expect(rulesOf(check(trip, "public"))).toEqual(["I10 error"]);
  trip["copyright"] = "© 2026 Test";
  trip["license"] = "whatever";
  expect(check(trip, "public").problems[0]?.message).toBe(
    'A public trip\'s license must be CC-BY-4.0 or ODbL-1.0, not "whatever".',
  );
  trip["license"] = "ODbL-1.0";
  expect(check(trip, "public").problems).toEqual([]);
  expect(check(goodTrip(), "own").problems).toEqual([]);
});
