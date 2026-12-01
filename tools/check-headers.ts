// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Checks the one rule of AGENTS.md ("Code style") that ESLint does not cover, as part of
// `npm run build`: every file we write starts with the license notice, the license line and then
// the copyright line, each in its format's comment (DESIGN.md section 14.1, decided 2026-11-30).
// Files are listed by git, so a file in any folder is checked and ignored output never is.
// Descriptions of functions are not checked here: a review asks for one where it tells the
// reader something the name and the types do not (DESIGN.md section 13.6, decided 2026-11-30).
//
// Run with: node tools/check-headers.ts   (exits with 1 if a file breaks the rule)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

/** The endings of the files we write: code, pages, styles, settings, drawings, documents. */
const EXTENSIONS = [".ts", ".mts", ".js", ".mjs", ".cjs", ".html", ".css", ".yml", ".yaml", ".svg", ".md"];

/** Outside work under its own license, never marked as ours: the icon set (icons/LICENSE). */
const OUTSIDE = /^icons\/[^/]+\.svg$/;

/** The license line, once its comment marks are removed. */
const LICENSE_TEXT = "SPDX-License-Identifier: MIT";

/** The line right after it: the year the file was first written, then the authors listed in AUTHORS. */
const COPYRIGHT_TEXT = /^Copyright \(c\) \d{4} The Trip Map authors$/;

/** How far down the notice may start: after <!doctype html>, <?xml …?>, or a comment's opening line. */
const SEARCH_LINES = 6;

/** Says whether a path is one of our files that must carry the notice. */
function isOurs(path: string): boolean {
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (OUTSIDE.test(path)) return false;
  return EXTENSIONS.some((ending) => name.endsWith(ending));
}

/** Lists our files as git sees them: committed or new, never those .gitignore leaves out. */
function ourFiles(): string[] {
  const listed = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  });
  const files: string[] = [];
  for (const path of listed.split("\0")) {
    if (path === "") continue; // the list ends with a separator
    if (!isOurs(path)) continue;
    if (!existsSync(path)) continue; // removed, but not yet committed: git still lists it
    files.push(path);
  }
  return files;
}

/** Removes a line's comment marks: "// x", "# x", " * x", "/* x", "<!-- x -->" all become "x". */
function withoutCommentMarks(line: string): string {
  return line
    .trim()
    .replace(/^(\/\/|#|\/\*|\*|<!--)\s*/, "")
    .replace(/\s*(\*\/|-->)$/, "");
}

/** The first lines where the notice may be, without comment marks. A skill's --- header block comes first. */
function headLines(text: string): string[] {
  const lines = text.split(/\r?\n/);
  let start = 0;
  if (lines[0] === "---") {
    start = lines.indexOf("---", 1) + 1; // the line after the header block's closing ---
  }
  const head = lines.slice(start, start + SEARCH_LINES);
  return head.map(withoutCommentMarks);
}

/** Says what is wrong with a file's notice, or returns null. */
function noticeProblem(path: string): string | null {
  const lines = headLines(readFileSync(path, "utf8"));
  const at = lines.indexOf(LICENSE_TEXT);
  if (at === -1) return `${path}:1: no "${LICENSE_TEXT}" line at the top (DESIGN.md section 14.1)`;
  if (!COPYRIGHT_TEXT.test(lines[at + 1] ?? "")) {
    return `${path}:1: the line after the license line must be "Copyright (c) <year> The Trip Map authors"`;
  }
  return null;
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const files = ourFiles();
const problems: string[] = [];
for (const file of files) {
  const problem = noticeProblem(file);
  if (problem !== null) problems.push(problem);
}

for (const problem of problems) {
  console.error(problem);
}
console.log(`Checked ${files.length} file(s) for the license notice: ${problems.length} problem(s).`);

if (problems.length > 0) {
  process.exit(1); // stops npm run build
}
