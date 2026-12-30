<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# ZiziTripo CI/CD: checking, testing, and publishing

This document follows a change from your branch to the users' phones. It explains what GitHub does at each step and why, which file controls it, how to run the same checks on your computer, and what to do when one fails.

It is written for developers who know Git and GitHub but not this project. The rules behind the process (what is sensitive, who may merge, what may be published) are in [DESIGN.md](DESIGN.md); this document links to them instead of repeating them.

**Contents**

1. [The path of a change](#1-the-path-of-a-change)
2. [The workflow files](#2-the-workflow-files)
3. [The build](#3-the-build)
4. [The tests](#4-the-tests)
5. [Running everything on your computer](#5-running-everything-on-your-computer)
6. [Publishing and releases](#6-publishing-and-releases)
7. [When something fails](#7-when-something-fails)
8. [How the pipeline is kept safe](#8-how-the-pipeline-is-kept-safe)

## 1. The path of a change

Every change reaches the phone the same way. Nobody builds or uploads the app by hand: GitHub does it, the same way each time, and only after the change has passed every check and been approved.

```mermaid
flowchart TD
  A["1 Push a branch and open a pull request"] --> B["2 GitHub runs the checks"]
  B --> C["3 A code owner reviews and approves"]
  C --> D["4 The pull request is merged into main"]
  D --> E["5 GitHub builds and tests main again, then publishes it"]
  E --> F["6 A new version gets a tag and a GitHub Release"]
  F --> G["7 A tester tries it on a real phone"]
```

1. **You push a branch and open a pull request.** On your computer you have already run `npm test`, which runs the same build and tests as GitHub (section 5).
2. **GitHub runs the checks** (sections 2.1 and 2.2): it builds the app, runs every test on a simulated Android phone and iPhone, checks that no library has a known vulnerability, and checks that a sensitive change starts its description with the ⚠️ alert. Each push to the branch runs them again.
3. **A code owner reviews and approves.** A code owner is the project owner or a member listed in `.github/CODEOWNERS` (DESIGN.md section 12.2). The approval must come after the last push.
4. **The pull request is merged.** GitHub refuses the merge until the three required checks pass and the approval is given (section 2.6).
5. **GitHub publishes `main`** (sections 2.3 and 6): it builds and tests the merged code once more, and puts exactly that build on GitHub Pages, at `https://projects-rs.github.io/trip-map/`.
6. **A new version gets a release.** If the merge raised the app's version, GitHub tags the commit `v<version>` and creates a GitHub Release holding the built site.
7. **A tester tries it on a real phone** (DESIGN.md section 13.2), because a simulation cannot test real GPS, touch, or networks.

Alongside this path, **Dependabot** opens a pull request each week when a library or an action has a new version (section 2.4). Those pull requests take the same path from step 2.

### 1.1 Words used in this document

| Word | Meaning here |
| --- | --- |
| Workflow | A YAML file in `.github/workflows/` that tells GitHub what to run, and when (for example, on every pull request) |
| Job | One part of a workflow, run on its own fresh machine. A workflow's jobs run side by side unless one waits for another (`needs:`) |
| Step | One command, or one action, inside a job. Steps run in order, and the first failure stops the job |
| Action | A ready-made step from another repository, such as `actions/checkout`, which gets the code |
| Runner | The machine GitHub lends for one job: here always `ubuntu-latest`, wiped after the job |
| Container image | A packaged system the job runs inside. Our build and tests run inside Playwright's official image, which already holds the phone browsers |
| Artifact | Files a job keeps after it ends: the test report and screenshots, or the built site for the next job |
| Check | A job's result as shown on a pull request: a green tick or a red cross |
| Required check | A check that must pass before GitHub allows the merge |
| Ruleset | GitHub's protection of a branch: here, of `main` (section 2.6) |
| Environment | A named target of publishing (`github-pages`) with its own rules: here, only `main` may publish to it |

### 1.2 The workflows at a glance

| Workflow | File | Runs when | What it does | Typical time |
| --- | --- | --- | --- | --- |
| Tests | `.github/workflows/tests.yml` | Every pull request and every push to it; every push to `main` | Builds the app, runs every test, reviews new library versions | 2–4 min |
| PR description | `.github/workflows/pr-description.yml` | A pull request is opened, edited, pushed to, or reopened | Requires the ⚠️ alert when a sensitive file changes | 10–20 s |
| Publish | `.github/workflows/publish.yml` | Every push to `main` (a merge), or "Run workflow" | Builds and tests again, publishes, marks the release | 2.5–4 min |
| CodeQL | none: a GitHub setting | Every pull request, every push to `main`, and once a week | Scans the code and the workflows for security mistakes | ~1 min |
| Dependabot | `.github/dependabot.yml` | Once a week | Opens pull requests that update libraries and actions | — |

**Where to see them:** the repository's **Actions** tab lists every run, by workflow. On a pull request, the checks are listed at the bottom of the **Conversation** tab, and **Details** opens a check's run, step by step.

## 2. The workflow files

### 2.1 Tests (`tests.yml`)

The main check. It runs on every pull request, and again on `main` after each merge, to show that `main` still works with the change in it. On a pull request, GitHub tests the branch **as if it were already merged** into the current `main`, so a change that only breaks together with someone else's work is caught too.

It has two jobs, which run side by side.

**Job `dependency-review`** (pull requests only; at most 5 minutes). GitHub's dependency review looks at the libraries and actions the pull request adds or updates, and fails if GitHub's advisory database lists that version as vulnerable or harmful. It checks only what the pull request changes.

**Job `phone-tests`** (at most 15 minutes). It runs inside Playwright's official container image, `mcr.microsoft.com/playwright`, which already holds the phone browsers and the system libraries they need. Installing them on every run took from 46 seconds to over 10 minutes, depending on an Ubuntu mirror. Its steps, in order:

| # | Step | Command | Fails when |
| --- | --- | --- | --- |
| 1 | Get the code, with its full history | `actions/checkout` | — |
| 2 | Install Node 22 | `actions/setup-node` | — |
| 3 | Install the exact library files | `npm ci --no-audit --no-fund` | A file differs from its checksum in `package-lock.json`. No package's install script runs (`.npmrc`) |
| 4 | Check that each package is signed by npm | `npm audit signatures` | A package is not signed by the npm registry |
| 5 | Check the tests themselves | `node tools/check-tests.ts` | A test has no What / How / Interface description, or a test file holds a real address |
| 6 | Check the version was raised (pull requests only) | `node tools/check-version.ts origin/main` | The app changed and its version did not rise by exactly one step |
| 7 | Build the site | `npm run build` | Any stage of the build fails (section 3) |
| 8 | Run every test | `npx playwright test` | Any test fails (section 4) |
| 9 | Keep the report and screenshots | `actions/upload-artifact` | Never fails. Runs even after a failure; kept 14 days as `phone-test-screenshots` |

**The image's version must equal the `playwright` version in `package.json`.** Each Playwright version needs its own browser builds; if the two differ, every test stops at once with "browser not found". Change both in the same pull request (Dependabot does so when it updates Playwright).

### 2.2 PR description (`pr-description.yml`)

Some files can harm the app's security, the users' privacy, or someone's rights if changed carelessly: workflows, build tools, the page, code that reads the location, libraries, icons. The list is in DESIGN.md section 13.6. A pull request that changes one must start its description with the ⚠️ alert, which names each hazard and how it is handled, so the reviewer is warned before reading any code. This workflow enforces that.

```mermaid
flowchart LR
  A["Pull request opened, edited, or pushed to"] --> L["List the changed files"]
  L --> C{"Any sensitive file?"}
  C -->|"no"| OK["Pass"]
  C -->|"yes"| AL{"Description starts with the alert?"}
  AL -->|"yes"| OK
  AL -->|"no"| F["Fail, naming each sensitive file"]
```

- **A workflow of its own,** so that editing the description reruns only this check, in seconds, not the whole test run.
- **It runs `main`'s copy of `tools/check-sensitive.ts`,** not the pull request's. A pull request that weakens the check is still judged by the check as it was. (A pull request that edits this workflow file itself does run its own version of the workflow; that is one reason all of `.github/` is sensitive.)
- **The description is never part of a command.** It reaches the check through an environment variable (`PR_BODY`), so no text written in a description can run on the machine.
- **It checks that the alert is there, not that it is right.** Whether the alert names every hazard is the reviewer's judgment.
- **Dependabot's own pull requests need no alert:** the dependency review covers them. If a person adds a commit to one (for example with "Update branch"), the alert is needed again: add it, or comment `@dependabot recreate`.

### 2.3 Publish (`publish.yml`)

Publishes `main` after each merge. It does not wait for a person: the merge itself already needed passing checks and a code owner's approval. Section 6 explains the result: the address, the version tag, and how to go back.

It has three jobs. Each waits for the one before it, and if any fails, the next does not run:

| Job | What it does | Permissions |
| --- | --- | --- |
| `build` | In the same container image as `tests.yml`: `npm ci`, `npm audit signatures`, `npm run build`, and `npx playwright test` on that exact build. Reads the version from `package.json`. Keeps the built `site/` for the next two jobs | Read only |
| `publish` | Puts `site/` on GitHub Pages, through the `github-pages` environment | `pages: write`, and `id-token: write` to prove to GitHub Pages which workflow is publishing |
| `release` | If this version has no release yet: zips `site/`, tags the commit `v<version>`, and creates a GitHub Release with the zip and notes listing the merged pull requests. If the version already has one (only documents changed), it does nothing | `contents: write` |

- **The pull-request-only checks** (the test descriptions, the version raise, the dependency review) already passed before the merge, so `build` skips them.
- **One publish at a time:** `concurrency: publish` with `cancel-in-progress: false` queues a second merge's publish behind the first, and never stops a publish half-way.
- **Run workflow** (`workflow_dispatch`) starts it by hand. GitHub offers the button to anyone with write access, but the `github-pages` environment accepts only `main`, so a run can only publish `main` again (section 6).

### 2.4 Dependabot (`dependabot.yml`)

Once a week, Dependabot looks for newer stable versions of our npm packages and of the actions in our workflows, and opens a pull request for each update, at most 3 open at a time for each kind. Each one takes the normal path: the checks, a review, a merge by a person. Dependabot never merges.

- **Only versions at least 14 days old.** A hijacked release is usually found and removed within days; waiting keeps us from being among its first users.
- **Never a major version,** of a package or an action: a major version changes how it is used, so it needs a planned pull request.
- **Leaflet, which runs on the phone, gets patches only.** A minor version adds to its API, so it too waits for a planned pull request (DESIGN.md section 13.7).
- **Grouped updates:** Leaflet with its type descriptions; ESLint, typescript-eslint, and Prettier together. Each group comes as one pull request, because its members must match.

### 2.5 The actions we use

Each action is pinned to the commit ID of one release, with the version in a comment, so its code cannot change under us. A tag such as `@v4` can be moved to other code by whoever controls that repository; a commit ID cannot. Dependabot proposes the updates (section 2.4).

| Action | Version | Used in | What it does |
| --- | --- | --- | --- |
| `actions/checkout` | 4.4.0 | all three workflows | Gets the code |
| `actions/setup-node` | 4.4.0 | all three workflows | Installs Node 22 |
| `actions/dependency-review-action` | 5.0.1 | tests | Checks new versions against GitHub's advisory database |
| `actions/upload-artifact` | 4.6.2 | tests, publish | Keeps files after a job: the test report; the built site |
| `actions/download-artifact` | 4.3.0 | publish | Gets the built site in the `release` job |
| `actions/upload-pages-artifact` | 3.0.1 | publish | Packs `site/` for GitHub Pages |
| `actions/deploy-pages` | 4.0.5 | publish | Puts it on GitHub Pages |

### 2.6 What GitHub's settings add

Some of the pipeline is not in a file of ours but in the repository's settings, which only the owner can change (DESIGN.md section 12.5):

- **The `main` ruleset (`Protect-main`).** Every change comes through a pull request. A merge needs:
  - the three required checks green: "Type check, build, and phone tests (Android and iPhone)", "Dependency review (known vulnerable or harmful versions)", and "Sensitive paths need the ⚠️ alert";
  - one approval by a code owner, given after the last push.

  The branch need not be updated from `main` before merging. CodeQL is not a required check. The owner, as the repository admin, is on the ruleset's bypass list, set to "Always": it lets the owner merge their own pull requests, which GitHub does not let them approve, and would also let them push to `main` directly, which the owner never does (DESIGN.md section 15, question 5).
- **CodeQL**, GitHub's code scanner, in its default setup. It reads our TypeScript and our workflows for common security mistakes, such as outside text that could reach the page as HTML, or a workflow that runs text from a pull request. Its runs appear in the checks, and its findings in the **Security** tab.
- **The `github-pages` environment** accepts only `main`, so nothing else can be published.
- **GitHub Pages** is set to publish what the `publish` job hands it (Source: "GitHub Actions").

`trip-db`, the repository of public trips, has its own workflows: a check on every pull request, and a publish of the trips and their list after each merge (DESIGN.md section 12.1).

## 3. The build

`npm run build` turns the repository into `site/`, the exact folder the phone downloads. It is the same command on your computer, on every pull request, and before publishing: its stages and their order are written once, in the `build` script of `package.json`. Before the build, `npm ci` installs the exact library files listed in `package-lock.json`.

The first failure stops the build, so a site is never published half-built or unchecked. Stages 2 to 4 check the inputs before anything is built; stage 7, and then the tests (section 4), check the result. Run every command from the repository's root folder, the one holding `package.json`. The tools in `tools/` and the tests run only where the build runs; the phone gets only `site/`.

| # | Stage | Command | Stops the build on |
| --- | --- | --- | --- |
| 1 | [Clean](#31-clean) | `node tools/clean-site.ts` | — (it only deletes `site/`) |
| 2 | [Check our code](#32-check-our-code) | `npm run lint`: ESLint, Prettier, `tools/check-headers.ts` | A broken code rule, a layout difference, a missing license notice |
| 3 | [Check the libraries](#33-check-the-libraries) | `node tools/check-lockfile.ts` | A package in `package-lock.json` that is not from npm's registry, or has no checksum |
| 4 | [Check the version](#34-check-the-version) | `node tools/check-version.ts` | A version that is not a valid number |
| 5 | [Compile](#35-compile) | `node tools/compile-schema.ts`, `tsc`, `npm run bundle` | A schema error, a type error |
| 6 | [Assemble](#36-assemble) | `node tools/assemble-site.ts` | A missing file; an icon without its background circle |
| 7 | [Check references](#37-check-references) | `node tools/check-references.ts` | A file the site refers to is missing; an SVG that could run code |

### 3.1 Clean

Deletes `site/`, so every build starts from nothing and no file left by an earlier build can be published by mistake. It touches nothing else. It is a small tool of ours (Node's `rmSync`) rather than a shell command, because `rm -rf` and its Windows equivalent differ. On GitHub `site/` never exists yet, since each job starts on a fresh machine; the stage matters on your computer.

### 3.2 Check our code

Checks that our code follows the rules in `AGENTS.md`, "Code style", before anything is built. It only reads. It stops on any broken rule, naming the file, the line, and the rule. It covers `tools/` and `tests/` too: they never reach the phone, but they are our code.

| Check | Run by | On |
| --- | --- | --- |
| Code rules: no casts or `any`, size limits, names, unsafe calls such as `innerHTML` | ESLint, with `eslint.config.js` | Every `.ts` file |
| Layout: as `npm run format` lays it out, lines at most 120 characters | Prettier, with `.prettierrc.json` | The `.ts` files, `eslint.config.js`, `css/`, `index.html` |
| The license notice at the top of each file | `tools/check-headers.ts` | Every file we write, as git lists it (DESIGN.md section 14.1) |

### 3.3 Check the libraries

The approved libraries are the ones in `package-lock.json`: each one's exact version and the SHA-512 checksum of its files (DESIGN.md section 14.3). `npm ci` installs exactly those files, and stops if one differs from its checksum. This stage checks the lock file itself: every package must come from `https://registry.npmjs.org/`, over https, with a checksum. Without this, a pull request could point a package at another copy, hidden in a file of thousands of lines that reviewers rarely read. Adding a library needs no change here (skill `adding-libraries`).

### 3.4 Check the version

Checks that `version` in `package.json`, the app's version (DESIGN.md section 11.3), is three whole numbers joined by dots, such as `0.11.2`. It refuses a missing version, `0.1`, `v0.1.0`, or `0.1.0-beta`, because the phone compares this number to find updates, and the release tag is made from it. On a pull request the same tool, `tools/check-version.ts`, also checks that the version rose by exactly one step from `main` (section 2.1, step 6).

**Raising it.** The version is never typed: `npm run version:patch` (a fix) or `npm run version:minor` (something new for the user) raises it. The skill `raising-version` gives the rules for choosing. Only a change to "the app" needs a raise: a file that can change what the phone gets, listed as `APP_PATHS` and `APP_FIELDS` in `tools/check-version.ts`. Updating a tool that never reaches the phone (Playwright, ESLint, Prettier, TypeScript, `@types/…`) keeps the version, so a Dependabot update of a tool neither fails the check nor creates an empty release. No tool can tell a fix from a feature, so the reviewer checks that choice.

### 3.5 Compile

Three steps, in order:

1. **The trip schema becomes code.** `tools/compile-schema.ts` has Ajv turn the trip schema of the current format, `schema/trip-3.2.json`, into plain JavaScript, `src/format/trip-shape.cjs`, which the trip checker uses (DESIGN.md section 10.2). Ajv normally builds that code while the app runs, which the app's security policy forbids on the phone (DESIGN.md section 14.3), so it is built here instead. The file is rebuilt on every build and never committed.
2. **Type check.** `tsc` checks every file in `src/` with the strict settings of `tsconfig.json`, and every call into Leaflet against `@types/leaflet`. It writes nothing. A type error stops the build here, so `site/js/` never holds code that did not pass.
3. **Pack.** esbuild (`npm run bundle`) starts at `src/main.ts` and `src/check-worker.ts`, follows their imports, and writes `site/js/main.js`, `site/js/check-worker.js`, and `site/js/main.css`, with Leaflet, its styles, and its images (`site/js/images/`) packed in, and a source map for each. Our code is not minified, and each library's license comments are kept.

### 3.6 Assemble

Copies into `site/` the files the page needs, each named one by one, never a whole folder: `index.html`, `css/app.css`, `manifest.webmanifest`, and the app's five icon files. Naming files one by one means a file dropped into a folder by mistake is never published. It also copies the license of each library packed into the app to `site/licenses/<package>.txt`, as those licenses require; the list is in `tools/assemble-site.ts`, one line per library. Last, it writes `site/version.json` with the app's version.

Every file is copied byte for byte, except the pin icons. Each icon listed in `icons/icons.json` is copied into `site/icons/` without its dark background circle, so a pin's group colors show behind the white symbol (DESIGN.md section 5.4), with a note in the file saying we changed it, as its license asks. The build stops if an icon has no such circle, or if its id is not lowercase letters and digits joined by `-`. The icons' license goes with them, in `site/licenses/icons.txt` and `site/licenses/icons-apache-2.0.txt`.

### 3.7 Check references

Checks the finished `site/` the way an installer checks a package: every file it refers to must be in it. It reads the references written in the site's own files, so it grows with the app and needs no list to maintain.

| In | It follows |
| --- | --- |
| HTML (`index.html`) | `<script src>`, `<link href>`, `<img src>`, `<source src>` |
| The manifest | The icons it lists |
| JavaScript (`js/*.js`) | `import`, `export … from`, and `import(…)` of `./…` files, and the source map |
| CSS (ours, and `js/main.css`) | `url(…)`, `@import`, and the source map |

It also reads every file it reaches, so the whole chain from `index.html` is covered. It skips addresses on other websites, inline data (`data:`), and places within a page (`#…`). It stops the build on:

- **a missing file,** named with the file that refers to it: "js/main.css refers to ./images/layers.png, which is not in site/";
- **an address from the root,** such as `/js/main.js`, which breaks because the site lives under `/trip-map/`;
- **an address that leaves `site/`,** or one with a broken %-code;
- **an SVG that could run code:** `<script>` or `<foreignObject>` (also with a prefix, `<svg:script>`), an `on…=` handler, a `javascript:` address (also with spaces between its letters), or any `&#` character code. An SVG opened on its own runs such code outside the page's security policy (DESIGN.md section 14.3).

The SVG check catches mistakes and known tricks; it is not a full SVG reader. The real protection is publishing only files we name, from sources we trust (DESIGN.md section 14.1). The pin icons in `site/icons/` are named only while the app runs, so the tool reads every file in that folder too.

**What it cannot see:** addresses the code builds while it runs, such as `fetch("version.json")` or Leaflet's own icons. The tests catch those (section 4.1). When the app starts referring to files in a new way (an import map, a new kind of tag), extend the tool; the skill `adding-libraries` says so for libraries.

## 4. The tests

### 4.1 Three groups, and how they run

All tests are in `tests/` and run with Playwright, a tool that drives real browser engines. `playwright.config.ts` defines three groups, which Playwright calls projects:

| Group (project) | Files | Runs in | What it tests |
| --- | --- | --- | --- |
| `Android phone` | `*.spec.ts` | A simulated Pixel 7, in Chrome's engine | The app as a user uses it: taps, the map, the tray, fake GPS |
| `iPhone` | `*.spec.ts` | A simulated iPhone 15, in Safari's engine | The same tests, in Safari's engine |
| `Node` | `*.node.spec.ts` | Node, with no browser | Functions and tools called directly, especially with bad inputs. Run once |

How the phone tests run:

- **On the built site,** exactly what is published. Playwright starts `tools/serve-site.ts`, a small server of ours, on `http://localhost:8123`, and opens the app there, never at its real address.
- **Without the internet.** Map images are answered with blank tiles, GPS positions are fake, and any other outside request is answered by the test itself. A test never depends on a real server.
- **Every test also fails if the page throws an error,** or if the page asks for a file of our own site and does not get it, naming the file. This catches the addresses the build's stage 7 cannot see (section 3.7).
- **A screenshot of every test,** and a trace of every failed one, so a reviewer can see what each test saw.
- **No retries.** A test that sometimes fails is a bug, never something to run again until it passes.

The rules for writing tests are in DESIGN.md section 13.4 and the skill `writing-tests`.

### 4.2 Which checks run where

| Check | Your computer | Pull request | After a merge |
| --- | --- | --- | --- |
| Exact library files (`npm ci`) | When you run it | ✓ | ✓ |
| Packages signed by npm (`npm audit signatures`) | When you run it | ✓ | ✓ |
| Dependency review | — | ✓ | — |
| Test descriptions (`check-tests.ts`) | `npm run check-tests` | ✓ | — |
| Version raised by one step | `npm run check-version -- origin/main` | ✓ | — |
| The ⚠️ alert (`check-sensitive.ts`) | See section 5 | ✓ | — |
| Build stages 1–7 | `npm run build`, or `npm test` | ✓ | ✓ |
| Phone and Node tests | `npm test` | ✓ | ✓, on the exact build that is published |
| CodeQL | — | ✓ | ✓, and weekly |
| A tester on a real phone | — | — | After a new version is published (DESIGN.md section 13.2) |

### 4.3 The test files

| File | Group | What it tests |
| --- | --- | --- |
| `add-trip.spec.ts` | phones | Adding a trip: picking a file, downloading, pasting, the checker's report, keeping the trip |
| `install-and-security.spec.ts` | phones | Installing on the home screen; the browser's security policy |
| `install-help.spec.ts` | phones (mostly Android) | The Android install help card |
| `legend.spec.ts` | phones | The legend chips, the Legend view, Show all and Hide all |
| `main-screen.spec.ts` | phones | The map and "My location" |
| `site-card.spec.ts` | phones | The site card, Copy, the chosen pin's drop, and the pins' closed and closing-soon marks |
| `report-choices.spec.ts` | phones | The report's choices ("Remove the link", "Open anyway") |
| `tray.spec.ts` | phones | The tray: buttons, views, ‹ and Back, the handle's heights |
| `trip-list.spec.ts` | phones | The trip list by place |
| `check-trip.node.spec.ts` | Node | The trip checker, rule by rule, with bad inputs |
| `trip-format.node.spec.ts` | Node | The example trip in DESIGN.md section 10 passes the schema |
| `security-policy.node.spec.ts` | Node | `index.html`'s security policy equals the table in DESIGN.md section 14.3 |
| `document-links.node.spec.ts` | Node | Every link in the committed Markdown documents works |
| `review-marks.node.spec.ts` | Node | No committed document holds review marks |
| `check-references.node.spec.ts` | Node | Build stage 7, on small fake sites |
| `check-sensitive.node.spec.ts` | Node | The ⚠️ alert check |
| `check-coordinates.node.spec.ts` | Node | `tools/check-coordinates.ts`, with a fake map search service |
| `package-fields.node.spec.ts` | Node | Reading `package.json` for the version check |
| `trip-db-tools.node.spec.ts` | Node | `trip-db`'s check and trip list, on a fake `trip-db` |
| `legend-choice.node.spec.ts` | Node | The legend choice kept on the phone |
| `paste-trip.node.spec.ts` | Node | Finding a trip in pasted text |
| `site-card-links.node.spec.ts` | Node | The card's links, with harmful values, and Copy's text |
| `opening-hours.node.spec.ts` | Node | Open, closing soon, or closed at the trip's place |
| `pin-slices.node.spec.ts` | Node | A pin's color slices |
| `report-choices.node.spec.ts` | Node | Which links "Remove the link" removes |
| `tray.node.spec.ts` | Node | The tray's nearest height |
| `trip-places.node.spec.ts` | Node | Grouping trips by place |

## 5. Running everything on your computer

First-time setup is in [CONTRIBUTING.md](../CONTRIBUTING.md). Run every command from the repository's root folder.

**Before you push, run `npm test`.** It runs the whole build and every test, as GitHub does. If it passes on your computer, the Tests check almost always passes too.

| To do this | Run |
| --- | --- |
| Install the exact library files | `npm ci` |
| Build `site/` (stages 1–7) | `npm run build` |
| Build, then run every test (what GitHub runs) | `npm test` |
| Run the tests again without rebuilding | `npx playwright test` |
| Run one file | `npx playwright test tests/tray.spec.ts` |
| Run one group | `npx playwright test --project=iPhone` (or `"Android phone"`, `Node`) |
| Run the tests whose name matches | `npx playwright test -g "start screen"` |
| Watch the tests run, step by step | `npx playwright test --ui` |
| See the report and screenshots of the last run | `npx playwright show-report` |
| Open a failed test's trace | `npx playwright show-trace test-results/<test>/trace.zip` |
| See the app in your browser | `npm run serve`, then open `http://localhost:8000/` |
| Lay out the code as the build expects | `npm run format` |
| Check the test descriptions | `npm run check-tests` |
| Check the version raise against `main` | `git fetch`, then `npm run check-version -- origin/main` (it compares commits, so commit first) |
| Check that packages are signed | `npm audit signatures` |
| Check the alert, as the PR description workflow does (Git Bash) | `CHANGED_FILES="$(git diff --name-only origin/main...)" PR_BODY="<the description>" node tools/check-sensitive.ts` |

## 6. Publishing and releases

```mermaid
flowchart LR
  A["Merge into main"] --> B["build: build and test"]
  B --> P["publish: GitHub Pages"]
  P --> R{"Is this version already released?"}
  R -->|"no"| N["release: tag and GitHub Release"]
  R -->|"yes, only documents changed"| X["Nothing more to do"]
```

- **The address:** `https://projects-rs.github.io/trip-map/`.
- **When phones see it:** GitHub Pages lets browsers keep a copy for up to 10 minutes. After that, closing and reopening the app shows the new version.
- **The version:** each pull request that changes the app raises the version in `package.json` (section 3.4). The merge publishes it, and the `release` job tags it `v<version>`. A pull request that changes only documents keeps the version: its merge publishes (the site is rebuilt from `main`) but adds no release.
- **If publishing fails:** nothing is published, and the app stays as it was. Fix the cause in a new pull request; its merge publishes again.
- **Going back to an earlier version:** open a pull request that reverts the bad change (`git revert`), and merge it; it is checked, reviewed, and published like any change. Today this is the only way back, because the `github-pages` environment accepts only `main`. Publishing an old version straight from its tag (Actions → Publish → Run workflow, choosing the tag) would need two owner's settings together: the environment accepting `v*` tags, and a tag ruleset that lets only the owner create `v*` tags. Without that ruleset, anyone with write access could push a `v*` tag on an unreviewed commit and publish it.
- **After publishing:** a tester tries the new version on a real phone (DESIGN.md section 13.2).

## 7. When something fails

**1. Find the failed step.** On the pull request, click **Details** next to the red check. The run opens with the failed step expanded: the first red step is the cause, and the steps after it are skipped. Its log says what failed; most of our tools name the file, the line, and the rule.

**2. Reproduce it on your computer.** Update your branch from `main`, then run the same command (section 5). Most failures fail on your computer too.

**3. Fix it on the same branch and push.** The checks run again by themselves. Never rerun a failed test in the hope that it passes: a test that passes on your computer and fails on GitHub is a real bug, usually timing, or a difference between the Android and iPhone engines.

**To see what a phone test saw:** at the bottom of the run's summary page, under **Artifacts**, download `phone-test-screenshots`. Unzip it and open `playwright-report/index.html`: every test with its screenshot, and for a failed test its trace, which replays each step with the page as it was, the console, and the network.

**Common failures:**

| Message or symptom | Where | Cause, and the fix |
| --- | --- | --- |
| `npm ci` fails: the lock file is out of sync | Install | `package.json` changed without `package-lock.json`. Change the library with `npm install <package>@<version> --save-dev --save-exact` (skill `adding-libraries`), check that the lock file's diff touches only that library, and commit both files |
| "browser not found", or an executable does not exist | Tests | The image's version in the workflows differs from `playwright` in `package.json` (section 2.1). On your computer, run `npx playwright install chromium webkit` |
| `npm audit signatures` fails | Install | A package is not signed by npm. Do not merge; look into the package (skill `adding-libraries`) |
| "The app changed (…), but its version is …" | Version check | Run `npm run version:patch` or `npm run version:minor` (skill `raising-version`) |
| The version rose by more than one step | Version check | `main` moved on since your raise. Update the branch from `main`, then set the version to `main`'s plus one step |
| "Start the description with the ⚠️ alert …" | PR description | Add the ⚠️ alert at the top of the description and save; the check runs again by itself |
| A test has no description block | Test check | Add What, How, and Interface (skill `writing-tests`) |
| ESLint or Prettier errors | Build stage 2 | Run `npm run format`, then fix what ESLint names (file, line, rule) |
| A type error | Build stage 5 | Fix the error `tsc` names |
| "… refers to …, which is not in site/" | Build stage 7 | A new file is not copied: add it to `tools/assemble-site.ts` |
| A test fails only on GitHub | Tests | Download the screenshots and open the trace. Look for timing: wait for what the user sees, never for a fixed time |
| Publish failed | Publish | Nothing was published. Fix the cause in a new pull request |
| A Dependabot pull request suddenly needs the alert | PR description | A person added a commit. Add the alert, or comment `@dependabot recreate` |

## 8. How the pipeline is kept safe

The pipeline can change what every user's phone runs, so it is built to give an attacker as little as possible. The rules are in DESIGN.md sections 12 and 14.3; this is how the files carry them out.

- **Read-only by default.** Every workflow starts with `permissions: contents: read`. Only two jobs get more, both in `publish.yml`, and both run only on `main` after a reviewed merge: `publish` (`pages: write`, `id-token: write`) and `release` (`contents: write`).
- **No secrets.** No workflow holds a key or a token of ours. Each job gets only GitHub's own short-lived token, limited to the job's permissions above; only `release` uses it, to create the tag and the release. The checkout leaves no key on the machine (`persist-credentials: false`), so a test or a build tool cannot push code.
- **Pinned code.** Every action is pinned to a commit ID (section 2.5), and the container image to its exact digest (`@sha256:…`), so nobody can swap in other code under the same name. Two things are not pinned: Node, which is the newest 22.x, and GitHub's `ubuntu-latest` machine.
- **Checked libraries.** Exact versions with checksums (section 3.3), npm's signatures, no install scripts (`.npmrc`), the dependency review, and Dependabot's 14-day wait (section 2.4).
- **Text from a pull request never runs.** A description or a title reaches a check only through an environment variable, never inside a command (section 2.2).
- **A pull request cannot weaken its own check:** the alert check runs `main`'s copy (section 2.2).
- **Every change is reviewed:** the `main` ruleset requires a pull request, the three checks, and a code owner's approval after the last push; only the owner can bypass it (section 2.6). Which files need extra care is in DESIGN.md section 13.6.
