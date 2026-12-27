// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Part of stage 3 of the site build (docs/CI.md section 3.3; DESIGN.md section 14.3): checks
// package-lock.json, the list of every package npm installs with its checksum.
// A pull request could point a package at another copy, with a matching new
// checksum, in a long file reviewers rarely read. So every package must come
// from npm's own registry, over https, with a checksum.
//
// Run with: node tools/check-lockfile.ts   (part of npm run build; exits with 1 on a problem)
import { readFileSync } from "node:fs";

/** The only place packages may come from: npm's own registry. */
const REGISTRY = "https://registry.npmjs.org/";

/** A SHA-512 checksum, the kind npm writes: "sha512-" then the fingerprint. */
const CHECKSUM = /^sha512-[A-Za-z0-9+/]+={0,2}$/;

/** Reads a JSON value's field when the value is an object; returns undefined otherwise. */
function field(value: unknown, name: string): unknown {
  // prettier-ignore
  if ((typeof value !== "object") || (value === null)) return undefined;
  return Reflect.get(value, name);
}

/** Says what is wrong with one package entry, or returns null. Our own project ("") and local links are skipped. */
function entryProblem(path: string, entry: unknown): string | null {
  if (path === "") return null; // our own project, the first entry
  if (field(entry, "link") === true) return null; // a folder on this computer, not downloaded

  const resolved = field(entry, "resolved");
  // prettier-ignore
  if ((typeof resolved !== "string") || !resolved.startsWith(REGISTRY)) {
    return `${path}: comes from ${String(resolved)}, not from ${REGISTRY}`;
  }
  const integrity = field(entry, "integrity");
  // prettier-ignore
  if ((typeof integrity !== "string") || !CHECKSUM.test(integrity)) {
    return `${path}: has no sha512 checksum`;
  }
  return null;
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const lock: unknown = JSON.parse(readFileSync("package-lock.json", "utf8"));
if (field(lock, "lockfileVersion") !== 3) {
  throw new Error("package-lock.json must be lockfileVersion 3 (npm 9 or later)");
}
const packages = field(lock, "packages");
// prettier-ignore
if ((typeof packages !== "object") || (packages === null)) {
  throw new Error('package-lock.json has no "packages"');
}

const entries = Object.entries(packages);
const problems: string[] = [];
for (const [path, entry] of entries) {
  const problem = entryProblem(path, entry);
  if (problem !== null) problems.push(problem);
}

for (const problem of problems) {
  console.error(`package-lock.json: ${problem}`);
}
console.log(`Checked ${entries.length - 1} package(s) in package-lock.json: ${problems.length} problem(s).`);

if (problems.length > 0) {
  process.exit(1); // stops npm run build
}
