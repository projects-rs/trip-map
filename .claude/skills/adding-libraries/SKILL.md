---
name: adding-libraries
description: How to add or update a third-party library that the Trip Map app loads, and when to offer the owner a newer version that may change its API. Load before adding, updating, or removing any library, and when a pull request works on code that uses one.
---
<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->

# Adding or updating a library

A library the app loads runs with the same power as the app's own code, so it must be **exactly** the official release. Trip Map never stores libraries in the repository and never loads them from another website while running. The build (esbuild) packs each one, from its official npm package at an exact version, into the app's own file (DESIGN.md section 13.7). A version is written in one place only: `package.json`, with its files' checksums in `package-lock.json`.

## Before adding one

- Ask the owner first. A new library is a design decision: say what it is for, its size, its license, and why it is better than writing the code ourselves. Prefer a well-known, official, free, and well-tested library that does exactly the job to new code of our own (AGENTS.md, "Libraries"); for a library the phone runs, weigh its size and battery use against a few lines of our own.
- Only libraries with a license that allows this use (MIT, BSD, Apache-2.0, ISC). Never GPL code in the app.
- **For a library the phone runs, look inside** (AGENTS.md, "Libraries"; DESIGN.md section 13.7): what it does inside is not visible from our calls. Search its package files for `eval`, `new Function`, `innerHTML`, `fetch`, `XMLHttpRequest`, and `http` addresses, and read its documentation for "CSP" or "Content Security Policy". Tell the owner what was found and what it means: a library that builds code at run time is blocked on the phone, and is used only in a form compiled by the build; one that writes text as HTML is given only elements built with `textContent`; one that reaches another website needs that address in the security policy, which the owner approves, or is not used.
- **Look it up on deps.dev** (`https://deps.dev/npm/<package>`, Google's open-source insights, DESIGN.md section 14.3) and tell the owner what it shows: known vulnerabilities in the version chosen, its OpenSSF Scorecard (how well the project is run: code review, signed releases, maintainers' two-step sign-in), and how many packages it pulls in. A low score or a known vulnerability is not a ban, but the owner decides with it in hand.

## Steps

1. **Pick the exact version**: the latest stable release, at least two weeks old, of the library's official npm package. Never a range (`^1.9`), never "latest", never a beta.
2. **Add it to `package.json`** under `devDependencies`, with that exact version: the one place the version is written. If it has type descriptions (`@types/<package>`), add those too, at the same major.minor version.
3. **Import it** in our code, in one file of its own when it needs a gateway, as `src/leaflet.ts` is for Leaflet, and nowhere else: `import … from "<package>"`, and its styles with `import "<package>/….css"`. If the compiler needs to be told about a file the package has no types for, add it to a small `.d.ts` file, as `src/leaflet-module.d.ts` does. esbuild packs it into `site/js/` (stage 5, DESIGN.md section 13.9.5), with any images its CSS uses; stage 7 checks every file the page refers to is there.
4. **Count it as part of the app:** a library packed into the app gets one line in `APP_FIELDS` in `tools/check-version.ts` (`["devDependencies", "<package>"]`), so updating it raises the app's version (DESIGN.md section 13.9.4). A build or test tool that never reaches the phone does not.
5. **Publish its license:** add one line to `LICENSES` in `tools/assemble-site.ts` (the package and the file in it that holds the license); the build copies it to `site/licenses/<package>.txt`.
6. **Add a row to `NOTICES.md`**: name, use, license, and the credit the license asks for.
7. **Add it to Dependabot** in `.github/dependabot.yml`: a group with its type package, if it has one, so both update together; and, for both, an `ignore` entry for `version-update:semver-minor`, so only patches are proposed (DESIGN.md section 13.7). Majors are already ignored for every package.
8. **Install and test:** `npm install <package>@<version> --save-dev --save-exact` (and the same for its `@types/` package), which writes `package.json` and `package-lock.json`; then `npm test`. Commit both files together. If the package asks to run an install script, stop and ask the owner: install scripts are off (`.npmrc`, DESIGN.md section 14.3).

Never edit a library's files or rebuild them from its source, and never take them from anywhere but the official npm package: esbuild packs them as npm installed them. If the package cannot be installed, stop and tell the owner; do not build your own copy.

## Updating a library

Dependabot proposes only patches of a library (bug and security fixes, the same API), as pull requests that change `package.json` and `package-lock.json` together. A minor or major version changes the API, so it is never proposed: it is a planned pull request, with the library's changelog read and the design updated. Update its `@types/` package to the same major.minor version in the same pull request. The pull request says what changed in the library (its changelog). Moving to a new major version (Leaflet 2.0) is a planned change, not a routine update.

**Playwright moves with its image.** The tests run inside Playwright's official image, pinned in `.github/workflows/tests.yml` and `publish.yml` (`mcr.microsoft.com/playwright:v<version>-noble@sha256:<digest>`), whose version must equal `playwright`'s in `package.json`. Dependabot does not update the image, so a pull request that changes Playwright's version, Dependabot's included, also sets the image's new tag and digest in both files (the digest is the `Docker-Content-Digest` that `mcr.microsoft.com/v2/playwright/manifests/v<version>-noble` answers). If it is forgotten, the tests stop at once with "browser not found" (DESIGN.md section 13.9.8).

## Offering a newer version to the owner

Sometimes a version that changes the API is worth the work: it is faster, lighter on the battery, or closes a security hole. Because Dependabot never proposes those versions, nobody would notice them, so the agent looks and asks.

1. **Look:** when this skill is loaded, run `npm outdated` and note every library the phone runs that has a newer minor or major version than `package.json`.
2. **Read its release notes** (the changelog in the official repository or npm page) for what it brings and what it breaks.
3. **Ask the owner,** never decide alone. In a few lines: the version now and the one offered; what it brings (performance, battery, security fixes, features), with the release notes' own words for any security fix; what breaks, and which of our files would change, roughly how many lines; the risk; and a recommendation: move now, plan it as its own pull request, or wait.
4. **If the owner says yes,** it becomes a planned pull request of its own, never mixed into another feature: the library and its types together, every place the build names (`@types/leaflet`), our code adapted to the new API, the design updated, and the changelog summarized in the description. If the owner says no or wait, note the version, the reason, and the date in the pull request description's open points, which stay on GitHub. The same version may be offered again **one week** after that date, not sooner, unless something new makes it urgent: a security fix, or a problem it solves that we now have. A newer version than the one refused may be offered at once.

A known security hole in the version we use is the exception to waiting: say so at once, as the first thing in the answer.
