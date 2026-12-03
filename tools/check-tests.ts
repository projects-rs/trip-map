// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks the test files themselves (DESIGN.md section 13.4), on every pull request:
//   1. Every test starts with a description block holding What, How, and
//      Interface (section 13.4.1), so none slips in without one.
//   2. No test file contains a real address: the published app, the trip
//      database, or GitHub's address for changing them. Tests use fake data only.
// Run with: node tools/check-tests.ts   (exits with 1 if a check fails)

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const TEST_DIR = "tests";

/** Addresses a test must never contain (section 13.4, "How the rule is enforced"). */
const FORBIDDEN = [
  "projects-rs.github.io", // the published app and trip-db
  "github.com/projects-rs", // the repositories themselves
  "api.github.com", // GitHub's address for changing them
  "firebaseio.com", // a real Firebase database
  "firebasedatabase.app",
];

/** Fields every description block must hold (section 13.4.1). */
const REQUIRED_FIELDS = ["What:", "How:", "Interface:"];

/**
 * Finds the problems in one test file.
 * @param path  The file's path.
 * @returns  One line per problem; empty when the file is fine.
 */
function problemsIn(path: string): string[] {
  const text = readFileSync(path, "utf8");
  const problems: string[] = [];

  for (const address of FORBIDDEN) {
    if (text.includes(address)) problems.push(`${path}: contains the real address "${address}"`);
  }

  // Each test(...) call, and the text just before it back to the previous test. A test may be
  // indented (inside test.describe) and its name in any quotes. test.describe, test.beforeEach
  // and the like are not tests: only test(...) and its variants .only, .skip, .fixme, .fail.
  const testCall = /^[ \t]*test(?:\.(?:only|skip|fixme|fail))?\(\s*(["'`])(.+?)\1/gm;
  let previousEnd = 0;
  for (const match of text.matchAll(testCall)) {
    const before = text.slice(previousEnd, match.index);
    const blockStart = before.lastIndexOf("/**"); // the last description block before the test
    const block = blockStart >= 0 ? before.slice(blockStart) : "";
    const isClosed = block.trimEnd().endsWith("*/"); // nothing but spaces between the block and the test
    const missing = REQUIRED_FIELDS.filter((field) => !block.includes(field));
    // prettier-ignore
    if (!isClosed || (missing.length > 0)) {
      problems.push(`${path}: test "${match[2]}" needs a description block with ${REQUIRED_FIELDS.join(", ")}`);
    }
    previousEnd = (match.index ?? 0) + match[0].length;
  }
  return problems;
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const files: string[] = [];
for (const name of readdirSync(TEST_DIR)) {
  if (name.endsWith(".ts")) files.push(join(TEST_DIR, name));
}

const problems: string[] = [];
for (const file of files) {
  problems.push(...problemsIn(file));
}

for (const problem of problems) {
  console.error(problem);
}
console.log(`Checked ${files.length} test file(s): ${problems.length} problem(s).`);

if (problems.length > 0) {
  process.exit(1); // stops npm run build
}
