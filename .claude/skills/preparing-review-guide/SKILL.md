---
name: preparing-review-guide
description: How to build, keep up to date, and archive the review guide for a Trip Map pull request, as a local file that is never committed. Load as soon as a PR is pushed and opened, after every later push, and before the PR is merged.
---
<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->

# Preparing a review guide

Every pull request gets a **review guide** before review is requested (AGENTS.md, "Review"). It lets a reviewer, who may not know TypeScript or the browser well, review the change thoroughly: what to read, in which order, what each part does, and where to look hardest. The process and the list of past reviews are in `docs/reviews/README.md`; the explanations shared by all reviews are in `docs/reviews/background.md`.

## 1. Background for the reviewer

Do not question the reviewer about what they know. `docs/reviews/background.md` already explains the basics (TypeScript next to C++, the browser and the phone, modules, events, classes, HTML and CSS, performance, build and publishing, tests, Leaflet), so the guide points there:

- At the top of the guide, link the `background.md` sections for the topics this PR touches (a PR with events links "Events", a PR with tests links "Tests"). A reviewer who knows a topic skips its link.
- Never repeat those basics inside the guide.
- If the PR needs an explanation `background.md` lacks, add it there, in its own commit, not to the guide.

## 2. Where the guide lives

- **Name:** "Trip Map PR #<GitHub number> (plan PR <n>): review guide", for example "Trip Map PR #4 (plan PR 1): review guide". GitHub's number comes first, because it is the one people see and click; the plan's number (DESIGN.md section 13.3) follows in brackets.
- **A local file, never committed:** `review-guides/pr-<GitHub number>-review-guide.md` in the author's copy of the repository. The folder is in `.gitignore`, so the guide never reaches the repository: its line numbers and code maps go stale.
- **When:** build it as soon as the pull request is pushed and opened, and update it on every later push (section 4).
- **Tell the reviewer** right away that it exists, with its path, and that VS Code shows it with its drawings (`Ctrl+K` then `V`). Write the same path in the PR description under "Review guide".
- **An author working in the cloud,** whose files the reviewer cannot open, sends the file to the reviewer instead, and sends it again after each update.

## 3. What the guide contains

Use this order. Leave out a part marked "when" if it does not apply; keep every "always" part, even if short. Be concise: tables for anything with several attributes, drawings in a text format (Mermaid) for flows and state machines, short sentences.

| # | Part | Contents | |
| --- | --- | --- | --- |
| 1 | Header | The hazard alert first, when the PR is sensitive, and the state of its independent review (see below); PR number and link, plan step (DESIGN.md 13.3), design sections followed, size in lines of code, check status | Always |
| 2 | Summary | What the PR does and why, in 3 to 5 lines | Always |
| 3 | Open decisions and owner's settings | Two short checkbox lists at the top, where the reviewer sees them first (see below) | Always (settings: when the PR needs any) |
| 4 | Change index | Tables of every changed file and every new, changed, or removed function, class, type, or constant, with a **Reviewed** box per row and links to the parts of the guide that explain it (see below). It is also the reviewer's progress list | Always |
| 5 | Background links | The `background.md` sections for the topics this PR touches (section 1) | When any |
| 6 | Reading order | Every file, in an order where each builds on the ones before, grouped in levels (0: what runs first; 1: the app; 2: tests and tools; 3: project rules), with the attention each needs: review carefully, read quickly, glance, or skip, and why | Always |
| 7 | Code map | For each new or changed file: every name (constants, types, classes, functions, fields), its kind, what it does, and what it interacts with. For a changed file, only what changed | Always |
| 8 | Line by line | For the files marked "review carefully": a table of lines, code, and meaning, with the C, C++, or Python equivalent where it helps | Always, for those files |
| 9 | Behavior | State machines as a drawing, and a state × event table covering every cell | When the PR has a state machine or flow |
| 10 | Decisions | Each decision the PR makes, the alternatives considered, and why | When any |
| 11 | Rules check | The AGENTS.md rules the PR touches, and whether each is enforced by a check or only written | Always |
| 12 | Tests | What the tests cover, what they do not, and the link to the run and its screenshots | Always |
| 13 | Review questions | Where to look hardest: failure paths, event order, cleanup, security, privacy, performance | Always |
| 14 | Try it | Steps on the phone, or in Chrome's phone simulation with a fake GPS position | When the user sees a change |

