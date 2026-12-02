// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the sensitive-files check, tools/check-sensitive.ts (DESIGN.md sections 13.4
// and 13.6). The script runs from the top when loaded, so each test runs it with fake
// changed files and a fake description in its environment, as the workflow does.
// Fake data only; nothing is read from GitHub. In Node, with no page.
import { test, expect } from "playwright/test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

/** The script under test, found from the repository's root, where npm runs the tests. */
const SCRIPT = resolve("tools/check-sensitive.ts");

/** A description that starts with the alert, as the skill preparing-review-guide writes it. */
const WITH_ALERT = "> ⚠️ **Sensitive pull request** (DESIGN.md section 13.6).\n>\n> - Security: …\n\n## What this does";

/** A description with no alert. */
const WITHOUT_ALERT = "## What this does\n\nAdds the legend panel.";

/**
 * Runs the check as the workflow does.
 * Receives the changed files, the description, the author, and its commits' authors (by default, the author's).
 * Returns the exit code and what it printed.
 */
function checkPullRequest(
  files: string[],
  body: string,
  author = "someone",
  commitAuthors = [author],
): { code: number | null; output: string } {
  const env = {
    ...process.env,
    CHANGED_FILES: files.join("\n"),
    PR_BODY: body,
    PR_AUTHOR: author,
    COMMIT_AUTHORS: commitAuthors.join("\n"),
  };
  const result = spawnSync(process.execPath, [SCRIPT], { env, encoding: "utf8" });
  return { code: result.status, output: result.stdout + result.stderr };
}

/**
 * What: A file that fits several rows of the sensitive table is reported with every hazard, not only the first.
 * How: Change a picture inside tools/ and one inside .claude/, with no alert; expect both "security" and
 *      "rights" on each file's line.
 * Interface: .github/workflows/pr-description.yml → tools/check-sensitive.ts (rulesFor)
 */
test("a file in several rows is reported with every hazard", () => {
  const run = checkPullRequest(["tools/logo.png", ".claude/skills/x/diagram.svg"], WITHOUT_ALERT);
  expect(run.output).toContain("  tools/logo.png: security (what is built and published); rights (");
  expect(run.output).toContain("  .claude/skills/x/diagram.svg: security (the instructions AI tools follow); rights (");
  expect(run.code).toBe(1);
});

/**
 * What: Each path row of the sensitive table is recognised, and other paths are not.
 * How: Change one file at a time with no alert; expect a failure naming it for each sensitive path,
 *      and a pass for each ordinary one.
 * Interface: .github/workflows/pr-description.yml → tools/check-sensitive.ts (RULES)
 */
test("each sensitive path is recognised, and ordinary ones are not", () => {
  const sensitive = [
    ".github/workflows/tests.yml",
    "tools/assemble-site.ts",
    "package.json",
    "package-lock.json",
    "index.html",
    "AGENTS.md",
    ".claude/skills/writing-tests/SKILL.md",
    ".claude/agents/security-reviewer.md",
    "NOTICES.md",
    "icons/museum.svg",
    "docs/screens/map.png",
    "fonts/Inter.woff2",
    "LICENSE",
    "AUTHORS",
    "CLAUDE.md",
    ".npmrc",
    "eslint.config.js",
    "tsconfig.json",
    "playwright.config.ts",
    ".gitignore",
    "tests/security-policy.node.spec.ts",
  ];
  for (const path of sensitive) {
    const run = checkPullRequest([path], WITHOUT_ALERT);
    expect(run.output).toContain(`  ${path}: `);
    expect(run.code).toBe(1);
  }

  const ordinary = [
    "src/map.ts",
    "css/app.css",
    "docs/DESIGN.md",
    "src/tools/helper.ts",
    "tests/x.spec.ts",
    "README.md",
  ];
  for (const path of ordinary) {
    const run = checkPullRequest([path], WITHOUT_ALERT);
    expect(run.output).toContain("No sensitive path changed");
    expect(run.code).toBe(0);
  }
});

/**
 * What: A sensitive change passes once its description starts with the alert, even after blank lines.
 * How: Change tools/ and index.html with the alert first, and with blank lines before it; expect a pass
 *      listing both. Put the alert in a later line; expect a failure.
 * Interface: .github/workflows/pr-description.yml → tools/check-sensitive.ts (startsWithAlert)
 */
test("the alert must be the description's first line with text", () => {
  const files = ["tools/check-references.ts", "index.html"];
  const first = checkPullRequest(files, WITH_ALERT);
  expect(first.output).toContain("index.html: security");
  expect(first.code).toBe(0);

  expect(checkPullRequest(files, "\n\r\n  \n" + WITH_ALERT).code).toBe(0);
  // The pull request template starts with a hidden comment, which is not text.
  expect(checkPullRequest(files, "<!--\nLicense notice\n-->\n\n" + WITH_ALERT).code).toBe(0);
  expect(checkPullRequest(files, "<!-- one line -->\n" + WITH_ALERT).code).toBe(0);
  expect(checkPullRequest(files, "<!-- ⚠️ hidden -->\n" + WITHOUT_ALERT).code).toBe(1);
  expect(checkPullRequest(files, "## What this does\n\n" + WITH_ALERT).code).toBe(1);
});

/**
 * What: Missing, empty, or odd inputs never crash the check, and never let a sensitive change through.
 * How: Run with no description, with Windows line ends in the file list, with an empty file list,
 *      and with no variables at all; expect a clear result each time.
 * Interface: .github/workflows/pr-description.yml → tools/check-sensitive.ts
 */
test("missing or odd inputs give a clear result", () => {
  expect(checkPullRequest(["package.json"], "").code).toBe(1);
  expect(checkPullRequest(["src/map.ts\r", "index.html\r"], WITHOUT_ALERT).code).toBe(1);
  expect(checkPullRequest([], WITHOUT_ALERT).code).toBe(0);

  const bare = spawnSync(process.execPath, [SCRIPT], { env: { PATH: process.env["PATH"] ?? "" }, encoding: "utf8" });
  expect(bare.stdout).toContain("No sensitive path changed");
  expect(bare.status).toBe(0);
});

/**
 * What: Dependabot's pull requests, which cannot write an alert, pass with their sensitive paths named.
 * How: Change package.json and package-lock.json as dependabot[bot], with only its commits and no alert;
 *      expect a pass that names the dependency review. Then with one commit by someone else, with no
 *      commits listed, and as another author; expect a failure each time.
 * Interface: .github/workflows/pr-description.yml → tools/check-sensitive.ts (isDependabotOnly)
 * Threat: An author pretending to be Dependabot, or adding commits to its branch, to skip the alert.
 * Hazard: A person's change to a sensitive file would reach the reviewer with no warning.
 */
test("Dependabot's pull requests are named and left to the dependency review", () => {
  const files = ["package.json", "package-lock.json"];
  const body = "Bumps leaflet from 1.9.4 to 1.9.5.";
  const bot = "dependabot[bot]";
  const onlyBot = checkPullRequest(files, body, bot, [bot, bot]);
  expect(onlyBot.output).toContain("checked by the dependency review");
  expect(onlyBot.code).toBe(0);

  expect(checkPullRequest(files, body, bot, [bot, "Someone Else"]).code).toBe(1);
  expect(checkPullRequest(files, body, bot, []).code).toBe(1);
  expect(checkPullRequest(files, body, "dependabot").code).toBe(1);
});
