<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Rules for AI coding tools

Trip Map is a web app for phones. The design is in [docs/DESIGN.md](docs/DESIGN.md); how the code is organized is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). These rules apply to every AI tool that changes this repository.

## The owner decides

- A pull request can be approved and merged by the project owner or by a member listed in `.github/CODEOWNERS`.
- Only the project owner can change the organization, project, or repository settings.
- Follow the design. If a change needs a decision the design does not make, ask; do not decide alone.
- **The code and the documents always agree.** Every change, to code or to a document, is cross-checked against all the others: the code, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`, this file, the skills in `.claude/skills/`, `CONTRIBUTING.md`, `README.md`, and any plan or specification added later. Search them for every name, rule, file, and number the change touches, and update each place that no longer agrees in the same pull request. If two of them disagree and the right answer is not clear, ask the owner which one is right; never pick one alone. The pull request description says which files were cross-checked (DESIGN.md section 13.6).

## Design documents

- The design document (`docs/DESIGN.md`) may be split into several documents as the project grows; each is linked from the design's table of contents.
- Every drawing, flow chart, or diagram is written in a text format, such as Mermaid or SVG, so it can be reviewed and changed like code. Use a drawing when it makes a complex flow or design simpler to understand than words.
- No dates in the text: write a decision as it stands, without when it was made, discussed, or changed; the design's version history (`docs/design-history.md`) records when. Keep a date only where it is itself information (a trip's date, an example, when a fact was checked).

## Pull requests and commits

- **Branch names say who pushes the branch and what it holds:** `dev/<first.last>/<descriptive_info>` for a person, for example `dev/reuven.shefer/first_basic_app`, and `dev/<agent>/<descriptive_info>` for an agent working alone, for example `dev/claude/legend_panel`. Lowercase, words joined by `_`. A person working with an agent on their own computer, where the person commits and pushes, uses their own name. Never commit to `main` directly.
- **One feature or theme per pull request,** defined in advance and meeting a concrete need of the app, as split in the "Pull requests" column of DESIGN.md section 13.3.
- **Every pull request is described in a design document, and stays in sync with it.** If the code changes something the design describes, the same pull request updates the design.
- **At most 300 to 500 lines of code** in one pull request, not counting comments, blank lines, and documents. If a change needs more, **ask the owner before going on**, and let the owner choose: break it into commits (below), split it into several pull requests, or allow a longer pull request this time.
- **A larger pull request is broken into commits,** each holding one concrete piece: one idea, one class, or one module, with its own working code flow. Whoever merges decides whether to squash them into one.
- **A pull request that changes the app raises its version** in `package.json`: a patch for a fix, the minor for a feature (DESIGN.md section 11.3). Never type the number: run `npm run version:patch` or `npm run version:minor`, and load the skill [`raising-version`](.claude/skills/raising-version/SKILL.md) before opening a pull request and before every later push to one. A check fails the pull request if the app changed and the version did not rise by exactly one step. Its merge becomes a release.
- **Every pull request and commit has a message that states its content clearly:** a first line of at most 72 characters saying what changed, then, after a blank line, why.
- **Every pull request has a full description:**
    - the main features added, as a short list: what is new for the user or for the project;
    - the main changes;
    - each touched file, why it was needed, and whether it is sensitive (DESIGN.md section 13.6): its hazard and how it is handled, or "—";
    - the files cross-checked for agreement ("The owner decides");
    - the design sections that drive the change, with links;
    - how it was tested, and what the owner should try on the phone;
    - anything it leaves open: unfinished parts, questions, or settings only the owner can change.

## Review

- As soon as a pull request is pushed and opened, the author (person or agent) builds its **review guide** with the skill [`preparing-review-guide`](.claude/skills/preparing-review-guide/SKILL.md): a local file, `review-guides/pr-<number>-review-guide.md`, never committed. The author tells the reviewer it exists and names its path in the PR description. The process is in [docs/reviews/README.md](docs/reviews/README.md).
- The guide never repeats the basics: those are in [docs/reviews/background.md](docs/reviews/background.md), linked as the reviewer needs.
- The guide is kept in sync with the pull request: every new push updates it.
- **Marked copies of documents:** for every `.md` file the pull request changes, the author makes a copy marked with its new, changed, and removed text (`node tools/mark-review.ts mark origin/main <PR number>`), next to the review guide in `review-guides/`, never committed; the real documents are never marked, and a test fails if one holds a mark (skill `preparing-review-guide`).
- **Comments and answers:**
    - The reviewer comments on GitHub, on the line of code the comment is about.
    - The author answers every comment in that comment's own thread, so each question and its answer stay together.
    - Only the reviewer marks a thread as resolved, once the answer or the fix is enough.
    - An answer that explains something worth keeping, such as how a lasting feature works or a reason that will matter later, is also added to the permanent document it belongs to: `docs/DESIGN.md`, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), or [docs/reviews/background.md](docs/reviews/background.md). This is a judgment, not a must: an answer that matters only to this pull request stays in its thread and the review guide.
- **A sensitive pull request,** one that raises a security, privacy, or rights hazard listed in DESIGN.md section 13.6 (workflows, build tools, `index.html`, code that reads outside data; code that reads the location, stores or sends data; a new library, font, icon, image, or map data, or anything copied from elsewhere), starts its review guide and its description with a ⚠️ alert naming each hazard, what raises it, and why, and marks each file's hazard in the guide's change index, so the reviewer is warned before reading any code. It is also reviewed, before the human review, by a separate agent session that did not write it, with the skill [`reviewing-security`](.claude/skills/reviewing-security/SKILL.md): start the agent [`security-reviewer`](.claude/agents/security-reviewer.md), which begins with none of the author's context. A check on GitHub fails a pull request that changes a sensitive path without the alert; the pull request template (`.github/pull_request_template.md`) starts with it.

## How the code is written

The limits the build checks automatically are in "Code style" below; this section says how to write the code.

**Language and build**

- TypeScript in `src/`, the page in `index.html`, and its look in `css/`. No framework such as React: only the browser itself and Leaflet (DESIGN.md section 13.7).
- `npm run build` checks every input first, then type checks the TypeScript with strict settings, packs it with its libraries into JavaScript (esbuild), and puts everything the phone needs into `site/`, the folder GitHub publishes (the stages are in docs/CI.md section 3).
- Never commit `site/`: it is output, rebuilt from the sources on every build, like a compiled program.

**Every file**

- Every file you write starts with the license notice: `SPDX-License-Identifier: MIT`, then `Copyright (c) <year> The Trip Map authors`, in the format's comment (`//`, `#`, `/* */`, `<!-- -->`; in a skill, after its `---` header block). That covers code, `.html`, `.css`, `.yml`, `.svg`, and `.md`; not `AUTHORS`, `CODEOWNERS`, `.gitignore`, JSON, `package-lock.json`, or `LICENSE`. Never add it to outside work: the libraries, the icon set (DESIGN.md section 14.1).
- After the notice, a code file has a short comment saying what it is for.

