// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Types only: describes src/format/trip-shape.cjs, the schema's checker that tools/compile-schema.ts
// writes on every build (DESIGN.md section 13.9.5), so the compiler knows what it returns.

import type { Trip } from "./trip.ts";

/** One way a trip breaks the schema, as Ajv reports it. */
export type ShapeError = {
  /** Where in the file, such as "/sites/3/lat"; "" for the whole trip. */
  instancePath: string;
  /** The schema's rule that failed, such as "required", "maximum", "pattern". */
  keyword: string;
  /** The rule's details, such as { missingProperty: "lat" } or { limit: 90 }. */
  params: Record<string, unknown>;
  message?: string;
};

/** The field names of each kind of object in the format, read from the schema by the build (rule I12). */
export type KnownFields = {
  trip: string[];
  place: string[];
  view: string[];
  area: string[];
  site: string[];
  hours: string[];
  legend: string[];
  entry: string[];
};

/**
 * Checks a trip against the schema. A true tells the compiler the data is a Trip: the schema and
 * src/format/trip.ts describe the same fields.
 *
 * A function that is also an object with fields: in JavaScript, as in Python, every function is an
 * object, and can carry fields of its own (in C++, only a functor or a lambda can). There is no class.
 * It is made once, when the app loads this module, and lives until the app closes; every file that
 * imports it gets the same one.
 *
 * Two moments, not to be mixed up:
 * - The build (tools/compile-schema.ts, on the laptop or on GitHub): Ajv reads the schema and WRITES
 *   this function, a long list of if-checks, into trip-shape.cjs, like a code generator. No trip is
 *   checked and no problem is made then, and Ajv itself never reaches the phone.
 * - Run time (on the phone, each time a trip is added): the written function runs on that trip's
 *   data; each check that fails makes one ShapeError and adds it to the list in errors.
 * The types in this file exist only for the TypeScript compiler: the build removes them, and the
 * compiler trusts them without reading trip-shape.cjs; the tests would show a mismatch.
 */
declare const checkShape: ((data: unknown) => data is Trip) & {
  /**
   * The problems found by the LAST call, like C's errno: not set in our code, but by the generated
   * function itself, on its last line (validate20.errors = vErrors), so read it right after the call,
   * before anything calls checkShape again. Three states:
   * - undefined (the field is missing): before the first call; hence the "?";
   * - a list of every problem in the file just checked, never empty: after a false. It collects all
   *   of them (Ajv's allErrors option), not only the first, but only for that one call;
   * - null: after a true. Each call starts again from null, so earlier calls leave nothing here.
   */
  errors?: ShapeError[] | null;
  /** The fields of each kind of object in the same schema, for rule I12; set once, never changes. */
  knownFields: KnownFields;
  /** The longest list the same schema allows anywhere (500 sites); a longer list is refused first. */
  longestList: number;
};
export default checkShape;