**The hazard alert (part 1).** When the PR matches a row of the sensitive table in DESIGN.md section 13.6, the guide starts with a ⚠️ alert, before anything else, with one line per hazard: **security**, **privacy**, or **rights** (copyright and licenses); what in the change raises it (a path, a new library and its license, code that reads the location, copied text); why; and **how and when it is handled**, so no point looks dropped:

- **Handled in this PR, before its merge:** name each step (a test, a check, the independent review, the reviewer's reading) and mark it done or pending.
- **Moved to another PR:** name it by its plan number (plan PR 3) and say what it will do; that PR's guide carries the point.
- **Later, at a named time:** "before release C", with the DESIGN.md section 15 question that keeps it.
- **Waiting for the owner:** the setting, listed under "Owner's settings" (part 3).

After the lines, a short **"Where each point stands"** block sums them up in three lists: solved in this PR, moved elsewhere (where, and when), and waiting for the owner. Findings of a wider security walk-through, not caused by this PR, follow in a table with their level, solution, and state.

Look at what the code does, not only at paths: a privacy or rights hazard often hides in a file no path rule names. Link the reviewer to [Reviewing sensitive files](../../../docs/reviews/background.md#11-reviewing-sensitive-files) for what to check in each kind of file. The PR description starts with the same alert. Mark those files **review carefully** in the reading order.

**The independent review (part 1).** Every sensitive PR (a row of the table in DESIGN.md section 13.6 matches, even when no real hazard is left to mark) is reviewed by a new agent session that did not write it, with the skill `reviewing-security`, before the human review. The header shows its state on one line, right after the alert or alone when there is none: **pending**; or **done**, with the path of its findings file (`review-guides/pr-<number>-security-review.md`) and how many findings are answered. Tell the owner when it is due: after the PR is pushed, and again after a push that changes a sensitive file; the agent `security-reviewer` runs it.

**Open decisions and owner's settings (part 3)** sit at the top of the guide, right after the summary, so the reviewer sees at once what waits for them:

- **Open decisions:** one checkbox per question only the reviewer or the owner can answer (a rule to add, a choice between two designs). Each says in one line what it is and what the author recommends; a longer explanation goes in the chat or in part 10 (Decisions), linked. When decided, tick it and add the outcome and the commit that carried it out ("yes, done in 42ce396"). A decision not taken by the merge becomes an issue.
- **Owner's settings:** one checkbox per repository or organization setting the PR needs, which only the owner can change (AGENTS.md): what to set and where (`Settings → Pages → Source: GitHub Actions`). The author never changes a setting, only lists it; the owner ticks it when done.
- **The same two lists are in the PR description,** under "Review status", so they can be seen on GitHub and by any session that cannot open the guide. Keep both copies the same.

**The change index (part 4)** is the reviewer's map of the whole PR and their progress list: they start there, jump to each explanation, and tick each row when reviewed. One table per level of the reading order (part 6), under a short bold label ("Level 1: the app"). Every changed file has its own row, named by its full path: never two files in one row, so the tables list exactly the files GitHub counts in the PR. One row per file: its Name cell lists every new, changed, or removed name in it, and its "What it does" cell explains, in a few sentences, what the file does, how its names work together, and, for a file to review carefully, why. A file with no named items (a document, a settings file) names its part instead ("(the page)", "rules"). Check after every update that the number of files in the tables equals GitHub's "Files changed".

| <mark data-review="new">Reviewed</mark> | <mark data-review="new">File</mark> | <mark data-review="new">Lines</mark> | <mark data-review="new">Attention</mark> | <mark data-review="new">Hazard</mark> | <mark data-review="new">Name</mark> | <mark data-review="new">Kind</mark> | <mark data-review="new">What it does</mark> | <mark data-review="new">Explained in</mark> |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <mark data-review="new">☐</mark> | <mark data-review="new">`src/location.ts` (new, commit 2)</mark> | <mark data-review="new">+161 −0, 98 code</mark> | <mark data-review="new">**Review carefully**</mark> | <mark data-review="new">🟠 <span style="color:orange">Documentation needed: centering the map on the user makes the phone ask the tile server for that area; write it in DESIGN.md 14.2 and the privacy notice</span></mark> | <mark data-review="new">`STREET_ZOOM`, `MyLocation` (`onTap`, `onPosition`, `onError`, `onDragStart`, `setMode`, `stopWatching`, `removeMarker`)</mark> | <mark data-review="new">constant, class, methods</mark> | <mark data-review="new">The location button: the first tap starts watching the GPS and shows the blue dot; the second follows the user; dragging the map stops following; errors become a short message. Why carefully: it is the only code that asks for the phone's location</mark> | <mark data-review="new">[Code map](#7-code-map-srclocationts) · [Line by line](#8-line-by-line-srclocationts)</mark> |
| <mark data-review="new">☐</mark> | <mark data-review="new">`tools/serve-site.ts` (new, commit 3)</mark> | <mark data-review="new">+74 −0, 41 code</mark> | <mark data-review="new">**Review carefully**</mark> | <mark data-review="new">—</mark> | <mark data-review="new">`SITE`, `HOST`, `CONTENT_TYPES`, `fileFor`, `answer`</mark> | <mark data-review="new">constants, functions</mark> | <mark data-review="new">The test server, on this computer only (`HOST`): `answer` handles each request, `fileFor` maps its address to a file inside `site/` and refuses anything outside it, and `CONTENT_TYPES` names the file's type. Why carefully: it must never send a file from outside `site/`</mark> | <mark data-review="new">[Code map](#7-code-map-toolsserve-sitets)</mark> |
| <del data-review="old">Reviewed</del> | <del data-review="old">File</del> | <del data-review="old">Attention</del> | <del data-review="old">Hazard</del> | <del data-review="old">Name</del> | <del data-review="old">Kind</del> | <del data-review="old">What it does</del> | <del data-review="old">Explained in</del> |
| <del data-review="old">☐</del> | <del data-review="old">`src/location.ts` (new, commit 2)</del> | <del data-review="old">**Review carefully**</del> | <del data-review="old">🟠 <span style="color:orange">Documentation needed: centering the map on the user makes the phone ask the tile server for that area; write it in DESIGN.md 14.2 and the privacy notice</span></del> | <del data-review="old">`STREET_ZOOM`, `MyLocation` (`onTap`, `onPosition`, `onError`, `onDragStart`, `setMode`, `stopWatching`, `removeMarker`)</del> | <del data-review="old">constant, class, methods</del> | <del data-review="old">The location button: the first tap starts watching the GPS and shows the blue dot; the second follows the user; dragging the map stops following; errors become a short message. Why carefully: it is the only code that asks for the phone's location</del> | <del data-review="old">[Code map](#7-code-map-srclocationts) · [Line by line](#8-line-by-line-srclocationts)</del> |
| <del data-review="old">☐</del> | <del data-review="old">`tools/serve-site.ts` (new, commit 3)</del> | <del data-review="old">**Review carefully**</del> | <del data-review="old">—</del> | <del data-review="old">`SITE`, `HOST`, `CONTENT_TYPES`, `fileFor`, `answer`</del> | <del data-review="old">constants, functions</del> | <del data-review="old">The test server, on this computer only (`HOST`): `answer` handles each request, `fileFor` maps its address to a file inside `site/` and refuses anything outside it, and `CONTENT_TYPES` names the file's type. Why carefully: it must never send a file from outside `site/`</del> | <del data-review="old">[Code map](#7-code-map-toolsserve-sitets)</del> |

- <mark data-review="new">**Reviewed:** ☐ when the guide is built. The reviewer changes it to ☑, and only the reviewer: never tick a row for them, and when unsure whether a row was reviewed, leave ☐ and ask. When a later commit changes a ticked row, set it back to ☐ and add ⚠️ (changed after review), with the change named in "What it does". Exception (owner's decision, 2026-11-28): a commit that only lays out the code with the formatter (`npm run format`, no code changed) keeps the ticks; so does a commit that only adds brackets around comparisons (AGENTS.md "Code style", owner's decision 2026-12-04). Name it, and the files it touched, in a note under the change index instead. There is no separate checklist of files: these tables are the one list.</mark>

<details data-review="old" open><summary>Old text: 1 line</summary>

- <del data-review="old">**Reviewed:** ☐ when the guide is built. The reviewer changes it to ☑, and only the reviewer: never tick a row for them, and when unsure whether a row was reviewed, leave ☐ and ask. When a later commit changes a ticked row, set it back to ☐ and add ⚠️ (changed after review), with the change named in "What it does". Exception (owner's decision, 2026-11-28): a commit that only lays out the code with the formatter (`npm run format`, no code changed) keeps the ticks; name it, and the files it touched, in a note under the change index instead. There is no separate checklist of files: these tables are the one list.</del>

</details><!-- review -->


- **File:** the full path, then in brackets how it changed and by which commit: new, changed, renamed (old name → new), or removed. A removed file has no row: it is no longer in the PR's files, so mention it in the summary instead.
- <mark data-review="new">**Lines:** how much of the file the PR changes, so the reviewer can plan the time: the lines added and removed as GitHub counts them (`git diff --numstat origin/main...HEAD`), such as `+161 −0`; for a code or test file, also the code lines it adds, without comments and blank lines, such as `98 code` (the count the 300 to 500 line limit uses, AGENTS.md). Under the last table, the totals in one line.</mark>
- **Attention:** the same words as the reading order (part 6): **review carefully**, read quickly, or glance.
- **Hazard:** each hazard the file raises, by the table of DESIGN.md section 13.6, with a few words on what raises it: ⚠️ security, ⚠️ privacy, or ⚠️ rights; several when it raises several; — when none. Mark only a real hazard: something this change can do by itself that sends or exposes a user's data, writes to or publishes from the repository, lets outside text run as code, or breaks a license if something is missing. A setting that only proposes or restricts, and still goes through review (a read-only workflow, Dependabot, CODEOWNERS), is not one. A hazard the PR already handles (a credit given, a permission limited to the one job that needs it) is not marked either. Judge by what the file does in this PR, not by its path alone: a document or a skill that only writes rules about a hazard, and a tool that only checks for one, get — unless the change weakens or removes such a rule. Two levels, so the reviewer is warned without being alarmed for nothing:
  - **⚠️ A real hazard**, one the code must change to close: it ends with a suggested fix in red, `🔴 <span style="color:red">Fix: …</span>`.
  - **🟠 Documentation needed**: a known, low risk that comes with how something works (every online map shows its tile server the area viewed) and that only needs to be written down for the user and the reviewer: `🟠 <span style="color:orange">Documentation needed: … ; write it in …</span>`, saying where. It is not a hazard and needs no code change.

  VS Code's preview shows the colors; the 🔴 and 🟠 keep them visible where colors are stripped. The alert at the top uses the same level: ⚠️ when there is a real hazard, 🟠 when there are only points to document. A file with a hazard is always **review carefully**.
- **Name:** the names the file adds, changes, or removes; a removed name is marked "removed".
- **Kind:** constant, type, class, method, field, function, or file; several, when the row lists several names.
- **What it does:** a few sentences: what the file does, how its names work together, and, for a file to review carefully, why it needs care. A row changed after review says what changed and in which commit. For a file on a row of DESIGN.md section 13.6's table, it ends with **"You check:"** and that kind of file's questions from [background.md, section 11](../../../docs/reviews/background.md#11-reviewing-sensitive-files), each answered in a few words where the guide can ("permissions: still `contents: read`"), so the reviewer confirms instead of searching.
- **Explained in:** a link to every part that covers the row: its code map, its line-by-line table, the behavior drawing, a decision. Each file gets its own heading in parts 7 and 8, such as `### 7. Code map: src/location.ts`, so the link is the heading's anchor: lowercase, spaces as `-`, punctuation dropped (`#7-code-map-srclocationts`). VS Code's Markdown preview and GitHub both follow these links.
- Order the rows as in the reading order (part 6), and check after every update that every link still lands on its heading.

Every fact in the guide is checked against the PR's latest commit: line numbers, names, sizes, check results. Link code at that commit, not at the branch, so links stay correct.

## <mark data-review="new">3a. Review marks in the documents (decided 2026-12-04)</mark>

<mark data-review="new">Every `.md` file the pull request changes is marked **in the file itself**, so the reviewer reads each document as it is and sees at once what is new and what is gone. Only `.md` files; code is reviewed with the guide.</mark>

- <mark data-review="new">**Mark:** as soon as the pull request is pushed, run `node tools/mark-review.ts mark origin/main`, and commit "Review marks for <the files>". What it shows, in VS Code's preview (`Ctrl+K` then `V`):</mark>
    - <mark data-review="new">new or changed text **highlighted**;</mark>
    - <mark data-review="new">the old text of a changed line under it, **struck through**, in a box headed "Old text";</mark>
    - <mark data-review="new">removed lines put back where they were, struck through, headed "Removed", folded when longer than 5 lines;</mark>
    - <mark data-review="new">table rows stay rows of their table; a changed code block gets one note above it, "Changed code below", since a code block cannot hold a mark.</mark>
- <mark data-review="new">**Link** each marked document from the guide's change index.</mark>
- <mark data-review="new">**Unmark** what the reviewer has reviewed: a whole file with `node tools/mark-review.ts unmark <file>`, or a part by hand, and commit "Remove review marks from <the files>". The text is then exactly the new text again; the tests check that marking and unmarking give a document back exactly.</mark>
- <mark data-review="new">**A later push** that changes a marked document: unmark it, then mark it again from `origin/main`.</mark>
- <mark data-review="new">**Before the merge:** the test "no document is left with review marks" fails while any mark is left, so a pull request cannot be merged before its documents are reviewed and unmarked.</mark>

## 4. Keep it in sync during review

- After every new commit: update the change index (new rows, changed links), and the line numbers, tables, sizes, and check status the commit affects.
- When the independent review's findings arrive: link the file in the header, answer every finding in it (fixed, with the commit, or why not), turn a finding that needs a change into a hazard mark on its file's row (⚠️ with a red fix, or 🟠 documentation needed), and remove the mark once the fix is pushed.
- When the reviewer asks a question in the conversation, answer it there, then add the answer to the guide, in the part it belongs to. If it explains a general concept, add it to `background.md` instead and link it.
- Tick open decisions and owner's settings as they are done, with the outcome and the commit, in the guide and in the PR description.

## 5. Before the merge: a short archive

The guide itself is not kept. Before the merge:

1. **Check the independent review** of a sensitive PR: done, and every finding answered. If not, stop and tell the owner.
2. **Check the documents.** Every decision taken during review must already be in DESIGN.md, `docs/ARCHITECTURE.md`, or `background.md`, written by its own commit during the review (AGENTS.md: a pull request keeps the design in sync). If one is missing, add it now in a new commit. Nothing is copied from the guide into those documents.
3. **Open decisions** not taken become GitHub issues.
4. **Post a short archive comment** on the PR, headed "Review guide (archived at merge)", extracted from the guide: the summary, each decision with its reason, the questions and answers worth keeping, and the open decisions left, with links to their issues. At most about 60 lines: no code map, no line-by-line tables, no reading order.
5. **Add a line** for the PR to the list in `docs/reviews/README.md`.
6. **Delete the local guide file,** and tell the reviewer it is archived.