**Types**

- Types are written in the code (`function f(id: string): HTMLElement`), never in comments.
- No type casts (`value as Type`) and no `any`. `as` that names an import or export (`import * as L from …`, `export type * as Leaflet from …`) is not a cast and is fine. Check in code instead (`instanceof`, `=== null`), so the compiler learns the type from the check. If a cast seems unavoidable, ask the owner first.

**Comments**

- Comments explain why, not only what.
- A function gets a `/** … */` description when it tells the reader something its name and types do not: why it exists, the rule it follows, a side effect, a unit, a special case. Never one that only repeats the name (DESIGN.md section 13.6).
- Where code follows a rule from the design, the comment names the section, for example "DESIGN.md section 5.1".

**Readable code** (DESIGN.md section 13.8)

- Write code that a person, not only a JavaScript expert, follows on the first reading: one step per line, with named values in between and plain names.
- A short, well-known shortcut is fine when it does one thing and reads at a glance (`value ?? ""`, `list.includes(x)`, one `filter` with a simple test); don't pack several of them into one line.
- Regular expressions are the exception: keep them compact, with one comment saying what they find. Splitting one, or adding an example per pattern, does not make it clearer.
- Loops (`for`, `while`) are written plainly: the loop's header only walks the items, and the work is in the body, one step per line. No chain of `filter`, `map`, `flatMap`, or `reduce` with functions inside, in a loop's header or in one long line, when a plain loop does the same. A loop's condition may join a few short, simple tests with `&&` or `||` (`while (i < count && !found)`), as long as none of them is a complex function call.
- A condition with several parts is split when that is easy and clearer: into named values (`const isOtherWebsite = address.startsWith("//")`), or into separate `if`s, each with a short comment.
- **Collect first, then print and decide once.** Gather everything in a loop, then report it in one place and decide in one place; never repeat the same output in several `if / else` branches that differ only in a heading.
- **When matching rules, stop at the first match if that answers the question** (yes or no, or rules that cannot overlap). Collect every match only when a later one adds information the reader needs, such as a second hazard of the same file.
- **Speed and memory come first:** when the plain form would make the code slower or use more memory (an event that runs often, a long list), keep the faster form and add a short comment saying what it does and why it is written that way. Most code runs rarely, so this is the exception.
- An example: `tools/check-references.ts`.

