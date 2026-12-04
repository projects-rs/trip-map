// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Part of build stage 5 (DESIGN.md section 13.9.5): turns the trip schema into plain JavaScript,
// src/format/trip-shape.cjs, which the trip checker imports and esbuild packs into the app,
// with the list of fields the format knows (rule I12).
// Ajv, the standard JSON Schema checker, does it here, on the laptop or on GitHub, so the phone
// gets only the finished checker, never Ajv's compiler, which builds code at run time
// (new Function) and is forbidden by the security policy (DESIGN.md sections 13.6 and 14.3).
// The written file is build output, rebuilt on every build and never committed (.gitignore).
//
// Run with: node tools/compile-schema.ts   (part of npm run build)

import { readFileSync, writeFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import standaloneCode from "ajv/dist/standalone/index.js";
import { FORMAT_VERSION } from "../src/format/trip.ts";

const SCHEMA_FILE = `schema/trip-${FORMAT_VERSION}.json`;
const OUTPUT_FILE = "src/format/trip-shape.cjs";

// allErrors: list every problem, not only the first. code.source: keep the code as text, to write it out.
// A CommonJS file (.cjs), because Ajv's written code loads its two small helpers with require().
const ajv = new Ajv2020({ allErrors: true, code: { source: true } });
const schema: unknown = JSON.parse(readFileSync(SCHEMA_FILE, "utf8"));
// prettier-ignore
if ((typeof schema !== "object") || (schema === null)) {
  throw new Error(`${SCHEMA_FILE} is not a JSON object`);
}
const checkShape = ajv.compile(schema);
const code = standaloneCode.default(ajv, checkShape);

/** Reads one field of a part of the schema; stops the build if the part is not an object. */
function partOf(part: unknown, name: string | number): unknown {
  // prettier-ignore
  if ((typeof part !== "object") || (part === null)) {
    throw new Error(`${SCHEMA_FILE}: no "${name}" where expected`);
  }
  return Reflect.get(part, name);
}

/** The field names a part of the schema lists in its "properties", such as the fields of a site. */
function fieldNames(part: unknown): string[] {
  const properties = partOf(part, "properties");
  // prettier-ignore
  if ((typeof properties !== "object") || (properties === null)) {
    throw new Error(`${SCHEMA_FILE}: "properties" missing`);
  }
  return Object.keys(properties);
}

// The fields of each kind of object, for rule I12 (src/format/known-fields.ts): read here, from the schema
// of FORMAT_VERSION, so the trip's version is written in one place only, src/format/trip.ts.
const defs = partOf(schema, "$defs");
const knownFields = {
  trip: fieldNames(schema),
  place: fieldNames(partOf(defs, "place")),
  view: fieldNames(partOf(defs, "view")),
  area: fieldNames(partOf(defs, "area")),
  site: fieldNames(partOf(defs, "site")),
  hours: fieldNames(partOf(partOf(partOf(defs, "hours"), "oneOf"), 1)), // "always", or a group of days
  legend: fieldNames(partOf(defs, "legend")),
  entry: fieldNames(partOf(defs, "entry")),
};

/**
 * The longest list the schema allows anywhere (its largest "maxItems", 500 sites): the trip checker refuses
 * a longer list before the schema sees it, since checking a list far over its limit can freeze the phone
 * (security review of plan PR 7, finding M1). Read here, so the number is written only in the schema.
 */
function longestList(root: unknown): number {
  let longest = 0;
  const toVisit: unknown[] = [root];
  let next = toVisit.pop();
  while (next !== undefined) {
    if (typeof next === "object" && next !== null) {
      const most: unknown = Reflect.get(next, "maxItems");
      if (typeof most === "number") longest = Math.max(longest, most);
      toVisit.push(...Object.values(next));
    }
    next = toVisit.pop();
  }
  if (longest === 0) throw new Error(`${SCHEMA_FILE}: no "maxItems" anywhere`);
  return longest;
}

const header = `// Written by tools/compile-schema.ts from ${SCHEMA_FILE}: never edit.`;
const knownLine = `module.exports.knownFields = ${JSON.stringify(knownFields)};`;
const longestLine = `module.exports.longestList = ${longestList(schema)};`;
writeFileSync(OUTPUT_FILE, `${header}\n${code}\n${knownLine}\n${longestLine}\n`);
console.log(`${SCHEMA_FILE} → ${OUTPUT_FILE}`);
