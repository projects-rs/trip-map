// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Adds or removes the review marks in a pull request's Markdown documents (skill preparing-review-guide;
// the marking itself is in tools/review-marks.ts). Never run by the build; the author runs it:
//
//   node tools/mark-review.ts mark origin/main      marks every line added or changed since origin/main,
//                                                   in every .md file the pull request changes
//   node tools/mark-review.ts unmark [file ...]     removes the marks, from the files named, or from all;
//                                                   the text is then exactly as before
//
// A test (tests/review-marks.node.spec.ts) fails while any mark is left, so a pull request cannot be
// merged before its documents are reviewed and unmarked.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { hasMarks, markLines, unmarkLines, type Changes } from "./review-marks.ts";

/** Finds a hunk's header in git's diff, "@@ -12,3 +14,5 @@": the new lines start at 14, and are 5. */
const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/** Runs git with these words, and returns what it printed. */
function git(words: string[]): string {
  return execFileSync("git", words, { encoding: "utf8" });
}

/**
 * What changed in a file since the base, from git's diff with no context lines: each part ("hunk")
 * says where its new lines start and how many there are, then lists its removed lines (-) and its
 * added lines (+). The removed lines are shown after the part's last new line.
 */
function changesIn(base: string, file: string): Changes {
  const changes: Changes = { added: new Set(), removedAfter: new Map() };
  let after = 0; // the new line the current part's removed lines are shown after
  for (const line of git(["diff", "-U0", base, "--", file]).split(/\r?\n/)) {
    const hunk = HUNK.exec(line);
    if (hunk !== null) {
      const first = Number(hunk[1]);
      const count = Number(hunk[2] ?? "1"); // no count means one line; 0 means lines were only removed
      for (let number = first; number < first + count; number++) changes.added.add(number);
      after = count === 0 ? first : first + count - 1;
      continue;
    }
    // prettier-ignore
    const isRemoved = line.startsWith("-") && !line.startsWith("---");
    if (!isRemoved) continue;
    const list = changes.removedAfter.get(after) ?? [];
    list.push(line.slice(1));
    changes.removedAfter.set(after, list);
  }
  return changes;
}

/** Reads a file as lines, and remembers its kind of line ending so it is written back the same way. */
function readLines(file: string): { lines: string[]; newline: string } {
  const text = readFileSync(file, "utf8");
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  return { lines: text.split(newline), newline };
}

/** Marks every .md file changed since the base. */
function mark(base: string): void {
  const files = git(["diff", "--name-only", "--diff-filter=AM", base, "--", "*.md"]).split("\n");
  for (const file of files) {
    if (file === "") continue; // the list ends with a new line
    const { lines, newline } = readLines(file);
    writeFileSync(file, markLines(lines, changesIn(base, file)).join(newline));
    console.log(`marked: ${file}`);
  }
}

/** Removes the marks from the files named, or from every tracked .md file that has some. */
function unmark(named: string[]): void {
  const files = named.length > 0 ? named : git(["ls-files", "*.md"]).split("\n");
  for (const file of files) {
    if (file === "" || !hasMarks(readFileSync(file, "utf8"))) continue;
    const { lines, newline } = readLines(file);
    writeFileSync(file, unmarkLines(lines).join(newline));
    console.log(`unmarked: ${file}`);
  }
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const [command, ...rest] = process.argv.slice(2);
if (command === "mark" && rest[0] !== undefined) mark(rest[0]);
else if (command === "unmark") unmark(rest);
else throw new Error("Use: node tools/mark-review.ts mark <base> | unmark [file ...]");
