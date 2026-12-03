// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The sensitive-files check (DESIGN.md section 13.6): a pull request that changes a
// sensitive path must start its description with the ⚠️ alert, so the reviewer is
// warned before reading any code. It matches paths only, as the table's path rows
// name them; a hazard that depends on what the code does (code in src/ that reads
// outside data, the location, stored data) is flagged by the author.
//
// It reads three environment variables, set by .github/workflows/pr-description.yml:
//   CHANGED_FILES   the pull request's changed files, one per line
//   PR_BODY         the pull request's description
//   PR_AUTHOR       who opened it
//   COMMIT_AUTHORS  who wrote each of its commits, one per line
// Dependabot cannot write an alert: a pull request it opened, with only its own commits,
// is named here and left to the dependency review. One commit by anyone else, and the
// alert is needed again.
// Exits with 1 if a sensitive path changed and the description has no alert.
//
// Run with: node tools/check-sensitive.ts   (in the workflow; or by hand, with the variables set)

/** One row of DESIGN.md section 13.6's table that a path can match. */
type SensitiveRule = { hazard: string; matches: (path: string) => boolean; why: string };

/** The project's safety settings: install scripts off, the code rules, strict types, the test setup, what git leaves out. */
const SAFETY_SETTINGS = [".npmrc", "eslint.config.js", "tsconfig.json", "playwright.config.ts", ".gitignore"];

/** The tests that hold the security rules: weakening one weakens the rule. */
const SECURITY_TESTS = [
  "tests/security-policy.node.spec.ts",
  "tests/install-and-security.spec.ts",
  "tests/check-sensitive.node.spec.ts",
  "tests/check-references.node.spec.ts",
];

/** The name GitHub gives Dependabot, as the author of its pull requests and commits. */
const DEPENDABOT = "dependabot[bot]";

/** Finds a picture or font file: a new one may carry someone else's rights. */
const PICTURE_OR_FONT = /\.(?:png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf)$/i;

/** The path rows of DESIGN.md section 13.6, in its order. */
const RULES: SensitiveRule[] = [
  { hazard: "security", matches: (path) => path.startsWith(".github/"), why: "workflows, permissions, approvers" },
  { hazard: "security", matches: (path) => path.startsWith("tools/"), why: "what is built and published" },
  {
    hazard: "security, rights",
    // prettier-ignore
    matches: (path) => (path === "package.json") || (path === "package-lock.json"),
    why: "outside code and its license",
  },
  { hazard: "security", matches: (path) => path === "index.html", why: "what the page loads, its security policy" },
  {
    hazard: "security",
    // prettier-ignore
    matches: (path) => (path === "SECURITY.md") || (path === "AGENTS.md") || (path === "CLAUDE.md"),
    why: "the security rules themselves",
  },
  { hazard: "security", matches: (path) => path.startsWith(".claude/"), why: "the instructions AI tools follow" },
  { hazard: "security", matches: (path) => SAFETY_SETTINGS.includes(path), why: "the project's safety settings" },
  { hazard: "security", matches: (path) => SECURITY_TESTS.includes(path), why: "a test that holds a security rule" },
  {
    hazard: "rights",
    // prettier-ignore
    matches: (path) => (path === "NOTICES.md") || path.startsWith("icons/") || PICTURE_OR_FONT.test(path),
    why: "a library, icon, image, or font, and its license",
  },
  // prettier-ignore
  { hazard: "rights", matches: (path) => (path === "LICENSE") || (path === "AUTHORS"), why: "the app's own license" },
];

/**
 * Every rule a path matches, so each of its hazards is named: a picture in tools/ is both
 * security and rights. An empty list when the path is not sensitive by its path.
 */
function rulesFor(path: string): SensitiveRule[] {
  const matched: SensitiveRule[] = [];
  for (const rule of RULES) {
    if (rule.matches(path)) matched.push(rule);
  }
  return matched;
}

/** Whether Dependabot opened the pull request and wrote every one of its commits. */
function isDependabotOnly(author: string, commitAuthors: string[]): boolean {
  if (author !== DEPENDABOT) return false;
  let commits = 0;
  for (const name of commitAuthors) {
    if (name.trim() === "") continue;
    if (name.trim() !== DEPENDABOT) return false;
    commits += 1;
  }
  return commits > 0;
}

/**
 * Whether a description starts with the ⚠️ alert: its first line with text holds the sign.
 * Hidden comments (<!-- … -->, as the pull request template starts with) are not text, so they are skipped.
 */
function startsWithAlert(body: string): boolean {
  let inComment = false;
  for (const line of body.split("\n")) {
    const text = line.trim();
    if (text.startsWith("<!--")) inComment = true;
    // prettier-ignore
    const isHidden = inComment || (text === "");
    if (text.includes("-->")) inComment = false; // the comment ends on this line
    if (isHidden) continue;
    return text.includes("⚠️");
  }
  return false;
}

// The script's work starts here: node runs the file from the top, and everything above only defines.
const changedFiles = (process.env["CHANGED_FILES"] ?? "").split("\n");
const body = process.env["PR_BODY"] ?? "";
const author = process.env["PR_AUTHOR"] ?? "";
const commitAuthors = (process.env["COMMIT_AUTHORS"] ?? "").split("\n");

const sensitive: string[] = [];
for (const path of changedFiles) {
  const reasons: string[] = [];
  for (const rule of rulesFor(path.trim())) {
    reasons.push(`${rule.hazard} (${rule.why})`);
  }
  if (reasons.length > 0) sensitive.push(`  ${path.trim()}: ${reasons.join("; ")}`);
}

// Nothing sensitive: nothing to check.
if (sensitive.length === 0) {
  console.log("No sensitive path changed: no alert needed.");
  process.exit(0);
}

// Every sensitive file, each with every hazard, printed once.
console.log("Sensitive paths changed (DESIGN.md section 13.6):");
console.log(sensitive.join("\n"));

// The one error: no alert, unless Dependabot made the whole change.
const hasAlert = startsWithAlert(body);
const isDependabot = isDependabotOnly(author, commitAuthors);
if (!hasAlert && !isDependabot) {
  console.error("Start the description with the ⚠️ alert naming each hazard (skill preparing-review-guide).");
  process.exit(1);
}
if (isDependabot)
  console.log("Dependabot made the whole change: checked by the dependency review instead of an alert.");
