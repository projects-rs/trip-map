// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Turns the schema checker's findings (Ajv's, such as "/sites/3/lat must be <= 90") into the
// trip checker's plain words, such as: Site "Café X": "lat" must be at most 90.
// Rules I3, I4, I5, and I8 of DESIGN.md section 10.2, and link rule R1 of section 14.3.2, are written in the
// schema; this file only says them in words a person understands, and names the site or entry they are about.

import type { ShapeError } from "./trip-shape.cjs";
import type { Problem } from "./check-trip.ts";
import { FORMAT_VERSION } from "./trip.ts";
import iconSet from "../../icons/icons.json" with { type: "json" };

/** An example of one day's opening hours, used by every message about hours. */
const HOURS_EXAMPLE = "09:00-18:00";

/** How a value that breaks a pattern should look, by field name: the hint the message gives. */
const LOOKS_LIKE: Record<string, string> = {
  mon: HOURS_EXAMPLE,
  tue: HOURS_EXAMPLE,
  wed: HOURS_EXAMPLE,
  thu: HOURS_EXAMPLE,
  fri: HOURS_EXAMPLE,
  sat: HOURS_EXAMPLE,
  sun: HOURS_EXAMPLE,
  color: "#E8590C",
  country: 'two capital letters, such as "ES"',
  timezone: '"Europe/Madrid"',
  id: 'lowercase letters, digits, and hyphens, such as "day-1"',
  icon: 'an icon ID, such as "museum"',
  formatVersion: `"${FORMAT_VERSION}"`, // the versions from their one source each: trip.ts, icons.json
  iconSetVersion: `"${iconSet.iconSetVersion}"`,
  phone: '"+34 900 000 000"',
  whatsapp: '"+34 600 000 000", with its country code',
  email: '"info@example.com"',
  created: '"2026-12-02T18:30:00Z"',
  changed: '"2026-12-02T18:30:00Z"',
  uid: "a UUID, or leave it out: the app adds one",
  license: 'an SPDX code, such as "CC-BY-4.0"',
};

/** The schema's name for a type, in plain words. */
const TYPE_WORDS: Record<string, string> = {
  string: "text",
  number: "a number",
  integer: "a whole number",
  boolean: "true or false",
  array: "a list",
  object: "a group of fields { }",
};

/** The most characters of the file's own text a message quotes; longer is cut, with "…" after it. */
export const MAX_QUOTE = 60;

/**
 * A text from the file, as a message quotes it: cut at MAX_QUOTE characters, so a broken or crafted file
 * cannot make a report too long to read (security review of plan PR 7, finding S3).
 */
export function quote(text: string): string {
  return text.length > MAX_QUOTE ? `${text.slice(0, MAX_QUOTE)}…` : text;
}

/** A name as one part of a place in the file, as JSON Pointer writes it: "/" as "~1", "~" as "~0". */
export function pointerPart(name: string): string {
  return name.replaceAll("~", "~0").replaceAll("/", "~1");
}

/** Reads the value at a path such as "/sites/3" in the parsed file; undefined when it is not there. */
function valueAt(data: unknown, parts: string[]): unknown {
  let value = data;
  for (const part of parts) {
    // prettier-ignore
    if ((typeof value !== "object") || (value === null)) return undefined;
    value = Reflect.get(value, part);
  }
  return value;
}

/** The "name" of the object at a path, when it has one as text. */
function nameAt(data: unknown, parts: string[]): string | undefined {
  const name = valueAt(data, [...parts, "name"]);
  return typeof name === "string" ? name : undefined;
}

/** Names one item of a list by its "name", or by its place in the list (Site 4) when it has none. */
function itemName(kind: string, data: unknown, parts: string[]): string {
  const name = nameAt(data, parts);
  const place = Number(parts[parts.length - 1]) + 1;
  return name === undefined ? `${kind} ${place}` : `${kind} "${quote(name)}"`;
}

/**
 * Who a path is about, in words: Site "Café X", Entry "Day 1", Legend "Day", or "The trip".
 * Only the start of the path is read: sites and legends are always top-level lists, and entries are
 * only inside legends (DESIGN.md section 10, "Fixed in every format version", rules 1 to 5).
 *
 * @param path  A path in the file, such as "/sites/3/lat"; "" for the whole trip.
 */
export function ownerOf(path: string, data: unknown): string {
  const parts = path.split("/").slice(1);
  const isListItem = /^\d+$/.test(parts[1] ?? "");
  // prettier-ignore
  const isEntry = (parts[2] === "entries") && /^\d+$/.test(parts[3] ?? "");
  // prettier-ignore
  if ((parts[0] === "sites") && isListItem) return itemName("Site", data, parts.slice(0, 2));
  // prettier-ignore
  if ((parts[0] === "legends") && isEntry) return itemName("Entry", data, parts.slice(0, 4));
  // prettier-ignore
  if ((parts[0] === "legends") && isListItem) return itemName("Legend", data, parts.slice(0, 2));
  return "The trip";
}

