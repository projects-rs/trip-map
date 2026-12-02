---
name: writing-tests
description: Rules for writing or changing any test in the Trip Map repository. Load before creating, editing, or reviewing a test file.
---
<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->

# Writing tests for Trip Map

These rules come from DESIGN.md section 13.4. Follow all of them.

## 1. Tests never change or harm the app or real data

- Use fake data only: test trips, fake GPS positions, planted values, blank map images.
- Never use a real address: not the published app (`projects-rs.github.io`), not `trip-db`, not GitHub's API, not a real Firebase project. `tools/check-tests.ts` fails the pull request if a test file contains one.
- Never write to the repository, merge, or publish. The test workflow has read-only permission and no keys.
- Firebase tests (from release C) run only against the Firebase emulator, and fail at once if they are not connected to it.
- Answer outside requests inside the test (for example with `page.route`), so a test never depends on a real server.

## 2. Test interfaces, not the obvious

- Test what a module offers to others and the calls between modules, for example "UI-08 button → location module → the browser's location".
- Do not write tests that repeat what the code plainly does ("setting a field sets the field").
- A small internal function gets its own test only when it is easy to get subtly wrong: opening hours, pie-chart segments, icon set versions, locking group data.

## 3. Every test starts with a description block

`tools/check-tests.ts` fails the pull request if a test has no block with **What**, **How**, and **Interface**. Add the other fields when they apply:

| Field | When | What it says |
| --- | --- | --- |
| What | Always | What it checks, in one or two sentences |
| How | Always | The input, the action, and the expected result |
| Interface | Always | The module and API tested, or the cross-module call ("A → B") |
| Specifics | When needed | Fake time, fake GPS, a sample file, iPhone-only behavior |
| Flow | Connectivity and Firebase tests | The steps in order, who does what, when the connection is cut |
| Usability | Firebase tests | What the user would notice if this broke |
| Threat | Security tests | The attack or gap checked, and its known kind |
| Hazard | Security tests | What could happen if the protection is bypassed |

Example:

```ts
/**
 * What: The first tap on "My location" shows the blue dot at the phone's
 *       position and centers the map on it.
 * How: Allow location, set a fake position, open the app, tap the button.
 *      Expect the dot at the center of the map.
 * Interface: UI-08 button → location.MyLocation → navigator.geolocation (module: location)
 * Specifics: Fake GPS position.
 */
test("first tap on My location shows the blue dot in the center", async ({ page, context }) => {
  // ...
});
```

## 4. Bad-input tests

Every function, class, or object that receives data from outside its own module (a trip file, a user's text, a link, a GPS position, a message, a library's callback, a file a build tool reads) is also tested with inputs its author did not expect (DESIGN.md section 13.4, decided 2026-11-30). Add them in the same pull request as the code.

| Kind | Examples |
| --- | --- |
| Wrong type | a number where text is expected, an object where a list is expected |
| Missing or empty | `undefined`, `null`, `""`, `[]`, `{}`, a field left out |
| Too long or too large | a 1 MB name, 100 000 sites, a deeply nested object |
| Out of range | negative, zero, `NaN`, `Infinity`, latitude 91, a date in year 0 |
| Harmful text | `<img src=x onerror=alert(1)>`, `<script>`, `javascript:` links |
| Unusual text | right-to-left (Hebrew, Arabic), emoji, zero-width and control characters |
| Duplicates | the same id twice, the same site added twice |
| Wrong order | stop before start, start twice, a callback after the object is gone |

- **Call the code directly,** in Node, with Playwright's test runner and no page (`test("…", () => { … })` without `{ page }`). Such a test runs once, not once per phone: the first one adds a project for it in `playwright.config.ts`. A build script that runs as soon as it is loaded (`tools/check-references.ts`) is run instead, with `spawnSync`, on small fake files written in a new temporary folder and deleted after; never on the real `site/` (`tests/check-references.node.spec.ts`).
- **Expect** a clear refusal (an `Error` with a useful message, or a returned problem) or a safe default. Never a crash, a hang, or outside text shown as HTML.
- **Describe each test** with the block of section 3. When the input is an attack, fill **Threat** and **Hazard** too.
- Test the kinds that can really reach the code; a function that only ever receives a number from the compiler-checked app need not be tested with text.

## 5. Phone tests

- Tests run in both projects of `playwright.config.ts`: "Android phone" (Chrome's engine) and "iPhone" (Safari's engine). Do not limit a test to one without a comment saying why.
- Use the user's gestures (`tap`, drag) and read what the user sees (visible text, `data-mode`, `aria-pressed`), not the code's inner variables.
- Tests run on the built site (`npm test` builds first), exactly what GitHub publishes.
- A screenshot of every test is kept automatically for the review.
- No retries: a flaky test is a bug to fix.
- Every test also fails if the page throws an error during it (the `pageerror` check at the top of each test file, DESIGN.md section 13.4). Keep that check in every new test file.
