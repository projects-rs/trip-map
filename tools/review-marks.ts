// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Review marks for the marked copies of Markdown documents (skill preparing-review-guide): every line
// a pull request adds or changes in a .md file is highlighted, and every line it removes is put back
// where it was, struck through, so the reviewer reads the document as it is and sees at once what is
// new and what is gone. Unmarking gives back exactly the new text. Only copies are marked, next to the
// review guide; never the real documents. A module of its own, so the tests can call these functions
// on made-up text; tools/mark-review.ts runs them on files.

import { relative, resolve } from "node:path";

/** The tags of a new or changed text: distinct from any mark tag a document may hold for itself. */
export const MARK_OPEN = '<mark data-review="new">';
export const MARK_CLOSE = "</mark>";

/** The tags of a removed text, put back struck through, in red so it stands out in VS Code's preview. */
export const OLD_OPEN = '<del data-review="old" style="color:red">';
export const OLD_CLOSE = "</del>";

/** The line put above a code block that changed, since a code block cannot hold a mark inside it. */
export const CODE_NOTE = `${MARK_OPEN}Changed code below.${MARK_CLOSE}`;

/** The first and last lines of a removed paragraph, folded when long. */
const FOLD_OPEN = '<details data-review="old"';
const FOLD_CLOSE = "</details><!-- review -->";

/** A removed paragraph longer than this many lines is folded: "Removed: 12 lines", opened by a click. */
const FOLD_AFTER = 5;

/** Finds a code block's fence line, ``` or ~~~, with any indent. */
const FENCE = /^\s*(```|~~~)/;

/** Finds a table's separator line, such as | --- | :---: |. */
const TABLE_SEPARATOR = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*(:?-{3,}:?)?\s*$/;

/** Splits a line into its Markdown prefix (indent, heading, quote, list marker) and its text. */
const PREFIX = /^(\s*(?:#{1,6} |> |[-*+] |\d+\. )*)(.*)$/;

/** Finds a table cell's border: a "|" not written as \|. */
const CELL_BORDER = /(?<!\\)\|/;

/** Splits a text into its leading spaces, its words, and its trailing spaces. */
const SPACES_AROUND = /^(\s*)(.*?)(\s*)$/;

/** Finds one review mark and what it holds. */
const ONE_MARK = /<mark data-review="new">(.*?)<\/mark>/g;

/** What changed in one document: the new lines, and the old lines removed after each new line. */
export type Changes = {
  /** The numbers of the lines added or changed, counted from 1, as git counts them. */
  added: Set<number>;
  /** For a line number, the old lines removed right after it; 0 is before the first line. */
  removedAfter: Map<number, string[]>;
};

/** Wraps a text in two tags, inside its own spaces, so removing the tags gives it back exactly. */
function wrap(text: string, open: string, close: string): string {
  const [, before = "", words = "", after = ""] = SPACES_AROUND.exec(text) ?? [];
  if (words === "") return text;
  return `${before}${open}${words}${close}${after}`;
}

/**
 * Says whether a line is left as it is: blank, a rule, a table's separator, already marked, or HTML
 * (a comment, <details>), where a mark would break the HTML.
 */
function isLeftAsIs(line: string): boolean {
  const text = line.trim();
  // prettier-ignore
  const isNothingToRead = (text === "") || (text === "---") || text.startsWith("<") || text.endsWith("-->");
  return isNothingToRead || TABLE_SEPARATOR.test(line) || line.includes(MARK_OPEN);
}

/** Puts one line's text between two tags; a table row's cells each on their own, so it stays a table. */
function tagLine(line: string, open: string, close: string): string {
  if (isLeftAsIs(line)) return line;
  if (line.trim().startsWith("|")) {
    const cells: string[] = [];
    for (const cell of line.split(CELL_BORDER)) cells.push(wrap(cell, open, close));
    return cells.join("|");
  }
  const [, prefix = "", rest = ""] = PREFIX.exec(line) ?? [];
  return `${prefix}${wrap(rest, open, close)}`;
}

/** Marks one new or changed line outside a code block. */
export function markLine(line: string): string {
  return tagLine(line, MARK_OPEN, MARK_CLOSE);
}

/**
 * The review lines that show removed lines, struck through. Table rows stay rows of their table; other
 * lines become a paragraph of their own, folded when longer than FOLD_AFTER lines, and headed "Old text"
 * when new lines replaced them, or "Removed" when nothing did.
 */
export function oldLines(removed: string[], isReplaced: boolean): string[] {
  const struck: string[] = [];
  for (const line of removed) {
    if (!isLeftAsIs(line)) struck.push(tagLine(line, OLD_OPEN, OLD_CLOSE));
  }
  if (struck.length === 0) return [];
  const isTable = struck.every((line) => line.trim().startsWith("|"));
  if (isTable) return struck;
  const isOpen = struck.length <= FOLD_AFTER ? " open" : "";
  const heading = isReplaced ? "Old text" : "Removed";
  const summary = `<summary>${heading}: ${struck.length} line${struck.length === 1 ? "" : "s"}</summary>`;
  return ["", `${FOLD_OPEN}${isOpen}>${summary}`, "", ...struck, "", FOLD_CLOSE, ""];
}

/** For each line, the index of the code block's opening fence it is in, or -1 outside any block. */
function blockStarts(lines: string[]): number[] {
  const starts: number[] = [];
  let open = -1;
  for (const [index, line] of lines.entries()) {
    const isFence = FENCE.test(line);
    if (isFence && open === -1) open = index;
    starts.push(open);
    if (isFence && open !== index) open = -1; // the closing fence still belongs to its block
  }
  return starts;
}

/** Finds a link's or an image's target: Markdown's ](target) and HTML's src="target" or href="target". */
const LINK_TARGET = /(\]\()([^)\s]+)(\))|((?:src|href)=")([^"]+)(")/g;

/** Finds a target that is not a file of the repository: a website, an e-mail, a place in the same page. */
const NOT_A_FILE = /^(?:[a-z][a-z0-9+.-]*:|#|\/)/i;

/**
 * Points one link at the same file from a new place: a document's copy elsewhere keeps working links and
 * images. "../icons/a.svg" in docs/DESIGN.md becomes "../../projects/trip-map/icons/a.svg" from a copy two
 * folders away; a place in the page after "#" is kept.
 *
 * @param target  The link as written, relative to the document's folder.
 * @param fromFolder  The document's folder, as a full path.
 * @param toFolder  The copy's folder, as a full path.
 */
export function relink(target: string, fromFolder: string, toFolder: string): string {
  if (NOT_A_FILE.test(target)) return target;
  const [file = "", place] = target.split("#", 2);
  const moved = relative(toFolder, resolve(fromFolder, file)).replaceAll("\\", "/");
  return place === undefined ? moved : `${moved}#${place}`;
}

