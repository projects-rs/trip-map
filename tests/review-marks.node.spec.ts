// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the review marks (tools/review-marks.ts, skill preparing-review-guide): marks belong only in
// the marked copies next to the review guide, never in a committed document, and marking then unmarking
// gives a document back exactly.
// Fake data only: a made-up document; the first test only reads the repository's .md files.
import { test, expect } from "playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import {
  hasMarks,
  markLines,
  relink,
  relinkLines,
  unmarkLines,
  OLD_OPEN,
  type Changes,
} from "../tools/review-marks.ts";

/** A made-up document with each kind of line: heading, text, list, table, code block, comment. */
const DOCUMENT = [
  "<!-- a comment -->",
  "# Title",
  "",
  "A paragraph of text.",
  "",
  "- a list item",
  "  - an inner item",
  "",
  "| # | Rule | Level |",
  "| --- | --- | --- |",
  "| S1 | No markup, such as `a \\| b` | Error |",
  "",
  "```json",
  '{ "phone": "+34 900 000 000" }',
  "```",
  "",
  "Last line.",
];

/** Changes to the made-up document: line numbers count from 1, as git counts them. */
function someChanges(): Changes {
  return {
    added: new Set([2, 4, 6, 7, 11, 14]),
    removedAfter: new Map([
      [4, ["An old paragraph."]],
      [11, ["| S6 | Known harmful websites | — |"]],
      [14, ['{ "phone": "+34 932 080 414" }']],
      [17, ["a", "b", "c", "d", "e", "f"]],
    ]),
  };
}

/**
 * What: No committed document holds a review mark: marks belong only in the marked copies, in review-guides/,
 *       which git ignores; a copy's text pasted back into a document by mistake is caught here.
 * How: Read every .md file git tracks; expect none to hold a mark.
 * Interface: tools/review-marks.hasMarks ↔ the repository's documents
 */
test("no committed document holds review marks", () => {
  const files = execFileSync("git", ["ls-files", "*.md"], { encoding: "utf8" }).split("\n");
  const marked: string[] = [];
  for (const file of files) {
    if (file !== "" && hasMarks(readFileSync(file, "utf8"))) marked.push(file);
  }
  expect(marked, "documents holding review marks: marks belong only in the copies in review-guides/").toEqual([]);
});

/**
 * What: Marking, then unmarking, gives the document back exactly: every kind of line, table rows with an
 *       escaped "|", a changed code block, removed lines of each kind, and a long removal that is folded.
 * How: Mark the made-up document; expect marks, struck old lines, the code note, and a fold; unmark; expect
 *      the same lines as before.
 * Interface: tools/review-marks.markLines → unmarkLines
 */
test("marking then unmarking gives the document back exactly", () => {
  const marked = markLines(DOCUMENT, someChanges());
  const text = marked.join("\n");
  expect(text).toContain('# <mark data-review="new">Title</mark>');
  expect(text).toContain('| <mark data-review="new">S1</mark> |');
  expect(text).toContain(`| ${OLD_OPEN}S6</del> |`);
  expect(text).toContain('<mark data-review="new">Changed code below.</mark>\n```json');
  expect(text).toContain("<summary>Old text: 1 line</summary>");
  expect(text).toContain("<summary>Removed: 6 lines</summary>");
  expect(text).not.toContain(`${OLD_OPEN}{`);
  expect(unmarkLines(marked)).toEqual(DOCUMENT);
});

/**
 * What: Unusual inputs: an empty document, nothing changed, and marking twice.
 * How: Mark an empty document, and the made-up document with no changes; expect them unchanged. Mark the
 *      marked document again; expect no second mark and no second note, and unmarking still gives it back.
 * Interface: tools/review-marks.markLines, unmarkLines
 */
test("unusual inputs: empty, nothing changed, marked twice", () => {
  const none: Changes = { added: new Set(), removedAfter: new Map() };
  expect(markLines([""], none)).toEqual([""]);
  expect(markLines(DOCUMENT, none)).toEqual(DOCUMENT);
  const once = markLines(DOCUMENT, { added: new Set([2, 14]), removedAfter: new Map() });
  const twice = markLines(once, { added: new Set([2, 3, 15]), removedAfter: new Map() });
  expect(twice.join("\n").split('data-review="new"').length).toBe(once.join("\n").split('data-review="new"').length);
  expect(unmarkLines(twice)).toEqual(DOCUMENT);
});

/**
 * What: A copy's links and images point at the same files from the copy's folder, so they keep working;
 *       websites, e-mails, places in the same page, and code blocks are left as they are.
 * How: Relink lines of a made-up document in docs/ for a copy in review-guides/ and one far away; expect
 *      each target moved, its "#place" kept, and the other targets unchanged.
 * Interface: tools/review-marks.relink, relinkLines
 */
test("a copy's links and images keep pointing at the right files", () => {
  const docs = resolve("docs");
  const guides = resolve("review-guides");
  expect(relink("../icons/a.svg", docs, guides)).toBe("../icons/a.svg");
  expect(relink("ARCHITECTURE.md", docs, guides)).toBe("../docs/ARCHITECTURE.md");
  expect(relink("reviews/background.md#11-x", docs, guides)).toBe("../docs/reviews/background.md#11-x");
  // A copy in a folder next to the project's folder: the link goes out, then into the project.
  const project = basename(resolve("."));
  expect(relink("images/a.svg", docs, resolve("..", "elsewhere"))).toBe(`../${project}/docs/images/a.svg`);
  for (const kept of ["https://example.com/a", "mailto:a@example.com", "#10-decisions"]) {
    expect(relink(kept, docs, guides)).toBe(kept);
  }
  const lines = ['![A](../icons/a.svg) and <img src="images/b.svg">', "```", "[c](c.md)", "```"];
  expect(relinkLines(lines, docs, guides)).toEqual([
    '![A](../icons/a.svg) and <img src="../docs/images/b.svg">',
    "```",
    "[c](c.md)",
    "```",
  ]);
});
