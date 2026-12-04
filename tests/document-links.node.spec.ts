// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Every link and image in the committed Markdown documents points to something that exists: a file of the
// repository, and, for a link to a heading ("background.md#11-reviewing-sensitive-files"), that heading.
// A renamed file or heading would otherwise break links silently (the owner's request, 2026-12-04).
// The test only reads the repository's files.
import { test, expect } from "playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

/** Finds a link's or an image's target: Markdown's ](target), HTML's src="target" or href="target". */
const LINK_TARGET = /\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g;

/** Finds a target that is not a file of the repository: a website, an e-mail, or a path from the root. */
const NOT_A_FILE = /^(?:[a-z][a-z0-9+.-]*:|\/)/i;

/** Finds a code block's fence line, ``` or ~~~. */
const FENCE = /^\s*(```|~~~)/;

/** Finds an inline code span, such as `a](b)`: its text is code, not a link. */
const CODE_SPAN = /`[^`]*`/g;

/** Finds a heading line, and its text. */
const HEADING = /^#{1,6}\s+(.*)$/;

/** The lines of a document that are text: outside code blocks, with inline code removed. */
function textLines(file: string): { number: number; text: string }[] {
  const found: { number: number; text: string }[] = [];
  let isInBlock = false;
  for (const [index, line] of readFileSync(file, "utf8").split(/\r?\n/).entries()) {
    if (FENCE.test(line)) {
      isInBlock = !isInBlock;
      continue;
    }
    if (!isInBlock) found.push({ number: index + 1, text: line.replace(CODE_SPAN, "") });
  }
  return found;
}

/**
 * A heading's anchor, as GitHub and VS Code make it: lowercase, without formatting, links, or punctuation,
 * and with spaces as "-". "## 11. Reviewing sensitive files" gives "11-reviewing-sensitive-files".
 */
function anchorOf(heading: string): string {
  // HTML tags are removed until none is left: removing once could join the pieces of "<<b>x>" into a new tag.
  let withoutTags = heading;
  let before = "";
  while (withoutTags !== before) {
    before = withoutTags;
    withoutTags = withoutTags.replace(/<[^>]*>/g, "");
  }
  const plain = withoutTags.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  return plain
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** Every heading anchor of a document; a repeated heading gets "-1", "-2", as GitHub does. */
function anchorsIn(file: string): Set<string> {
  const anchors = new Set<string>();
  const seen = new Map<string, number>();
  for (const { text } of textLines(file)) {
    const heading = HEADING.exec(text);
    if (heading === null) continue;
    const anchor = anchorOf(heading[1] ?? "");
    const times = seen.get(anchor) ?? 0;
    seen.set(anchor, times + 1);
    anchors.add(times === 0 ? anchor : `${anchor}-${times}`);
  }
  return anchors;
}

/** What is wrong with one link of a document, or null when it points to something that exists. */
function problemOf(file: string, target: string): string | null {
  if (NOT_A_FILE.test(target)) return null;
  const [path = "", place] = target.split("#", 2);
  const linked = path === "" ? file : normalize(join(dirname(file), decodeURI(path)));
  if (!existsSync(linked)) return `${target}: no such file`;
  // prettier-ignore
  const isHeadingLink = (place !== undefined) && linked.endsWith(".md");
  if (isHeadingLink && !anchorsIn(linked).has(place)) return `${target}: no such heading`;
  return null;
}

/**
 * What: Every link and image in every committed .md file points to a file that exists, and a link to a
 *       heading points to a heading that exists. Websites and e-mails are not checked: that needs the internet.
 * How: Read each .md file git tracks; for every link outside code, find its file and heading; expect none
 *      missing. Fails naming the file, the line, and the link.
 * Interface: the repository's Markdown documents
 */
test("every link in the documents points to something that exists", () => {
  const files = execFileSync("git", ["ls-files", "*.md"], { encoding: "utf8" }).split("\n");
  const broken: string[] = [];
  for (const file of files) {
    if (file === "") continue; // the list ends with a new line
    for (const { number, text } of textLines(file)) {
      for (const match of text.matchAll(LINK_TARGET)) {
        const problem = problemOf(file, match[1] ?? match[2] ?? "");
        if (problem !== null) broken.push(`${file}:${number}: ${problem}`);
      }
    }
  }
  expect(broken, "broken links in the documents").toEqual([]);
});