/** Points every link and image of a document at the same files from its copy's folder; code blocks stay. */
export function relinkLines(lines: string[], fromFolder: string, toFolder: string): string[] {
  const starts = blockStarts(lines);
  const moved: string[] = [];
  for (const [index, line] of lines.entries()) {
    if (starts[index] !== -1) {
      moved.push(line); // inside a code block, a link is only text
      continue;
    }
    moved.push(
      line.replace(LINK_TARGET, (whole, ...groups: string[]) => {
        const [mdOpen, mdTarget, mdClose, htmlOpen, htmlTarget, htmlClose] = groups;
        if (mdTarget !== undefined) return `${mdOpen}${relink(mdTarget, fromFolder, toFolder)}${mdClose}`;
        return `${htmlOpen}${relink(htmlTarget ?? "", fromFolder, toFolder)}${htmlClose}`;
      }),
    );
  }
  return moved;
}

/** The opening fences of the code blocks that hold a changed line: each gets one note above it. */
function changedBlocks(starts: number[], added: Set<number>): Set<number> {
  const blocks = new Set<number>();
  for (const [index, start] of starts.entries()) {
    // prettier-ignore
    if ((start !== -1) && added.has(index + 1)) blocks.add(start);
  }
  return blocks;
}

/**
 * Marks a document: new and changed lines highlighted, removed lines put back struck through. Inside
 * a code block nothing is changed: the block gets one note above it instead.
 *
 * @param lines  The document's lines, as they are now.
 * @param changes  What changed, from git.
 * @returns  The marked lines.
 */
export function markLines(lines: string[], changes: Changes): string[] {
  const starts = blockStarts(lines);
  const notedBlocks = changedBlocks(starts, changes.added);
  const marked: string[] = [...outsideBlock(-1, changes, starts)];
  for (const [index, line] of lines.entries()) {
    const isNotedAlready = lines[index - 1]?.trim() === CODE_NOTE; // marking twice adds no second note
    if (notedBlocks.has(index) && !isNotedAlready) marked.push(`${/^\s*/.exec(line)?.[0] ?? ""}${CODE_NOTE}`);
    const isText = starts[index] === -1;
    marked.push(isText && changes.added.has(index + 1) ? markLine(line) : line);
    marked.push(...outsideBlock(index, changes, starts));
  }
  return marked;
}

/** The removed lines to show after a line; none inside a code block, where they would become code. */
function outsideBlock(index: number, changes: Changes, starts: number[]): string[] {
  const removed = changes.removedAfter.get(index + 1);
  const isInBlock = (starts[index] ?? -1) !== -1;
  if (removed === undefined || isInBlock) return [];
  return oldLines(removed, changes.added.has(index + 1)); // shown after a new line: that line replaced them
}

/**
 * Removes every review mark, struck line, and note, giving back exactly the new text. A fold of removed
 * lines goes with the blank line marking put before it and the one after it.
 */
export function unmarkLines(lines: string[]): string[] {
  const kept: string[] = [];
  let skipping: "nothing" | "fold" | "blank after fold" = "nothing";
  for (const line of lines) {
    const text = line.trim();
    if (skipping === "fold") {
      if (text === FOLD_CLOSE) skipping = "blank after fold";
      continue;
    }
    // prettier-ignore
    const isBlankAfterFold = (skipping === "blank after fold") && (text === "");
    skipping = "nothing";
    if (isBlankAfterFold) continue;
    if (text.startsWith(FOLD_OPEN)) {
      kept.pop(); // the blank line put before the fold
      skipping = "fold";
      continue;
    }
    if (text === CODE_NOTE || line.includes(OLD_OPEN)) continue; // review-only lines
    kept.push(line.replace(ONE_MARK, "$1"));
  }
  return kept;
}

/** Says whether a document still holds a review mark of any kind. */
export function hasMarks(text: string): boolean {
  return text.includes(MARK_OPEN) || text.includes(OLD_OPEN) || text.includes(FOLD_OPEN);
}
