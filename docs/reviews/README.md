<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Reviews

How pull requests are reviewed in Trip Map (DESIGN.md section 13.6; AGENTS.md, "Review").

## The flow

```mermaid
flowchart LR
  A[Author pushes and opens the PR] --> C[Author builds the review guide locally<br/>skill preparing-review-guide,<br/>tells the reviewer where it is]
  C --> B[Checks on GitHub are green]
  B --> D[Reviewer reads the guide and the code,<br/>comments on GitHub, asks questions]
  D --> E[Author answers each comment,<br/>pushes the fixes, updates the guide]
  E --> D
  D --> F[Reviewer approves]
  F --> G[Author posts a short summary on the PR,<br/>open points become issues, deletes the file]
  G --> H[Owner or a CODEOWNERS member merges]
```

- **The review guide** is a temporary document for one pull request: what to read, in which order, what each part does, and where to look hardest. It is a local file, `review-guides/pr-<number>-review-guide.md`, in a folder `.gitignore` keeps out of the repository, because its line numbers and code maps go stale. The author builds it when the PR is pushed and tells the reviewer where it is.
- **What lasts** goes into the documents during the review, by its own commits: decisions into DESIGN.md, the code's organization into `docs/ARCHITECTURE.md`, general explanations into [background.md](background.md). Nothing is copied from the guide. At merge, open points become issues and a short summary of the guide (at most about 60 lines) is posted on the PR.
- **Sensitive pull requests:** a pull request that raises a security, privacy, or rights hazard listed in DESIGN.md section 13.6 starts its guide and its description with a ⚠️ alert naming each hazard, and the change index marks each file's hazard: read those files with the most care. Security: workflows, build tools, libraries, `index.html`, code that reads outside data. Privacy: the location, what is stored or sent, logs. Rights: licenses of libraries, fonts, icons, images, map data, and anything copied. Before the human review, a separate agent session that did not write it reviews it with the skill `reviewing-security` (the agent `security-reviewer`), and the alert links to its findings and the author's answers. Who does what is below.

## Who does what

The machine checks what it can decide for sure, the author explains, the security agent doubts, and the reviewer decides. The reviewer never has to find problems alone in raw code.

| Who | When | What they do |
| --- | --- | --- |
| **The checks on GitHub** | Every push, and every edit of the description | Everything a machine can decide: the tests and the build, the version and the lock file, npm's signatures, the dependency review, the security policy test, harmful SVGs, and the ⚠️ alert when a sensitive path changed. A red check means: do not approve yet |
| **The author** (a person or an agent), with the skill `preparing-review-guide` | Before asking for review | Writes the alert: each hazard, why, and how and when it is handled. Flags what no check can see: code that reads the location or outside data, stores or sends data, or copies text. Names the source of every new picture or font. Builds the guide, with each flagged file's questions from [background.md, section 11](background.md#11-reviewing-sensitive-files) |
| **The agent `security-reviewer`**, with the skill `reviewing-security` | After the push, before the reviewer | Reads only the code, `AGENTS.md`, and DESIGN.md section 14, in a fresh context. Looks for anything that got looser and anything the author missed. The author answers every finding before the human review |
| **The reviewer** | Last | Checks that the checks are green; answers each flagged file's questions (section 11), mostly "did anything get looser?"; accepts or questions each answer to the security agent's findings; decides the open decisions and makes the owner's settings; then approves |

## Files here

| File | What it is |
| --- | --- |
| `README.md` | This page: the flow, and the list of reviews |
| [background.md](background.md) | Explanations shared by all reviews: TypeScript for C, C++, and Python readers, the browser and the phone, events, classes, styles, performance, the tests, Leaflet and the map |

## Reviews so far

