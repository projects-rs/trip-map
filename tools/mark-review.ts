// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Makes marked copies of a pull request's Markdown documents for its review (skill preparing-review-guide;
// the marking itself is in tools/review-marks.ts). The real documents are never marked: each copy goes
// next to the review guide, in review-guides/, which git ignores. Never run by the build; the author runs it:
//
//   node tools/mark-review.ts mark origin/main 23   a marked copy of every .md file changed since origin/main,
//                                                   such as review-guides/pr-23-docs-DESIGN-marked.md; a third
//                                                   word names another folder for the copies. Links and images
//                                                   in a copy are pointed at the same files from its folder
//   node tools/mark-review.ts unmark <file> ...     removes the marks from the files named, such as a part
//                                                   of a copy already reviewed; the text is then exactly
//                                                   the document's new text
//
// A test (tests/review-marks.node.spec.ts) fails if a committed document holds a mark, in case a copy's
// text is ever pasted back into a real document.

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { hasMarks, markLines, relinkLines, unmarkLines, type Changes } from "./review-marks.ts";

/** Where the marked copies go: next to the review guides, a folder git ignores. */
const COPIES = "review-guides";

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

/** The marked copy's name: docs/DESIGN.md of pull request 23 is pr-23-docs-DESIGN-marked.md, in the folder given. */
function copyName(file: string, pullRequest: string, folder: string): string {
  const flat = file.replace(/\.md$/, "").replaceAll("/", "-").replace(/^\./, "");
  return `${folder}/pr-${pullRequest}-${flat}-marked.md`;
}

/**
 * Writes a marked copy of every .md file changed since the base; the documents themselves stay as they are.
 * Each copy's links and images are pointed at the same files from the copy's folder, so they keep working.
 */
function mark(base: string, pullRequest: string, folder: string): void {
  mkdirSync(folder, { recursive: true });
  const files = git(["diff", "--name-only", "--diff-filter=AM", base, "--", "*.md"]).split("\n");
  for (const file of files) {
    if (file === "") continue; // the list ends with a new line
    const { lines, newline } = readLines(file);
    const copy = copyName(file, pullRequest, folder);
    const marked = markLines(lines, changesIn(base, file));
    writeFileSync(copy, relinkLines(marked, resolve(dirname(file)), resolve(folder)).join(newline));
    console.log(`${file} → ${copy}`);
  }
}

/** Removes the marks from the files named. */
function unmark(named: string[]): void {
  for (const file of named) {
    if (!hasMarks(readFileSync(file, "utf8"))) continue;
    const { lines, newline } = readLines(file);
    writeFileSync(file, unmarkLines(lines).join(newline));
    console.log(`unmarked: ${file}`);
  }
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const [command, ...rest] = process.argv.slice(2);
// A base starting with "-" would be read by git as an instruction, such as --output=<file>, which writes
// over a file (security review of plan PR 7, finding Q3): a base is a branch or a commit, never that.
if (rest[0]?.startsWith("-")) throw new Error("The base must be a branch or a commit, such as origin/main.");
const isPullRequest = /^\d+$/.test(rest[1] ?? "");
if (command === "mark" && rest[0] !== undefined && isPullRequest) mark(rest[0], rest[1] ?? "", rest[2] ?? COPIES);
else if (command === "unmark" && rest.length > 0) unmark(rest);
else throw new Error("Use: node tools/mark-review.ts mark <base> <pull request number> [folder] | unmark <file> ...");
