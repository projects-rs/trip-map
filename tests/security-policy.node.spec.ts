// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of the browser security policy written in index.html (DESIGN.md section 14.3):
// it must be exactly the policy the design's table gives, so no pull request can loosen
// it, or let a script come from another website, without changing the design too.
// They read the repository's own files and change nothing. In Node, with no page.
import { test, expect } from "playwright/test";
import { readFileSync } from "node:fs";

/**
 * The policy in index.html, as its rules ("script-src 'self'"), each with single spaces.
 * Stops with a clear error if the page has no policy line.
 */
function pagePolicy(): string[] {
  const page = readFileSync("index.html", "utf8");
  // The content="…" of the <meta http-equiv="Content-Security-Policy"> line.
  const found = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(page);
  if (found === null) throw new Error("index.html has no Content-Security-Policy line");

  const rules: string[] = [];
  for (const rule of (found[1] ?? "").split(";")) {
    const tidy = rule.trim().replace(/\s+/g, " ");
    if (tidy !== "") rules.push(tidy);
  }
  return rules;
}

/** The policy as DESIGN.md section 14.3's table gives it: the rules in the first cell of its rows. */
function designPolicy(): string[] {
  const design = readFileSync("docs/DESIGN.md", "utf8");
  const rules: string[] = [];
  for (const line of design.split("\n")) {
    // A row of the policy table starts with a rule in backticks: "| `script-src 'self'` |".
    if (!/^\s*\| `[a-z-]+-(?:src|uri|action) /.test(line)) continue;
    const firstCell = line.split("|")[1] ?? "";
    for (const rule of firstCell.matchAll(/`([^`]+)`/g)) {
      rules.push(rule[1] ?? "");
    }
  }
  return rules;
}

/**
 * What: The policy in the page is exactly the one the design gives, rule for rule.
 * How: Read the rules of index.html's policy and of DESIGN.md 14.3's table; expect the same set.
 * Interface: index.html (the policy) ↔ DESIGN.md section 14.3
 * Threat: A pull request that loosens the policy, for example a script from another website.
 * Hazard: Code hidden in outside text, or a hijacked website, could run in the app.
 */
test("the page's security policy is exactly the design's", () => {
  const inPage = pagePolicy();
  expect(inPage.length).toBeGreaterThan(0);
  expect([...inPage].sort()).toEqual([...designPolicy()].sort());
});

/**
 * What: Scripts may come only from the app itself, and nothing allows inline code or eval.
 * How: Expect "script-src 'self'" exactly, and no 'unsafe-inline', 'unsafe-eval', or '*' anywhere.
 * Interface: index.html (the policy)
 * Threat: Cross-site scripting through a loosened script rule.
 * Hazard: Code hidden in a trip, a link, or a message would run with the app's rights.
 */
test("scripts come only from the app, with no inline code or eval", () => {
  const rules = pagePolicy();
  expect(rules).toContain("script-src 'self'");
  for (const rule of rules) {
    expect(rule).not.toContain("'unsafe-inline'");
    expect(rule).not.toContain("'unsafe-eval'");
    expect(rule.split(" ")).not.toContain("*");
  }
});