**Structure**

- Choose the form of each new piece of code with these four questions, in order, and say which one applies in the pull request:
    1. A library or the browser requires a class (for example `L.Control.extend`, a Web Component)? → a class.
    2. Data that is saved, loaded, or shared (anything that goes into JSON: a trip, a site, a legend entry)? → a plain object described by a TypeScript `type`, never a class.
    3. A calculation with no memory between calls (opening hours, distance, file checks)? → a plain function.
    4. An entity whose state evolves through its behavior (the location button, the legend panel, navigation)? → a class. Its state is in `private` fields; methods called back by the browser or a library are arrow-function fields (`onTap = (): void => { … }`), so they always keep `this`.

  If another form seems clearer or safer, ask the owner first.
- Short functions with clear names; the exact limits are in "Code style", "Size".
- **Split only when it helps the reader** (DESIGN.md section 13.8). A piece of code becomes its own function only when it is used in more than one place, or when the function it is in would break a limit of "Code style" (50 lines, complexity 10, nesting 4). A step used once stays in its function, with a one-line comment saying what it does. A file is split only when its parts are used by different files, or when it would pass 500 lines. A function that only hands its work to another one is merged into it. The rule applies to new code; existing code is changed to follow it only when the owner asks.
- **Function size is a balance** (judged in review, not by the build). Aim for roughly 20 to 30 lines, depending on the job. Too long: a function that does two clear jobs is split. Too short: a function of only a few lines, used once, stays in its caller, so the reader does not jump to follow one path. The hard limit stays 50 lines.
- **One source of truth.** A value used in more than one place (a version, an error code, a limit, a fixed message, a list of allowed values such as an enum) is defined once, in one file, and every other place imports it. A message that names such a value is built from it (`` `needs format ${FORMAT_VERSION}` ``), never written out again. When the value must also live outside the code (a schema file, a JSON list), the code reads it from there, or a build step reads it and passes it on, as `tools/compile-schema.ts` does. Example: `FORMAT_VERSION` in `src/format/trip.ts` (DESIGN.md section 13.7). A test may write an expected value itself, because checking it is the test's purpose.
- Every element of the page the app needs is found once, at start-up in `src/main.ts`, with `requireElement(id, kind)`. It checks that the element exists and is the right kind (`HTMLButtonElement`, …), so a missing or wrong element stops the start-up with a clear error instead of failing later in use. A group of elements found by class (the tray's views, ‹ buttons, and main buttons) is found with `findAll`, which does not stop the start-up; instead the phone tests open every view and tap every button, so a broken link fails in CI, never on the phone.

**Safety**

- Text from a trip, a user, or any other outside source is shown only as plain text (`textContent`), never as HTML (DESIGN.md section 14.3).
- Use Leaflet only through `src/leaflet.ts` (`import { L, type Leaflet } from "./leaflet.ts"`), never the global `L`; the compiler enforces it (DESIGN.md section 13.7).

**Libraries**

- Libraries come only from their official npm packages, at exact versions written in one place, `package.json`, with their files' checksums in `package-lock.json`. Our code imports them (`import … from "leaflet/…"`), and the build (esbuild) packs them into the app's own file; never load one from another website.
- **Prefer a proven library to new code** (DESIGN.md section 13.7). Before writing code for a well-known job (checking JSON against a schema, reading dates, making QR codes), look for a library that does exactly that job: well known, official (its makers' own npm package), free with a permissive license (MIT, BSD, Apache-2.0, ISC), and widely used and tested. If one exists, offer it to the owner instead of writing the code, with what it does, its size, its license, and what deps.dev shows (skill `adding-libraries`). A library the phone runs adds size and battery use, so weigh it against a few lines of our own; a test or build tool never reaches the phone.
- **A library the phone runs follows the app's limits** (DESIGN.md sections 13.7 and 14.3). It may not reach other websites, download code or data, or send data without the owner's approval: the security policy in `index.html` enforces this, and a new address needs a reviewed change there. It also may not show outside text as HTML, or need code built at run time; a library that builds code at run time is used only in a form compiled by the build, as Ajv's standalone code. Before offering one, search its files for `eval`, `new Function`, `innerHTML`, network calls (`fetch`, `XMLHttpRequest`), and outside addresses, and tell the owner what was found.
- Dependabot proposes updates as pull requests, reviewed like any other: never a major version, and for a library the phone runs (Leaflet) only patches. A newer minor or major version is never taken alone: when it may be worth its API changes (performance, battery, security), the agent offers it to the owner with what it brings and what it breaks, and the owner decides (skill `adding-libraries`; DESIGN.md section 13.7).
- Install with `npm ci`, which installs exactly the files in `package-lock.json`; use `npm install <package>@<version> --save-dev --save-exact` only to add or change a library, and commit `package.json` and `package-lock.json` together. Never run a package's install scripts (`.npmrc`), and never edit `package-lock.json` or an action's commit ID by hand: those change only through Dependabot, or with the `package.json` change that explains them (DESIGN.md section 14.3).
- Every library is listed in [NOTICES.md](NOTICES.md). Load the skill [`adding-libraries`](.claude/skills/adding-libraries/SKILL.md) before adding or updating one.

## Code style (enforced by `npm run build`)

`npm run build` stops on any break below, on a laptop and on every pull request (DESIGN.md section 13.7). Run `npm run format` to lay out the code before committing.

- **Layout:** lines at most 120 characters; Prettier formats the code (`.prettierrc.json`).
- **Brackets in tests** (the owner's rule, following Google's TypeScript style guide, "Grouping parentheses: recommended"): in a test joined by `&&` or `||`, each comparison (`===`, `!==`, `<`, `>`, `<=`, `>=`, and `typeof … ===`) has its own brackets, so the order reads at a glance: `if ((value === null) || Array.isArray(value))`. A single name or a function call needs none (`isGroup`, `Array.isArray(value)`). Never put brackets around the whole expression after `return`, `typeof`, `throw`, or `case` (Google's rule): `return (a < b) || (c === d)`, not `return ((a < b) || (c === d))`. Prettier removes such brackets, so the statement is marked `// prettier-ignore` on the line above. When the test opens a longer block, or is an `else if` (which cannot carry the mark), name the test first and mark that line: `const canOpen = isGroup && (depth < MAX_DEPTH);`, then `if (canOpen)`, so Prettier still lays out the block. Checked in review, not by the build.
- **Size:** split anything longer into well-named helpers. Lines are counted without blank lines and comments.
    - A function: at most 50 lines. In `tests/` this includes each test and each `test.describe` block.
    - A file: at most 500 lines.
    - Parameters: at most 8; with more, pass one object instead.
    - Nesting: blocks (`if`, `for`, `while`, `switch`, `try`) at most 4 deep.
    - Paths through a function (`complexity`): at most 10. Each `if`, loop, `case`, `&&`, `||`, `??`, and `? :` adds one.
- **Names:** `camelCase` for variables and functions, `PascalCase` for types and classes, `UPPER_CASE` for fixed constants; file names lowercase with `-` (checked in review).
- **Types:** every function states its return type; no casts and no `any` (see "Types" above); always `===`; `const` unless the value changes, never `var`; no unused variables or imports (typescript-eslint "recommended").
- **Safety:** never `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `document.write`; never `eval`, `new Function`, or code in strings; throw only `Error` objects; no empty `catch {}` without a comment saying why.
- **Files:** the license notice (see "Every file" above), checked by `tools/check-headers.ts`; no `console.log` in `src/` (errors and warnings are allowed).
- **Breaking a rule** needs the owner's approval, and is marked in the code where it happens: `// eslint-disable-next-line <rule> -- <why>`.

## Performance

The phone's budgets are time (one screen frame, about 16 ms) and battery (DESIGN.md section 13.8).

- **Event handlers are short.** A tap, a GPS position, or a map move must finish in a few milliseconds. Heavy work moves out of the handler, like a Linux bottom half.
- **No repeated work on frequent events.** React to `moveend`, not to every `move`; never to every finger movement. The one exception is the tray's handle, which follows the finger (DESIGN.md section 13.8): there the event only keeps the finger's place, and the sheet moves at most once per screen frame (`requestAnimationFrame`), with `transform` only. A new exception needs the owner's approval and its own line here.
- **Battery:** no polling; GPS only while the user asked for it; stop work while the app is hidden.
- **No heavy logging** in handlers that run often.
- **Any new optimization, or a rule that trades speed for something else, is a design decision:** it is written in DESIGN.md with its reason, and as a rule here, in the same pull request.

## Tests

- Load the skill [`writing-tests`](.claude/skills/writing-tests/SKILL.md) before writing or changing any test.
- Tests never change or harm the app's code or any real data. They use fake data only (DESIGN.md section 13.4).
- **Bad inputs:** every function, class, or object that receives outside data is also tested with wrong, unusual, and forbidden inputs, by calling it directly, or, for a build script that runs as soon as it is loaded, by running it on fake files in a temporary folder; each pull request adds these tests for the code it adds (DESIGN.md section 13.4; the kinds of input are in the skill `writing-tests`).
- Run `npm test` (it builds, then tests) before opening a pull request. The same type check, build, and tests run on GitHub in a simulated Android phone and iPhone.

## Trips

- Before writing or changing a trip for `trip-db`, load the skill [`updating-trips`](.claude/skills/updating-trips/SKILL.md). It is a short set of instructions for adding a trip: how to check the trip's country, city, and time zone, where the trip's file goes, how to find each site's position, and which two checks to run before proposing it. Every position comes from OpenStreetMap, never from memory, with at least 5 decimals (DESIGN.md section 10.1).

## Never

- Never put a password, key, or token in the repository.
- Never write to `trip-db` or any real trip from code or tests.
- Never load code from another website at run time.
- Never change any organization, project, or repository setting: only the project owner can.
- Never give a workflow permission to publish or write, except the `publish` and `release` jobs in `.github/workflows/publish.yml`, which run only after a merge into `main`, and `trip-db`'s publish job, which only puts its trips and the registry it writes on GitHub Pages after a merge into its `main` (DESIGN.md section 12.1).
