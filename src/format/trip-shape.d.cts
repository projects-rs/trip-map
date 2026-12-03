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
 * Checks a trip against the schema; after a false, its errors field lists every problem. A true tells
 * the compiler the data is a Trip: the schema and src/format/trip.ts describe the same fields.
 * knownFields: the fields of the same schema, for rule I12.
 */
declare const checkShape: ((data: unknown) => data is Trip) & {
  errors?: ShapeError[] | null;
  knownFields: KnownFields;
};
export default checkShape;
