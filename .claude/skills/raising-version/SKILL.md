---
name: raising-version
description: How to choose and raise the app's version for a Trip Map pull request. Load before opening a pull request, and before every later push to one.
---
<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->

# Raising the app's version

The app's version is `version` in `package.json` (DESIGN.md section 11.3; docs/CI.md section 3.4). Every pull request that changes the app raises it once, and the merge becomes a release with that number. The number is never typed by hand: it is raised with a command, so it is always a valid number.

## 1. Did the app change?

Compare the pull request with `main` (`git diff --name-only origin/main...HEAD`).

- Only documents, tests, workflows, or tools that never reach the phone changed: **do not raise** the version. Updating Playwright, ESLint, Prettier, TypeScript, or `@types/…` is such a change.
- Any app file changed (`APP_PATHS` in `tools/check-version.ts`: `src/`, `index.html`, `css/`, `icons/`, `manifest.webmanifest`, `app-icon/`, `tsconfig.json`, `tools/assemble-site.ts`), or a line of `package.json` that shapes the phone's files (`APP_FIELDS`: the versions of `leaflet` and `esbuild`, and the `bundle` command): go on to step 2 (docs/CI.md section 3.4).

## 2. Which step

Ask in this order, and take the first "yes":

| Question | Step | Examples |
| --- | --- | --- |
| Can old trip files no longer be read, or is it a redesign of the app? | **major**, and **ask the owner first** | a new trip file format, a new main screen |
| Can the user see or do something new? | **minor** | a new button, screen, setting, or kind of pin |
| Anything else | **patch** | a bug fix, a text fix, faster code, a library update, a build change, a refactor |

## 3. Once per pull request, counted from `main`

1. Read `main`'s version: `git show origin/main:package.json`.
2. The new version is `main`'s plus one step, however many commits the pull request has.
3. If the pull request's version is already that number, do nothing.
4. If it was not raised yet, run `npm run version:patch` or `npm run version:minor` (npm's own `npm version`, without a tag: the `release` job tags after the merge).
5. If it was raised wrongly (for example a patch, but the pull request now adds a feature), set the exact number: `npm version 0.2.0 --no-git-tag-version`.
6. If another merged pull request raised `main`'s version meanwhile, update the branch from `main` and raise again from the new number.

## 4. Say it in the pull request

Write the raise and its reason in the description, for example "0.1.0 → 0.2.0: adds the legend panel". When unsure between two steps, take the higher one and say so, so the owner can decide in the review.

## What checks it

The checks on GitHub enforce the number, whoever made the pull request: `tools/check-version.ts` fails a pull request that changes the app without raising the version, or raises it by more than one step, and the build (stage 4) fails on an invalid number. Only the choice between patch and minor is left to the review; a wrong choice still gives a valid, higher number.
