// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Everything about the app's own version (DESIGN.md section 11.3; docs/CI.md section 3.4),
// written in one place: "version" in package.json.
//
//   node tools/check-version.ts           stage 4 of the site build: the version is
//                                         a valid number, such as 0.1.0
//   node tools/check-version.ts <base>    on every pull request, also: a change to the
//                                         app raises the version by exactly one step
//                                         from <base>, for example "origin/main"
//
// A pull request that changes only documents, tests, workflows, or the build and
// test tools that never reach the phone may keep the version.
// The version is raised with npm run version:patch or version:minor, never typed
// (skill raising-version); this tool is the safety net. Exits with 1 on failure.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fieldIn, versionIn } from "./package-fields.ts";

/** The files and folders whose change means the app changed, and so needs a new version. */
const APP_PATHS = [
  "src",
  "index.html",
  "css",
  "icons",
  "manifest.webmanifest",
  "app-icon",
  "tsconfig.json",
  "tools/assemble-site.ts",
];

/**
 * The lines of package.json that can change what the phone downloads: the packages packed
 * into the app or building it, and the command that packs it. Any other line (test and
 * check tools, their scripts) leaves the app as it was (docs/CI.md section 3.4).
 * A library packed into the app is added here (skill adding-libraries).
 */
const APP_FIELDS: [string, string][] = [
  ["devDependencies", "leaflet"],
  ["devDependencies", "esbuild"],
  ["scripts", "bundle"],
];

/** A version as its three numbers: major, minor, patch. */
type Parts = [number, number, number];

/** Runs git with these arguments and returns what it prints. */
function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

/**
 * Splits a version into its three numbers.
 * Receives a version such as "1.2.3". Returns [1, 2, 3]; stops unless it is three whole numbers.
 */
function parts(version: string): Parts {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (match === null) throw new Error(`"${version}" is not a version like 1.2.3`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Whether a version is exactly one step above another: a patch, a minor, or a major step.
 * Receives the new and the old version. Returns true for 0.1.0 → 0.1.1, 0.2.0, or 1.0.0; false otherwise.
 */
function isOneStep(next: string, previous: string): boolean {
  const [a, b, c] = parts(previous);
  const steps = [`${a}.${b}.${c + 1}`, `${a}.${b + 1}.0`, `${a + 1}.0.0`];
  return steps.includes(next);
}

/**
 * Stage 4: the version in package.json is valid.
 * Receives nothing. Returns the version; stops the build if it is missing or not three numbers.
 */
function checkCurrent(): string {
  const current = versionIn(readFileSync("package.json", "utf8"));
  // prettier-ignore
  if ((current === null) || !/^\d+\.\d+\.\d+$/.test(current)) {
    throw new Error(`package.json must give the app an exact version like "0.1.0", not ${String(current)}`);
  }
  return current;
}

/**
 * The base's package.json text, or null when the base has none yet (before the first app code).
 * Receives the base commit.
 */
function basePackageJson(base: string): string | null {
  try {
    return git("show", `${base}:package.json`);
  } catch {
    return null; // git show fails when the file is not in the base: any valid version is then new
  }
}

/**
 * What changed in the app since the base: its files (APP_PATHS) and its lines of package.json (APP_FIELDS).
 * Receives the base commit and the base's package.json text. Returns one entry per change; empty if none.
 */
function appChanges(base: string, baseJson: string | null): string[] {
  const changes: string[] = [];
  const files = git("diff", "--name-only", base, "HEAD", "--", ...APP_PATHS).trim();
  if (files !== "") changes.push(...files.split("\n"));

  const currentJson = readFileSync("package.json", "utf8");
  for (const [section, name] of APP_FIELDS) {
    const before = baseJson === null ? null : fieldIn(baseJson, section, name);
    const now = fieldIn(currentJson, section, name);
    if (before !== now) changes.push(`package.json ${section}.${name}`);
  }
  return changes;
}

/**
 * The pull request's check: a changed app raises the version by exactly one step from the base.
 * Receives the base commit and the PR's (already valid) version. Returns nothing; exits with 1 on failure.
 */
function checkRaised(base: string, current: string): void {
  const baseJson = basePackageJson(base);
  const previous = baseJson === null ? null : versionIn(baseJson);
  const changes = appChanges(base, baseJson);
  // A new package.json has no previous version; otherwise the version must rise by one step.
  // prettier-ignore
  const isRaisedRight = (previous === null) || isOneStep(current, previous);
  if (changes.length === 0) {
    console.log(`The app is unchanged (documents, tests, or tools only): version ${current} may stay.`);
  } else if (isRaisedRight) {
    console.log(`The app changed, and its version rises from ${previous ?? "none"} to ${current}.`);
  } else {
    console.error(`The app changed (${changes.join(", ")}), but its version is ${current}.`);
    console.error(
      `Raise it one step from ${previous}: npm run version:patch for a fix, version:minor for a feature ` +
        `(skill raising-version, DESIGN.md section 11.3).`,
    );
    process.exit(1);
  }
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const current = checkCurrent();
const base = process.argv[2]; // given only on a pull request: the commit it starts from
if (base === undefined) {
  console.log(`app version ${current}: a valid number`);
} else {
  checkRaised(base, current);
}
