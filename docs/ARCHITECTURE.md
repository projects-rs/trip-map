<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Architecture

How the Trip Map app is built, and how its parts work together. What the app does, and why, is in [DESIGN.md](DESIGN.md). This description grows with each build step.

## Principles

- **TypeScript, compiled before publishing** (DESIGN.md section 13.7). The code in `src/` has its types in the code itself, checked by the compiler with strict settings. `npm run build` type checks it, packs it with its libraries into plain JavaScript (esbuild), and assembles `site/`, the exact folder the phone downloads, in the stages of [CI.md](CI.md), section 3: every input is checked first, and the finished site is checked for every file it refers to.
- **Classes for entities with state and behavior; plain objects for data; plain functions for calculations** (AGENTS.md).
- **Libraries come from their official npm packages** at exact versions, locked by `package-lock.json`, and packed by the build (esbuild) into the app's own file; never loaded from another website while the app runs.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The only page. Its browser security policy comes first (DESIGN.md section 14.3); it loads `js/main.css` (Leaflet's styles), `css/app.css`, and `js/main.js` (our code with Leaflet packed in), and links the manifest and the icons |
| `manifest.webmanifest` | Lets the phone install the app: its name, icons, color, and a full-screen view (DESIGN.md section 3.1) |
| `app-icon/` | The app's own icon: `icon.svg`, drawn for Trip Map, and its PNG sizes for Android and the iPhone; `start-screen.svg`, the start screen's globe |
| `css/app.css` | The app's styles |
| `src/main.ts` | The starting point: checks that every element the app needs is on the page (`requireElement`), creates the map, opens the kept trip (`openKept`: shown at once when trusted, otherwise `AddTrip.checkKept`), and connects the buttons |
| `src/tray.ts` | class `Tray`: the frame of every screen (docs/GUI.md, section 2): the button row, grey buttons that say "Coming soon", the views as a stack of steps with ‹ and the phone's Back button, and the handle's three heights, which follows the finger once per frame; `nearestHeight` picks the height where the finger left the handle; a closed tray shows the legend's chips, and pulling it up reopens the last view used |
| `src/trips-view.ts` | class `TripsView`: the trip's title at the top (UI-01, it only shows the name), the Trips view with the trip on the phone, and "+ Add trip" (UI-32) with its choices: "Add local trip", "Paste trip", and "Download a trip" |
| `src/add-trip.ts` | class `AddTrip`: "Add local trip" (the phone's file picker), the checker's report with "Remove the link", "Open anyway", and "Copy for the AI", shown as a step of the tray; `checkText` also takes downloaded trips, and `checkKept` the kept trip at start-up |
| `src/paste-trip.ts` | class `PasteTrip`: "Paste trip", a box where the user pastes a trip's text with the phone's own paste (the app never reads the clipboard itself, DESIGN.md 14.3.1, L5); "Open the trip" keeps the text from the first `{` to the last `}` (`tripTextIn`), so the words an AI chat adds around a trip are left out, and hands it to `AddTrip.checkText` |
| `src/download-trip.ts` | class `DownloadTrip`: "Download a trip" from `trip-db`'s `registry.json`, with each trip's region and country; keeps only entries whose file is in `trip-db`'s `trips/`; closes the list's steps before a trip is downloaded |
| `src/trip-list.ts` | class `TripList`: the trip list's three views, "By place" (regions, countries, trips, each a step of the tray) and "All trips" (UI-65) |
| `src/trip-places.ts` | functions `groupTrips`, `groupLabel`, `tripLabel`: groups the list's trips by region or country, with their counts, the test trips last |
| `src/check-in-background.ts` | `checkInBackground(text, context)`: runs the checker in a Web Worker, stopped after `CHECK_TIME_LIMIT_MS` (10 s, DESIGN.md 10.2) |
| `src/check-worker.ts` | The worker itself, packed as `js/check-worker.js`: checks one text and sends the result back |
| `src/pins.ts` | The pins on the map (class `TripPins`):<br>1. **Opening a trip:** `show` moves the map to the trip's area.<br>2. **Drawing the pins:** `draw` puts one pin on each site the active legend shows: the site's icon in white, on the colors of its groups. A site whose groups are all hidden gets no pin.<br>3. **Opening hours:** a red mark shows a closed site, a yellow mark a site that closes within 30 minutes. One timer redraws the pins when the next site opens or closes. No timer runs while the app is hidden; the pins are redrawn when it comes back.<br>4. **A tap on a pin** opens the site's card and makes that pin the chosen one; the CSS draws it as a drop while the card is open. |
| `src/site-card.ts` | The site card (class `SiteCard`, UI-05 → screen 8):<br>1. **Showing a site:** `show` fills the card with the tapped pin's site and opens it at half height.<br>2. **Plain text only:** every text comes from the trip, so it is shown as plain text, never as HTML.<br>3. **Buttons:** Navigate and Copy always come first; Navigate is grey and says "Coming soon" until release B. Website, Call, WhatsApp, and E-mail show only when the site has them, and the phone and WhatsApp numbers are shown as text above them. Their links are built from checked values: a website only with `https://`, a phone number only with digits and "+", a WhatsApp chat only with the number's digits and only for a number of the schema's shape, an e-mail only as a plain address.<br>4. **Copy:** puts the name, address, website, and phone on the clipboard, one per line (`copyText`), and says "Copied"; when the browser refuses, it says how to copy by hand.<br>5. **Legend labels:** a tap on a label (UI-26) shows only that entry's sites on the map (`LegendFilter.showEntry`). |
| `src/opening-hours.ts` | Plain functions for opening hours, at the trip's place, whatever the phone's time zone:<br>1. **`hoursStatus`:** whether a site is open, closing soon (within 30 minutes), or closed now, in the card's words ("Open now, closes 18:00"), and the minutes until that changes.<br>2. **`weeklyHours`:** the week's hours for the full card, Monday first.<br>3. **`msUntilChange`:** turns those minutes into the wait for the pins' one timer. |
| `src/legend.ts` | class `LegendFilter`: the active legend and its hidden groups, shown as the chips in the closed tray (UI-03, UI-04) and the Legend view (UI-02, UI-18, UI-13), with "Other" for sites in no group; keeps the choice on the phone and tells `TripPins.draw` after every change |
| `src/legend-choice.ts` | `saveLegendChoice`, `loadLegendChoice`: the open trip's active legend and hidden groups, kept on the phone; what is read back is checked field by field |
| `src/pin-slices.ts` | Plain functions: each site's shown group colors in a legend, a pin's slices (at most three, then "+N", grey for no group), whether a site shows at all when groups are hidden (`sitePin`), and the CSS that draws them; a color the format does not allow becomes grey (`entryColor`) |
| `src/trip-store.ts` | Keeps the open trip's text on the phone, with the app's version that accepted it (`saveTripText`); at start-up gives it back ready to show when this version accepted it, or as text for the full check (`loadKeptTrip`); one trip for now |
| `src/about.ts` | `connectAbout`: More → Settings and About → Privacy or Notices (docs/GUI.md, screen 13), each opened as the tray's next step; writes the version from `APP_VERSION`. The privacy notice and the notices list are fixed text in `index.html`; a phone test checks that the notice names every server the security policy allows, and that Notices links every license in `site/licenses/` |
| `src/app-version.ts` | `APP_VERSION`: the app's own version, taken by the build from `package.json` (only that field) |
| `src/leaflet.ts` | The one gateway to Leaflet: imports it from its npm package (the minified `dist/leaflet.js`) with its styles, and exports `L` and its types. No other file imports Leaflet, and a global `L` is a compile error |
| `src/leaflet-module.d.ts` | Types only: tells the compiler that `leaflet/dist/leaflet.js` is the Leaflet `@types/leaflet` describes, and that `leaflet/dist/leaflet.css` is a file esbuild packs |
| `package-lock.json` | Every package npm installs, with its exact version and SHA-512 checksum; installed with `npm ci`, changed only with `package.json` (DESIGN.md section 14.3) |
| `.npmrc` | npm settings: `ignore-scripts=true`, so no package runs code while it is installed |
| `tools/check-lockfile.ts` | Build stage 3: every package in `package-lock.json` comes from npm's registry, over https, with a checksum (`npm ci` then installs exactly those) |
| `src/map.ts` | `createMap()`: the full-screen map with OpenStreetMap's street map |
| `src/location.ts` | class `MyLocation`: the "My location" button and the blue dot (UI-08); `position`, `turnOn` (Navigate turns location on), and `whenPosition` (a call back at the next position) for the navigation panel |
| `src/route.ts` | Walking routes from the FOSSGIS routing server (plan PR 22): `walkOf` checks the server's answer field by field, `walkText` writes "450 m · 6 min walk", and class `WalkAsker` asks at most once a second, drops a waiting request for a newer one, and keeps recent answers |
| `src/navigation.ts` | class `Navigation`: the navigation panel (screen 10), the route's line on the map, and the strip with End (plan PR 22) |
| `src/format/trip.ts` | The trip file's types, format 3.2 (DESIGN.md 10):<br>1. **The types:** `Trip`, `Place`, `Site`, `Legend`, `Entry`, `Hours`.<br>2. **The fields:** the same as the schema's; format 3.1 adds a site's `note`, and 3.2 its `whatsapp`. |
| `schema/trip-3.0.json`, `schema/trip-3.1.json`, `schema/trip-3.2.json` | The trip formats as JSON Schemas (DESIGN.md 10):<br>1. **What they hold:** the required fields, patterns, ranges, and limits.<br>2. **Kept forever:** each version stays beside the later ones (DESIGN.md 11.1).<br>3. **The one the build uses:** the version `FORMAT_VERSION` names, now 3.2. |
| `src/format/check-trip.ts` | The trip checker (DESIGN.md 10.2), called as `checkTrip(text, context)`:<br>• **In:** a trip file's text, and what the trip is for: `"own"`, `"group"`, or `"public"`<br>• **Out:** the trip, or none when a problem is an Error; and the list of problems, each with its rule, level, place in the file, and a plain message<br>• **Runs** on the phone and in Node: plain TypeScript, with no page, storage, or network<br>• **Rules checked here:** I1, I2, I6, I7, and I9 to I12; first, the limits of rule I5, nesting (12 levels) and list length (500, read from the schema), so a crafted file cannot freeze the phone; and, in their own section, link rules R2 to R6 (DESIGN.md 14.3.2, the one place for link rules), links that hide where they go or look like another site, and rules S1 and S2 (10.2), markup and hidden characters in every text of the file. The other rules are in the files below |
| `src/format/shape-messages.ts` | Turns the compiled schema's findings (rules I3, I4, I5, I8, and link rule R1) into plain words that name the site or entry |
| `src/format/known-fields.ts` | Rule I12's notes on fields the format does not know; the known fields come with the compiled schema (`tools/compile-schema.ts`) |
| `tools/compile-schema.ts` | Part of build stage 5: Ajv compiles the schema of `FORMAT_VERSION` into plain JavaScript, `src/format/trip-shape.cjs` (build output, never committed), with the fields the format knows and the longest list it allows, so the phone never needs Ajv's compiler and the trip's version is written only in `src/format/trip.ts` |
| `src/format/trip-shape.d.cts` | Types only: what the compiled schema checker returns; a true tells the compiler the data is a `Trip` |
| `tests/trip-list.spec.ts` | The trip list on the phone: regions, countries, trips, ‹ between them, "All trips", and a tapped trip opening |
| `tests/trip-places.node.spec.ts` | The grouping by place: the order of the groups, their counts, and unusual names |
| `tests/check-trip.node.spec.ts` | Each rule of the checker with a trip that breaks it, ordinary text in many languages, and harmful and unusual inputs |
| `src/install.ts` | class `InstallHelp`: the install card on Android, its button (Chrome's install offer, or the menu's item), "Open in Chrome" in an app's own browser, and when the card was closed (hidden for 7 days); asks Chrome whether the app is installed, and checks again on coming back to the tab |
| `tsconfig.json` | The compiler's settings: strict, every warning an error; it only checks (`noEmit`), and esbuild writes the JavaScript |
| `tools/clean-site.ts` | Build stage 1 ([CI.md](CI.md), section 3.1): deletes `site/`, so every build starts from nothing |
| `tools/assemble-site.ts` | Build stage 6: a plain copy of `index.html`, `css/app.css`, the manifest, and the five app icon files, each named one by one, into `site/`; the trip icons of `icons/icons.json` into `site/icons/` without their dark circle, each marked as changed, after checking each id's form; each library's license and the icons' (the Pictogrammers note and the full Apache-2.0 text) into `site/licenses/`; and `site/version.json` |
| `tests/security-policy.node.spec.ts` | Holds `index.html`'s security policy to the table in DESIGN.md 14.3, rule for rule, and refuses inline code, `eval`, and `*` |
| `tools/check-references.ts` | Build stage 7: from `index.html`, follows every file the site's files refer to (HTML, JavaScript, CSS, and the manifest's icons, read as JSON) and checks each is in `site/`; refuses an SVG that could run code. Tested by running it on small fake sites in a temporary folder (`tests/check-references.node.spec.ts`) |
| `tools/serve-site.ts` | Serves `site/` on this computer (`npm run serve`, and for the tests), with Node's own modules only, so it works on Windows, Mac and Linux; sends nothing outside `site/` |
| `docs/reviews/` | How pull requests are reviewed (`README.md`), and background for reviewers (`background.md`) |
| `docs/manual-checks.md` | The security and privacy checks done by hand: before each release, when the policy changes, and every few months |
| `CONTRIBUTING.md` | Setting up a computer to work on the project, and the path of a change from branch to merge; kept in sync with the build and the rules |
| `.github/dependabot.yml` | Once a week, GitHub's Dependabot proposes newer stable versions of the packages and actions as pull requests (never betas, never versions younger than 14 days, never a major version; for Leaflet, patches only) |
| `icons/` | The icon set (DESIGN.md section 5.4) |
| `tests/` | Phone tests, and bad-input tests that call the code directly (DESIGN.md section 13.4), with `playwright.config.ts` |
| `tools/check-tests.ts` | Checks the tests themselves: description blocks and no real addresses |
| `.github/workflows/tests.yml` | On every pull request: GitHub's dependency review (no version listed as vulnerable or harmful); `npm ci`, the registry's signatures, the test check, the version check, the type check and build, and the phone tests, inside Playwright's official image with the browsers already installed. Read-only. A pull request can merge only if it passes |
| `.github/workflows/pr-description.yml` | On every pull request, and when its description is edited: a sensitive path changed needs the ⚠️ alert at the top of the description (`main`'s copy of `tools/check-sensitive.ts`, which the pull request cannot change). Read-only, no packages installed |
| `.github/pull_request_template.md` | The description every pull request starts with: the sections AGENTS.md asks for, and the alert hidden until the author writes it |
| `.claude/agents/security-reviewer.md` | The agent that runs the skill `reviewing-security` in a fresh context, for a sensitive pull request |
| `tools/check-sensitive.ts` | The sensitive-files check: DESIGN.md 13.6's path rows as code; tested by running it with fake changed files and descriptions (`tests/check-sensitive.node.spec.ts`) |
| `.github/workflows/publish.yml` | After each merge into main: build and test that exact build in the same image, publish it to GitHub Pages, and mark a new version as a release (a tag `v<version>` and a GitHub Release with the built site attached as a zip, packed by the `release` job) |
| `eslint.config.js` | ESLint's settings: the code style rules of AGENTS.md (size, names, types, safety); run by `npm run build` |
| `.prettierrc.json` | Prettier's settings: lines at most 120 characters (`npm run format` lays out the code) |
| `tools/check-headers.ts` | Part of `npm run build`: every file we write (code, pages, styles, settings, drawings, documents) starts with the license notice (license line, then copyright line) |
| `tools/check-version.ts` | Build stage 4: `version` in `package.json` is a valid number. On every pull request, also: a change to the app (its files, or a line of `package.json` that shapes the phone's files) raises it by exactly one step from `main` |
| `tools/review-marks.ts` | Review marks in Markdown documents: highlights new and changed lines, puts removed lines back struck through, and removes it all again, giving the text back exactly; tested in `tests/review-marks.node.spec.ts` |
| `tools/mark-review.ts` | Makes the marked copies: `mark origin/main <PR number>` writes a marked copy of every `.md` file the pull request changes into `review-guides/`, from git's diff; `unmark <file>` removes the marks from a copy. Run by the author, never by the build; the real documents are never marked |
| `tests/document-links.node.spec.ts` | Every link and image in the committed `.md` files points to an existing file, and a link to a heading to an existing heading |
| `tests/review-marks.node.spec.ts` | No committed document holds a review mark; marking then unmarking gives a document back exactly |
| `tools/package-fields.ts` | Reads single fields of a `package.json` text for `check-version.ts`, refusing text that is not a JSON object; a module of its own so its bad-input tests can call it |
| `tools/countries.ts` | Every country in the UN's list of world regions (M49), with its code, English name, and region. `trip-db`'s folders and trip list take their names from it; `folderName` turns a name into a folder name (DESIGN.md 12.1) |
| `tools/trip-db-tools.ts` | `trip-db`'s two jobs, run by its workflows from a fixed version of `trip-map` (DESIGN.md 12.1). `check`, on a pull request: judges only the trips it adds or changes (the checker's public rules, the folder, the file name); checks that each has a `uid`, that no other trip uses it, and that a changed trip keeps its own, comparing with the trip list on `trip-db`'s website, which the workflow downloads; shows the checker's notes apart, never failing; prints the trip list as it will be. `write`, when `trip-db` is published: takes the trip list on the website, adds or replaces the lines of the trips the workflow names (those changed since the last publish that worked), and removes a trip whose file is gone; with `-` it builds the list from all the trips. It reads each trip as it is, without checking it again |
| `tools/check-coordinates.ts` | Looks up each site of a trip in OpenStreetMap (Nominatim, one request a second, answers kept in `.cache/`): by name, then by address when the name is not found (an exact building only). Lists the sites more than 50 m off, not found, or with fewer than 5 decimals (DESIGN.md 10.1) |
| `tests/trip-db-tools.node.spec.ts`, `tests/check-coordinates.node.spec.ts` | The two tools on fake trip-db folders, and with a fake search service on this computer; with wrong and harmful inputs |
| `tests/trip-format.node.spec.ts` | The example trip of DESIGN.md 10 follows the schema, and broken trips are caught; the checking is done by Ajv, the standard JSON Schema checker (which the build also uses, `tools/compile-schema.ts`) |
| `tests/install-help.spec.ts` | Phone tests of the install card: shown on Android's first open, closed for good, the button with and without Chrome's offer, an offer sent before the card shows, in an app's own browser, in the installed app, with storage refused, and not yet on iPhone |
| `tests/install-and-security.spec.ts` | Phone tests of the manifest, the icons, and the security policy, which must block a planted script and never block the app itself; and that nothing leaves the phone except to our site and the map server |
| `tests/pin-slices.node.spec.ts` | A pin's slices: legend order, at most three and "+N", grey for no group, the pins hidden groups leave out, and colors a trip should not hold never reaching the style |
| `tests/site-card.spec.ts` | Phone tests of the site card:<br>1. **Everything shown:** a pin's tap opens its card with every value the site has, its phone and WhatsApp numbers included.<br>2. **Missing values:** a site without a value has no line and no button for it.<br>3. **Grey buttons and labels:** Navigate says "Coming soon"; a label shows only its entry's sites.<br>4. **Copy:** the site's details on a fake clipboard, and the message when the browser refuses.<br>5. **The chosen pin:** the tapped pin is a drop while its card is open, and only one pin at a time.<br>6. **The pins' marks:** the closed and closing-soon marks change as time passes. |
| `tests/site-card-links.node.spec.ts` | The card's Website, Call, WhatsApp, and E-mail links, and Copy's text, tested directly:<br>1. **Good values** give their links; a missing value gives none.<br>2. **Harmful values never become links:** no script or `http:` link, only digits and "+" for the dialer, no WhatsApp link for a value with anything after the number, nothing extra in a mail link.<br>3. **Copy's text:** one line per detail, nothing the site lacks, no website that is not https. |
| `tests/opening-hours.node.spec.ts` | Opening hours, tested directly:<br>1. **The status:** open, closing soon, and closed, in the card's words.<br>2. **Unusual hours:** two periods in a day, past midnight, and closed dates.<br>3. **The time zone:** open or closed at the trip's place, not the phone's.<br>4. **The rest:** always open, unknown hours, and the weekly lines.<br>5. **Bad input:** bad hours and time zones give a safe answer.<br>6. **The timer:** the wait until the next change. |
| `tests/legend.spec.ts` | Phone tests of the legend: a tap and a long press on a chip, "Other", the Legend view's legends, switches, Show all and Hide all, names from the trip shown as plain text, and the choice kept after the app opens again |
| `tests/legend-choice.node.spec.ts` | The kept legend choice: saved and read back, no storage or a blocked one, and planted, broken, or too long values refused or cleaned |
| `tests/*.node.spec.ts` | Tests of the build tools, with no page: bad inputs called directly, or a tool run on fake files in a temporary folder; Playwright's "Node" project runs them once, not once per phone |
| `.claude/skills/reviewing-security/` | The independent review of a sensitive pull request, for security, privacy, and rights, by a session that did not write it (DESIGN.md section 13.6) |
| `.claude/skills/updating-trips/` | How a maintainer's agent adds or changes a public trip in `trip-db`: the trip's country, city, and time zone checked, the file placed in its folder, positions from OpenStreetMap, and the two tools before the pull request |
| `.claude/skills/raising-version/` | The rules for choosing and raising the version (`npm run version:patch` or `version:minor`) |

## From source to phone

```mermaid
flowchart LR
  PR["Pull request"] --> T["tests.yml: dependency review, test check,<br/>version check, type check and build, phone tests"]
  PR --> R["Review: a CODEOWNERS approval"]
  T --> M{"Merge allowed only if<br/>both pass"}
  R --> M
  M --> B["publish.yml, build: type check src/, pack it with Leaflet<br/>(esbuild) into site/js/, copy index.html, css/,<br/>run the phone tests on this build"]
  B --> P["publish: deploy site/ to GitHub Pages"]
  P --> L["release: tag v&lt;version&gt;,<br/>GitHub Release with the built site"]
  P --> F["From plan PR 4: phones with 'Try new versions first'<br/>get it; everyone else when the owner<br/>marks it ready (DESIGN.md 13.2). Until then, everyone"]
```

## How the parts connect

```text
index.html
  ├─ js/main.css   Leaflet's styles, packed by esbuild (images in js/images/)
  ├─ js/check-worker.js  the checker's background thread, packed from src/check-worker.ts
  └─ js/main.js    one file, packed by esbuild from src/main.ts and what it imports:
       ├─ map.ts        createMap("map")  → the Leaflet map
       ├─ location.ts   new MyLocation(map, button, showMessage)
       │                  → navigator.geolocation (the phone's location)
       ├─ route.ts      new WalkAsker()     → fetch the FOSSGIS routing server, once a second at most
       ├─ navigation.ts new Navigation(…)   → the panel, the route's line, the strip; MyLocation, WalkAsker
       ├─ tray.ts       new Tray(…)         → the button row, the views, the heights, Back
       ├─ trips-view.ts new TripsView(…)    → the title, Trips, "Add trip"
       ├─ add-trip.ts   new AddTrip(…)      → the file picker; the report
       ├─ paste-trip.ts new PasteTrip(…)    → the paste box → AddTrip.checkText
       ├─ download-trip.ts new DownloadTrip(…) → fetch /trip-db/registry.json and a trip
       ├─ trip-list.ts  new TripList(…)     → By place / All trips → DownloadTrip.download
       ├─ check-in-background.ts → js/check-worker.js (format/check-trip.ts), 10 s limit
       ├─ pins.ts       new TripPins(map, card.show) → one pin per shown site, colored by pin-slices.ts,
       │                  marked by opening-hours.ts; a tap → site-card.ts new SiteCard(…)
       ├─ legend.ts     new LegendFilter(…) → the chips, the Legend view → TripPins.draw
       │                  → legend-choice.ts (the choice kept in localStorage)
       ├─ trip-store.ts the kept trip's text and its accepted version (localStorage) → app-version.ts
       └─ (both import) leaflet.ts   Leaflet itself, from its npm package
```

## Data kept on the phone

The browser gives every website a small store on the phone that survives closing the app. Trip Map keeps four things there. Each one is saved under a fixed name, written once in the code. How that storage works is in `docs/reviews/background.md`, section 2; what may be kept is in DESIGN.md section 14.2.

| Name | What it remembers | Saved when | Used when |
| --- | --- | --- | --- |
| `trip-map.trip` | The trip on the map, as the exact text of its file. Only one: a new trip replaces it | The user accepts a trip: it opens at once, or through "Open anyway" or "Remove the link" (`saveTripText`) | The app starts: with the same version, decoded and shown, with no check; after an update, with no version, or when not JSON, the full check and its report (`loadKeptTrip`, then `AddTrip.checkKept`) |
| `trip-map.accepted-version` | Which version of the app the user accepted that trip with, such as `0.6.0` | Together with the trip | The app starts: the same version means the trip passed this version's check, so it is trusted; another version means an update, so it is checked again (`loadKeptTrip`) |
| `trip-map.legend-choice` | For the open trip: its id, the active legend's id, and the hidden groups' ids, as JSON | After every change of the legend (`saveLegendChoice`) | A trip opens: for the same trip id, its legend and hidden groups come back; the value is checked field by field, and a list of more than 1000 hidden ids is refused, since other sites can write here (`loadLegendChoice`) |
| `trip-map.install-help-closed` | When the user closed the install card | The user closes the card | The card stays hidden for 7 days |

The names are defined in `src/trip-store.ts` (`TRIP_KEY`, `ACCEPTED_KEY`), `src/legend-choice.ts` (`LEGEND_KEY`), and `src/install.ts` (`CLOSED_KEY`).

**Later, several trips:** one name can hold only one trip. With "My trips" (plan PR 17), trips move to the browser's database (IndexedDB), each under its own `uid` (section 10), and the app remembers the trip used last, so it opens with that one.

## Leaflet API

The app uses Leaflet at the version in `package.json`, only through `src/leaflet.ts`. Its API is documented in the [Leaflet 1.9.4 API reference](https://leafletjs.com/reference.html) (check that the page says 1.9.4, not 2.0). Each object there has the same four parts: Creation, Options, Events, and Methods. Other help: the [Leaflet tutorials](https://leafletjs.com/examples.html) and the [Leaflet 1.9.4 source code](https://github.com/Leaflet/Leaflet/tree/v1.9.4/src).

Every Leaflet call the app makes, with its place in the reference (update this table when a PR adds one):

| In the code | File | Reference |
| --- | --- | --- |
| `L.map(id, options)`, option `zoomControl` | `map.ts` | [Map: Creation](https://leafletjs.com/reference.html#map-factory), [zoomControl](https://leafletjs.com/reference.html#map-zoomcontrol) |
| `.setView(center, zoom)` | `map.ts`, `location.ts` | [Map: setView](https://leafletjs.com/reference.html#map-setview) |
| `.getZoom()`, `.panTo(latLng)` | `location.ts` | [getZoom](https://leafletjs.com/reference.html#map-getzoom), [panTo](https://leafletjs.com/reference.html#map-panto) |
| `map.on("click", …)` | `main.ts` | [Map: click](https://leafletjs.com/reference.html#map-click): a tap on the map closes the tray |
| `map.on("dragstart", …)` | `location.ts` | [Map: on](https://leafletjs.com/reference.html#map-on). The map's `dragstart` event is fired by Leaflet 1.9.4 ([Map.Drag.js](https://github.com/Leaflet/Leaflet/blob/v1.9.4/src/map/handler/Map.Drag.js), line 115) but not listed in the reference; the test "dragging stops it" guards it |
| `map.attributionControl.setPrefix(…)` | `map.ts` | [Control.Attribution: setPrefix](https://leafletjs.com/reference.html#control-attribution-setprefix) |
| `L.tileLayer(url, options)`, options `maxZoom`, `attribution` | `map.ts` | [TileLayer: Creation](https://leafletjs.com/reference.html#tilelayer-l-tilelayer), [maxZoom](https://leafletjs.com/reference.html#tilelayer-maxzoom), [attribution](https://leafletjs.com/reference.html#layer-attribution) |
| `.addTo(map)`, `.remove()` | `map.ts`, `location.ts`, `navigation.ts` | [Layer: addTo](https://leafletjs.com/reference.html#layer-addto), [remove](https://leafletjs.com/reference.html#layer-remove) |
| `L.latLng(lat, lng)` | `location.ts` | [LatLng: Creation](https://leafletjs.com/reference.html#latlng-l-latlng) |
| `L.circleMarker(latLng, options)`, `.setLatLng`, `.getLatLng` | `location.ts` | [CircleMarker: Creation](https://leafletjs.com/reference.html#circlemarker-l-circlemarker), [setLatLng](https://leafletjs.com/reference.html#circlemarker-setlatlng) |
| `L.circle(latLng, options)`, `.setRadius(r)` | `location.ts` | [Circle: Creation](https://leafletjs.com/reference.html#circle-l-circle), [setRadius](https://leafletjs.com/reference.html#circle-setradius) |
| `L.polyline(points, options)`, `.getBounds()` | `navigation.ts` | [Polyline: Creation](https://leafletjs.com/reference.html#polyline-l-polyline), [getBounds](https://leafletjs.com/reference.html#polyline-getbounds) |
| `.fitBounds(bounds, options)`, option `padding` | `navigation.ts` | [Map: fitBounds](https://leafletjs.com/reference.html#map-fitbounds), [padding](https://leafletjs.com/reference.html#fitbounds-options-padding) |
| Options `color`, `weight`, `opacity`, `fillColor`, `fillOpacity`, `stroke`, `className`, `interactive` | `location.ts`, `navigation.ts` | Inherited from [Path](https://leafletjs.com/reference.html#path-color) |
| `L.version` | `leaflet.ts` | [version](https://leafletjs.com/reference.html#version) |

## How the app runs

The app's code never runs on its own: the browser runs it in steps, at start-up and then once per event, and each step returns to the browser's loop (the loop itself is explained in `docs/reviews/background.md`, section 4). The drawings below show the current flows, one per start-up and per interaction. **A pull request that adds a start-up step or an interaction updates them** (AGENTS.md, "Pull requests and commits").

### Start-up: runs once, when the app opens

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant A as Our code
  participant LF as Leaflet

  U->>B: opens the app
  B->>B: loads index.html, then the styles
  B->>A: runs js/main.js (our code and Leaflet, packed together)
  A->>A: main.ts checks the page (requireElement), or stops with an error
  B->>A: "load": the styles are applied (Safari may run the script earlier)
  A->>LF: createMap: the map, OpenStreetMap's tiles, the credit
  A->>B: new MyLocation registers onTap for the button's "click"
  A->>LF: and onDragStart for the map's "dragstart"
  A-->>B: main.js ends: back to the loop, nothing runs until an event
```

### My location (UI-08)

The button is a state machine, the class `MyLocation` in `src/location.ts`. Its mode is kept in the field `mode` and copied to the button's `data-mode` attribute, which the CSS and the tests read.

```mermaid
stateDiagram-v2
  [*] --> off
  off --> waiting: tap (start the GPS)
  waiting --> shown: first position (center, zoom 16)
  shown --> follow: tap (center)
  follow --> follow: tap (center again)
  follow --> shown: finger drag
  waiting --> off: location refused
  shown --> off: location refused (dot removed)
  follow --> off: location refused (dot removed)
```

| Mode | Meaning | The button | A tap |
| --- | --- | --- | --- |
| `off` | Location not used | White | Starts the GPS (the first time, the phone asks the user) → `waiting` |
| `waiting` | GPS started, no position yet | Faded | Nothing |
| `shown` | The blue dot is on the map; the map stays where it is | Blue symbol | Centers on the dot → `follow` |
| `follow` | The map keeps the dot in its center | Solid blue | Centers again |

**First tap, and the first position** (`off` → `waiting` → `shown`):

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant A as MyLocation
  participant LF as Leaflet
  participant G as Phone GPS

  U->>B: taps My location
  B->>A: "click": onTap()
  A->>A: setMode("waiting"), the button fades
  A->>B: watchPosition(onPosition, onError)
  B->>U: first time only: allow location?
  U->>B: Allow
  B->>G: start the GPS
  G->>B: a position
  B->>A: onPosition(position)
  A->>LF: create the dot and the accuracy circle
  A->>LF: setView: center on the user, zoom at least 16
  A->>A: setMode("shown"), the button turns blue
```

**Following, and walking** (`shown` → `follow`; then about once a second):

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant A as MyLocation
  participant LF as Leaflet
  participant G as Phone GPS

  U->>B: taps My location again
  B->>A: "click": onTap()
  A->>LF: setView: center on the dot
  A->>A: setMode("follow")
  loop each new position
    G->>B: a position
    B->>A: onPosition(position)
    A->>LF: move the dot and the circle, then panTo: keep the user centered
  end
```

**A finger drag** (`follow` → `shown`):

```mermaid
sequenceDiagram
  actor U as User
  participant LF as Leaflet
  participant A as MyLocation

  U->>LF: drags the map
  LF->>A: "dragstart": onDragStart()
  A->>A: setMode("shown"), the map stops following
  Note over A: later positions move only the dot
```

**When the GPS fails** (`onError`):

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as MyLocation
  participant LF as Leaflet

  alt location refused (at the prompt, or later in the phone's settings)
    B->>A: onError(PERMISSION_DENIED)
    A->>B: clearWatch: stop the GPS
    A->>LF: remove the dot and the circle
    A->>A: setMode("off"), message "Location is off for ZiziTripo..."
  else no signal, while waiting for the first position
    B->>A: onError(POSITION_UNAVAILABLE)
    A->>A: message "Can't find your location yet...", the GPS keeps trying
  else no signal, once the dot is shown
    B->>A: onError(POSITION_UNAVAILABLE)
    Note over A: nothing: the dot stays at its last position
  end
```

### The tray (UI-12, UI-14, UI-17, UI-11)

The class `Tray` in `src/tray.ts` keeps three things: `steps`, the open views from first to last (the last one is shown); `lastView`, the first view of the last opened steps, which the handle reopens; and `height`, copied to the sheet's `data-height` and the page's `data-tray`, which the CSS reads. Each view's own code asks it to open the next step (`show`) or go one back (`back`); it never shows or hides a view itself.

```mermaid
stateDiagram-v2
  [*] --> closed
  closed --> open: a built button, or the handle up (opens the last view used, or Trips), or show(view)
  open --> open: show(view): one more step / back with steps left / another button / the handle (half or full)
  open --> closed: back from the first step / the same button again / a tap on the map / the handle down / an accepted trip
  closed --> closed: a grey button ("Coming soon") / the title / the phone's Back with nothing open
```

- **closed:** no step, height small; only the handle, and the legend's chips once a trip is open, show above the button row.
- **open:** one step or more, height half or full; the first step's button is pressed (`aria-pressed`).
- **The phone's Back button** (UI-11): the tray pushes one history entry when it opens; Back pops it, and the tray goes one step back, pushing a new entry while steps remain (`docs/reviews/background.md`, section 4). Closing the tray by a tap leaves the entry, so the next Back does nothing visible.