/** The field a path ends in, such as "lat" for "/sites/3/lat"; a list's index is skipped. */
function fieldOf(path: string): string {
  const parts = path.split("/");
  let field = "";
  for (const part of parts) {
    if (!/^\d+$/.test(part)) field = part; // a part made of digits only is a place in a list
  }
  return field;
}

/** What a message is built from: who it is about, the field, and the schema rule's details. */
type Finding = { owner: string; field: string; params: Record<string, unknown> };

/** A message in plain words, and the rule of DESIGN.md section 10.2 it is about. */
type Said = { rule: string; text: string };

/** How each kind of schema finding is said, by the schema keyword that failed. */
const SAY: Record<string, (finding: Finding) => Said> = {
  required: ({ owner, params }) => ({ rule: "I3", text: `${owner} has no "${String(params["missingProperty"])}".` }),
  type: ({ owner, field, params }) => {
    const type = String(params["type"]);
    return { rule: "I3", text: `${owner}: "${field}" should be ${TYPE_WORDS[type] ?? type}.` };
  },
  pattern: ({ owner, field }) => patternProblem(owner, field),
  minimum: ({ owner, field, params }) => ({
    rule: "I4",
    text: `${owner}: "${field}" must be at least ${String(params["limit"])}.`,
  }),
  maximum: ({ owner, field, params }) => ({
    rule: "I4",
    text: `${owner}: "${field}" must be at most ${String(params["limit"])}.`,
  }),
  minLength: ({ owner, field }) => ({ rule: "I3", text: `${owner}: "${field}" is empty.` }),
  maxLength: ({ owner, field, params }) => ({
    rule: "I5",
    text: `${owner}: "${field}" is too long; the most is ${String(params["limit"])} characters.`,
  }),
  minItems: ({ owner, field, params }) => ({
    rule: "I3",
    text: `${owner} needs at least ${String(params["limit"])} in "${field}".`,
  }),
  maxItems: ({ owner, field, params }) => ({
    rule: "I5",
    text: `${owner} has too many "${field}"; the most is ${String(params["limit"])}.`,
  }),
  uniqueItems: ({ owner }) => ({ rule: "I8", text: `${owner} lists the same site twice.` }),
  oneOf: ({ owner }) => ({
    rule: "I4",
    text: `${owner}: "hours" should be "always", or hours per day such as "mon": "${HOURS_EXAMPLE}".`,
  }),
};

/** Says one schema finding in plain words; a kind not in SAY gets Ajv's own words. */
function describe(error: ShapeError, data: unknown): Said {
  const finding = {
    owner: ownerOf(error.instancePath, data),
    field: fieldOf(error.instancePath),
    params: error.params,
  };
  const say = SAY[error.keyword];
  if (say !== undefined) return say(finding);
  return { rule: "I4", text: `${finding.owner}: "${finding.field}" ${error.message ?? "is not valid"}.` };
}

/**
 * A value that breaks its pattern: a link that is not https (R1, section 14.3.2), or a value written the
 * wrong way (I4).
 */
function patternProblem(owner: string, field: string): Said {
  if (field === "url") return { rule: "R1", text: `${owner}: links must start with https://.` };
  const hint = LOOKS_LIKE[field];
  if (hint === undefined) return { rule: "I4", text: `${owner}: "${field}" is not written the right way.` };
  return { rule: "I4", text: `${owner}: "${field}" should look like ${hint}.` };
}

/**
 * Says whether a finding only repeats another. Opening hours are either "always" or a group of days
 * (the schema's oneOf), so one mistake in them makes Ajv report up to three findings at the same place:
 * keep the clearest one, the deeper finding ("mon" is wrong) when there is one, else the oneOf.
 */
function isRepeat(error: ShapeError, all: ShapeError[]): boolean {
  // prettier-ignore
  if ((error.keyword === "const") || (error.keyword === "type")) {
    return all.some((other) => (other.keyword === "oneOf") && (other.instancePath === error.instancePath));
  }
  if (error.keyword === "oneOf") {
    return all.some((other) => other.instancePath.startsWith(error.instancePath + "/"));
  }
  return false;
}

/**
 * Turns every schema finding into a problem of level Error, the same finding said once.
 *
 * @param errors  The schema checker's findings.
 * @param data  The parsed file, to name the sites and entries in the messages.
 * @param problems  The list the problems are added to.
 */
export function shapeProblems(errors: ShapeError[], data: unknown, problems: Problem[]): void {
  for (const error of errors) {
    if (isRepeat(error, errors)) continue;
    const { rule, text } = describe(error, data);
    problems.push({ rule, level: "error", where: error.instancePath, message: text });
  }
}
