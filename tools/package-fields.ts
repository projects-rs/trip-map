// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Reads single fields of a package.json text, for tools/check-version.ts
// (DESIGN.md section 11.3; docs/CI.md section 3.4). A module of its own, so the bad-input
// tests can call these functions without running the version check itself.

/**
 * The text of a package.json, read as a JSON object.
 * Receives the file's text. Returns the object; stops with a clear error if the text is not a JSON object.
 */
function parsed(packageJson: string): object {
  let data: unknown;
  try {
    data = JSON.parse(packageJson);
  } catch (error) {
    throw new Error(`package.json is not valid JSON: ${String(error)}`);
  }
  // prettier-ignore
  if ((typeof data !== "object") || (data === null) || Array.isArray(data)) {
    throw new Error("package.json must hold a JSON object");
  }
  return data;
}

/**
 * The "version" field of a package.json text.
 * Receives the file's text. Returns the version, or null if there is none or it is not text.
 */
export function versionIn(packageJson: string): string | null {
  const version: unknown = Reflect.get(parsed(packageJson), "version");
  return typeof version === "string" ? version : null;
}

/**
 * One field inside a section of a package.json text, such as devDependencies → leaflet.
 * Receives the file's text, the section, and the field's name. Returns its text, or null if it is not there or not text.
 */
export function fieldIn(packageJson: string, section: string, name: string): string | null {
  const group: unknown = Reflect.get(parsed(packageJson), section);
  // prettier-ignore
  if ((typeof group !== "object") || (group === null) || Array.isArray(group)) return null; // a section is an object
  if (!Object.hasOwn(group, name)) return null; // not inherited names such as "constructor"
  const value: unknown = Reflect.get(group, name);
  return typeof value === "string" ? value : null;
}
