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
- **Sensitive pull requests:** a pull request that raises a security, privacy, or rights hazard listed in DESIGN.md section 13.6 starts its guide and its description with a ⚠️ alert naming each hazard, and the change index marks each file's hazard: read those files with the most care. Security: workflows, build tools, libraries, `index.html`, code that reads outside data. Privacy: the location, what is stored or sent, logs. Rights: licenses of libraries, fonts, icons, images, map data, and anything copied. Before the human review, a separate agent session that did not write it reviews it with the skill `reviewing-security`, and the alert links to its findings and the author's answers.

## Files here

| File | What it is |
| --- | --- |
| `README.md` | This page: the flow, and the list of reviews |
| [background.md](background.md) | Explanations shared by all reviews: TypeScript for C, C++, and Python readers, the browser and the phone, events, classes, styles, performance, the tests, Leaflet and the map |

## Reviews so far

| PR | Plan step | What it reviewed | Guide |
| --- | --- | --- | --- |
| [#4](https://github.com/projects-rs/trip-map/pull/4) | Step 1, PR 1 | The map and My location, TypeScript and the build, publishing on merge and releases, the project rules and CONTRIBUTING.md | Started as a Claude Doc, then a local file once guides became local; summary on the PR at merge |