| PR | Plan step | What it reviewed | Guide |
| --- | --- | --- | --- |
| [#4](https://github.com/projects-rs/trip-map/pull/4) | Step 1, plan PR 1 | The map and My location, TypeScript and the build, publishing on merge and releases, the project rules and CONTRIBUTING.md | Started as a Claude Doc, then a local file once guides became local; summary on the PR at merge |
| [#16](https://github.com/projects-rs/trip-map/pull/16) | Step 1, plan PR 2 | Install on the home screen (the manifest, the icon), the browser security policy, stage 7 reading the manifest, and the security walk-through's findings | A local file; independent security review after the merge (4 low findings, fixed in plan PR 3); summary on the PR |
| [#17](https://github.com/projects-rs/trip-map/pull/17) | Step 1, plan PR 3 | Safer pull requests and reviews: dependency review, the sensitive-files check, the PR template, the security-review agent, the privacy and policy tests, the checks done by hand, and the fixes from plan PR 2's and its own security reviews | A local file; independent security review before the human review (9 findings, all answered); summary on the PR |
| [#20](https://github.com/projects-rs/trip-map/pull/20) | Step 1, plan PR 5 | Install help on Android: one card, Chrome's install window or the menu's item, "Open in Chrome" in app browsers, and the first thing kept on the phone | A local file; independent security review before the human review (3 findings, all answered); summary on the PR |
| [#22](https://github.com/projects-rs/trip-map/pull/22) | Step 2, plan PR 6 | Trip format 3.0 and its schema, the checker's rules (integrity, privacy, security), no dates of travel, public phone and e-mail, when the format changes, group syncing A + B, Ajv in the format test, and the rule to prefer a proven library | A local file; independent security review before the human review (6 findings, all answered); summary on the PR |
| [#23](https://github.com/projects-rs/trip-map/pull/23) | Step 2, plan PR 7 | The trip checker: rules I1 to I12, S1 and S2, links R1 to R6, contexts own, group, and public, the size and nesting limits, the schema compiled by the build; one source of truth, brackets in tests, no dates in documents, marked copies of changed documents, and the document-links test | A local file, with marked copies of the changed documents; independent security review before the human review (8 findings, all answered); summary on the PR |
| [#51](https://github.com/projects-rs/trip-map/pull/51) | No plan step (documents) | The CI explained in its own document, docs/CI.md; DESIGN.md rewritten in plain English and shortened, its history moved to docs/design-history.md; five contradictions settled, the checker page and scripts dropped, and the `main` bypass described as it is set | A local file, with marked copies of changed documents, read by read flows; independent security review before the human review (2 medium findings fixed, 6 low and 1 question answered); summary on the PR |
| [#52](https://github.com/projects-rs/trip-map/pull/52) | Step 4, plan PR 12 | The site card (buttons shown only when the site has them, half height, legend labels), opening hours at the trip's place, the pins' closed and closing-soon marks with one timer, trip format 3.1 with a private note (refused in public trips, rule I11), and ARCHITECTURE.md rows as numbered points | A local file, with marked copies of changed documents; independent security review before the human review (2 should-fix findings fixed, 2 questions decided by the owner); summary on the PR |
| [#53](https://github.com/projects-rs/trip-map/pull/53) | Step 4, follow-up to plan PR 12 | The chosen pin drawn as a drop while its card is open, found in the owner's test on the phone | A local file, with marked copies of changed documents; independent security review (nothing medium or higher; 1 low finding fixed); summary on the PR |
| [#55](https://github.com/projects-rs/trip-map/pull/55) | Step 4, plan PR 13 | Copy on the site card, a WhatsApp button (trip format 3.2), the phone and WhatsApp numbers shown on the card, and the navigation panel moved to step 5a and release B ("In another app" in release F) | A local file, with marked copies of changed documents; independent security review (1 medium finding fixed, 1 dropped by the owner; low findings fixed or accepted); summary on the PR |
| [#54](https://github.com/projects-rs/trip-map/pull/54) | Step 15, design only | Richer site descriptions, what visitors think in the AI's own words, the author's own rating, and a "See on Google Maps" link on trip sites only | Documents only, no guide; independent security review (2 medium findings fixed: the link listed in section 14.2 and kept off own and group sites; no review site named as a source) |
| [#58](https://github.com/projects-rs/trip-map/pull/58) | Step 7, plan PR 38 | More opens Settings and About: the version, a privacy notice that a test keeps in step with the security policy, and the notices with a link to each license; "Send feedback" moved to release D | A local file, with marked copies of changed documents; independent security review (nothing medium or higher; 1 low finding fixed); summary on the PR |
| [#60](https://github.com/projects-rs/trip-map/pull/60) | Release B, step 8, plan PR 22 | Navigate opens the navigation panel with the walk from the FOSSGIS routing server; Start draws the route with a strip and End; the walk line on every site card while the blue dot is on (private sites included, the owner's decision); Navigate turns location on | A local file, with marked copies of changed documents, read by run-time flows per trigger; independent security review (2 medium findings: the notices row fixed, private sites kept by the owner; 6 low left open); summary on the PR |
