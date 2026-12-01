// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Everything about the app's own version (DESIGN.md sections 11.3 and 13.9.4),
// written in one place: "version" in package.json.
//
//   node tools/check-version.ts           stage 4 of the site build: the version is
//                                         a valid number, such as 0.1.0
//   node tools/check-version.ts <base>    on every pull request, also: a change to the
//                                         app raises the version by exactly one step
//                                         from <base>, for example "origin/main"
//
// A pull request that changes only documents or tests may keep the version.
// The version is raised with npm run version:patch or version:minor, never typed
// (skill raising-version); this tool is the safety net. Exits with 1 on failure.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** The files and folders whose change means the app changed, and so needs a new version. */
const APP_PATHS = ["src", "index.html", "css", "icons", "package.json", "tsconfig.json", "tools/assemble-site.ts"];

/** A version as its three numbers: major, minor, patch. */
type Parts = [number, number, number];

/** Runs git with these arguments and returns what it prints. */
function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

/**
 * The "version" field of a package.json text.
 * Receives the file's text. Returns the version, or null if there is none.
 */
function versionIn(packageJson: string): string | null {
  const data: unknown = JSON.parse(packageJson);
  if (typeof data !== "object" || data === null) return null;
  const version: unknown = Reflect.get(data, "version");
  return typeof version === "string" ? version : null;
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
  if (current === null || !/^\d+\.\d+\.\d+$/.test(current)) {
    throw new Error(`package.json must give the app an exact version like "0.1.0", not ${String(current)}`);
  }
  return current;
}

/**
 * The pull request's check: a changed app raises the version by exactly one step from the base.
 * Receives the base commit and the PR's (already valid) version. Returns nothing; exits with 1 on failure.
 */
function checkRaised(base: string, current: string): void {
  const changed = git("diff", "--name-only", base, "HEAD", "--", ...APP_PATHS).trim();
  let previous: string | null = null;
  try {
    previous = versionIn(git("show", `${base}:package.json`));
  } catch {
    // The base has no package.json yet (before the first app code): any valid version is new.
  }
  if (changed === "") {
    console.log(`The app is unchanged (documents or tests only): version ${current} may stay.`);
  } else if (previous === null || isOneStep(current, previous)) {
    console.log(`The app changed, and its version rises from ${previous ?? "none"} to ${current}.`);
  } else {
    const changedFiles = changed.split("\n").join(", ");
    console.error(`The app changed (${changedFiles}), but its version is ${current}.`);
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
