// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Bad-input tests of tools/package-fields.ts, which reads package.json for the
// version check (DESIGN.md sections 11.3 and 13.4; docs/CI.md section 3.4). They call the
// functions directly, in Node, with no page: run once, not once per phone.
// Fake data only: small package.json texts written here.
import { test, expect } from "playwright/test";
import { fieldIn, versionIn } from "../tools/package-fields.ts";

/** A small, valid package.json text, as the app's own is shaped. */
const VALID = JSON.stringify({
  version: "0.1.0",
  scripts: { bundle: "esbuild src/main.ts --bundle" },
  devDependencies: { leaflet: "1.9.4", playwright: "1.63.0" },
});

/**
 * What: The fields the version check compares are read from a valid package.json.
 * How: Read the version, a library's version, and the bundle command from VALID;
 *      expect exactly the texts written there.
 * Interface: tools/check-version.ts → package-fields.versionIn / fieldIn
 */
test("reads the version and single fields of a valid package.json", () => {
  expect(versionIn(VALID)).toBe("0.1.0");
  expect(fieldIn(VALID, "devDependencies", "leaflet")).toBe("1.9.4");
  expect(fieldIn(VALID, "scripts", "bundle")).toBe("esbuild src/main.ts --bundle");
});

/**
 * What: A field that is missing, or a section that is missing or not an object, reads as null.
 * How: Ask for a package that is not listed, a section that is not there, and a
 *      section that is text, a list, or null; expect null each time, never a crash.
 * Interface: tools/check-version.ts → package-fields.fieldIn
 */
test("a missing field or section reads as null", () => {
  expect(fieldIn(VALID, "devDependencies", "esbuild")).toBeNull();
  expect(fieldIn(VALID, "dependencies", "leaflet")).toBeNull();
  expect(fieldIn(JSON.stringify({ devDependencies: "leaflet" }), "devDependencies", "leaflet")).toBeNull();
  expect(fieldIn(JSON.stringify({ devDependencies: ["leaflet"] }), "devDependencies", "0")).toBeNull();
  expect(fieldIn(JSON.stringify({ devDependencies: null }), "devDependencies", "leaflet")).toBeNull();
});

/**
 * What: A field of the wrong type reads as null, so a check never compares a number or an object as a version.
 * How: Give the version and a library's version as a number, an object, true, and null; expect null.
 * Interface: tools/check-version.ts → package-fields.versionIn / fieldIn
 */
test("a field of the wrong type reads as null", () => {
  expect(versionIn(JSON.stringify({ version: 1 }))).toBeNull();
  expect(versionIn(JSON.stringify({ version: { major: 0 } }))).toBeNull();
  expect(fieldIn(JSON.stringify({ devDependencies: { leaflet: true } }), "devDependencies", "leaflet")).toBeNull();
  expect(fieldIn(JSON.stringify({ devDependencies: { leaflet: null } }), "devDependencies", "leaflet")).toBeNull();
});

/**
 * What: Names every object has by inheritance are not taken for fields of package.json.
 * How: Ask for "constructor", "toString", and "__proto__" in a section; expect null.
 * Interface: tools/check-version.ts → package-fields.fieldIn
 * Threat: A field name that reaches an object's built-in properties (prototype pollution).
 * Hazard: A check that reads a built-in function as a package's version, or compares it wrongly.
 */
test("inherited names are not read as fields", () => {
  expect(fieldIn(VALID, "devDependencies", "constructor")).toBeNull();
  expect(fieldIn(VALID, "devDependencies", "toString")).toBeNull();
  expect(fieldIn(VALID, "devDependencies", "__proto__")).toBeNull();
});

/**
 * What: Text that is not a JSON object stops with a clear error, never a crash with an unclear one.
 * How: Read broken JSON, an empty text, a list, a number, and null; expect an Error naming package.json.
 * Interface: tools/check-version.ts → package-fields.versionIn / fieldIn
 */
test("text that is not a JSON object is refused with a clear error", () => {
  expect(() => versionIn("{ broken")).toThrow(/package.json is not valid JSON/);
  expect(() => versionIn("")).toThrow(/package.json is not valid JSON/);
  expect(() => versionIn("[1, 2]")).toThrow(/package.json must hold a JSON object/);
  expect(() => fieldIn("42", "scripts", "bundle")).toThrow(/package.json must hold a JSON object/);
  expect(() => fieldIn("null", "scripts", "bundle")).toThrow(/package.json must hold a JSON object/);
});
