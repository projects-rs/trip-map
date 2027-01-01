<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# ZiziTripo: app design

ZiziTripo is a web app for phones. It shows a trip's sites on a real street map, with custom pins, several legends, site cards, and walking navigation. The app holds no trips of its own: each trip is a separate JSON file, shared on its own.

"ZiziTripo" is the name the phone shows (section 15, question 1). The project, the repository, and the app's address keep the name "Trip Map".

**How to read this document.** Chapters 1 to 8 describe the app as the user sees it. Chapters 9 to 11 cover group trips, the trip file, and versions. Chapters 12 to 14 cover how the project works: repositories and roles, the build plan and its rules, and rights, privacy, and security. Chapter 15 lists the open questions. Other documents:

| Document | What it holds |
| --- | --- |
| [GUI.md](GUI.md) | Every screen, one by one |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the code is organized |
| [CI.md](CI.md) | The workflows, the build, the tests, and publishing: how to run and debug them |
| [design-history.md](design-history.md) | When each design decision was made or changed |

What is built so far, and in what order the rest comes, is in the plan (section 13.3). Phones come first: group trips come in release C, the AI toolkit in release E, and the big-screen layout last, in release F.

---

## 1. Goals

**The trip model.** What people share is a **trip**: its sites, legends, and groups, shown on a map. All public trips are kept in one Trips repository, and anyone can download any of them. A user changes a trip only on their own phone. Only maintainers add or change public trips, and the app owner approves every change.

**Trips on the map**

1. Show a trip's sites on a real map where every street is named.
2. Let a trip group its sites by more than one legend (for example by Category and by Day), and let the user filter the map by any of them.
3. Tap a site to see its details and navigate to it, inside the app where possible. Other navigation apps are a choice, not the default.
4. Keep the app independent of any trip. Every trip is a JSON file; the app predefines no sites, legends, groups, or colors.
5. Hold several trips on one phone and switch between them, each with its own local changes. Allow comfortable planning on a laptop (section 4.3), but the phone always comes first.

**Getting and changing trips**

6. Let anyone find and download any public trip from a list, by country and city, with nothing but the phone's browser. Advanced users can also take trips directly from GitHub.
7. Let a user change a trip on their phone only: add or remove sites and legend entries.
8. Keep public trips simple. A public trip is a starting point the user makes their own, not a map kept up to date. Once downloaded, it changes only on the user's phone; for a newer version, the user downloads it again.
9. Only maintainers, invited by the app owner, add or change public trips, by pull request to the Trips repository (section 8.5). Users send nothing from the app. Every public trip is checked on GitHub (for personal data too, once that check is built; section 10.2), and the app owner approves it before it appears in the trip list.
10. Let an AI agent create or update a trip as a JSON file in the exact format the app accepts (section 8.6). One checker verifies every trip: in the app, on GitHub for anyone, and on every pull request, where a failing trip cannot be merged (section 10.2).
11. Let a user edit a trip outside the app, with tools such as an AI agent or a JSON editor: "Save trip to phone" writes the trip as a JSON file to the phone's files or the user's cloud drive; the edited trip comes back through "Add local trip", by picking the file, or "Paste trip", by pasting its JSON text, for example from an AI chat (section 3.4).

**Sharing**

12. Let a small group (for example the people on one trip) share a trip in the app. Every site and change reaches all members by itself, and members can share their location safely (section 9). What a group shares stays inside the group and never reaches the public trip.

**Platform and cost**

13. Install the app once, with no trips inside, using only the phone's browser: no account, no app store, no technical steps (section 3.1). Every trip is then downloaded from inside the app.
14. Update the app with no installation steps, and only after the user accepts (section 3.2).
15. Cost nothing to users, and as little as possible to the app owner: no servers of our own and no paid services, only the GitHub plan. Group trips use one hosted service, Firebase, on its free plan (section 9.5).
16. Keep private information out of public trips, and let users send feedback and problem reports without exposing it (sections 13.5 and 14.2).

## 2. Main concepts

| Concept | Meaning |
| --- | --- |
| App | The program. One public address, the same for everyone, installed with no trips inside. |
| App owner | The one person who owns the app and its repositories, approves every change to the app and to every public trip, and publishes new versions (section 12). |
| Trip | A JSON file with a trip's sites, legends, and legend entries. Each trip has a permanent identity, its `uid` (section 10). |
| Trips repository | `trip-db` on GitHub: a private repository whose trips are published for everyone (section 12.1). |
| Trip list | The list of public trips inside the app, by country and city. It is built from the Trips repository; the user never sees GitHub. |
| My trips | The trips on one phone, wherever they came from (section 3.4). |
| Local trip | A trip that exists only on one phone: opened from a file, pasted, or started on the phone, and not in the Trips repository. |
| Legend | One way of grouping a trip's sites, for example Category or Day (section 5.3). |
| Legend entry | One item of a legend, with its color, for example "Architecture" or "Day 2". A site can be in several entries. |
| Local change | A change a user made to a trip on their phone only. It stays on the phone (goal 7). |
| Maintainer | An advanced user the app owner invites to `trip-db` to add or change public trips by pull request, working with an AI agent and its skills (section 8.5), and later with the maintainer app (section 12.6). |
| Group | A small set of people who share one trip and their locations in the app, through Firebase (section 9). Membership means having the group's key; the app keeps no member list, IDs, or names. |
| Group trip | A trip a group shares and works on together. What members share inside it, such as their apartment, never reaches the public trip. |

### 2.1 Two kinds of user

| | Simple user | Advanced user |
| --- | --- | --- |
| Who | Anyone with a phone | Someone with a GitHub account who can make a commit, open a pull request, and work with an AI agent |
| Needs | Only the phone's browser: no account, no keys | A GitHub account |
| Downloads trips | From the trip list | From the trip list, or from `trip-db`'s published files |
| Local changes, group trips | Yes | Yes |
| Adds or changes public trips | No: sends a trip or a fix to a maintainer, outside the app (section 8.5) | Once invited as a maintainer, by pull request (section 12.1) |
| Suggests app changes | Reports a problem from the app (section 13.5) | By pull request to the app's repository |

- The app owner approves every pull request. Nothing reaches the published trips or the app without that approval.
- A simple user never needs to know that GitHub exists.
- An advanced user's rights belong to their GitHub account, not to their phone.

## 3. Platform, installation, and updates

| Item | Choice |
| --- | --- |
| App type | A web app, installable to the home screen; no app store |
| Phones | Android and iPhone |
| Map | Leaflet. Online: OpenStreetMap tiles. Offline: the trip's own offline map (section 7.4) |
| Walking routes | The FOSSGIS OSRM public server, foot profile |
| Code | TypeScript, compiled to plain JavaScript before publishing (section 13.7) |
| Hosting | GitHub Pages, published by a workflow only after the app owner approves (section 12.2) |
| Server of our own | None. Group trips use Firebase (section 9.5); feedback travels through the phone's share menu (section 13.5) |
| Cost | Free |

### 3.1 Installation

The app is a web page that the phone can add to its home screen (a "progressive web app"). Android and iPhone both support this as a standard browser feature, so no app store is needed and none can block it.

- The app's link opens at once in the browser.
- "Add to home screen" gives the app its own icon and a full-screen window. On Android it takes one tap; on iPhone, two taps through the Share menu, with a picture guide the first time.
- **How the phone knows it is an app.** The page links to `manifest.webmanifest`, which gives the name "ZiziTripo", the icons, the app's blue, and a full-screen ("standalone") view. The iPhone reads its title and 180-pixel icon from the page itself. Chrome then installs a real app with its icon, not a shortcut to a web page.
- **The icons.** The icon is drawn for the app (section 14.1). Its PNG sizes are made from `app-icon/icon.svg` with any image tool, and committed:
    - `icon-192.png` and `icon-512.png`: rounded corners, radius 18.75 % of the size, close to Android's own icons;
    - `icon-maskable-512.png`: the full square, which Android cuts to its own shape;
    - `apple-touch-icon.png`: 180 pixels, the full square, which the iPhone rounds itself.

  A changed icon remakes all four in the same pull request. The phone tests check that each is a PNG of the size the manifest and the page give. We have no tool to make them, because the icon rarely changes.
- **Install help** exists on Android. The iPhone's picture guide and "Open in Safari" note come in plan PR 27.

#### 3.1.1 How the app and trips reach the phone

The app arrives first, with no trips; the trips then come from inside the app.

1. **The app.** The app owner sends the link, `https://projects-rs.github.io/trip-map/`, by WhatsApp or another messaging app, or as a QR code; users can forward it. The user opens it and adds it to the home screen (section 3.1.3).
2. **Trips.** Every way a trip arrives, leaves, or changes is listed once, in section 3.4.

Every link is an ordinary web address that starts with the app's address; the user never sees GitHub. Whatever follows "#" in a link is read only by the app on the phone, and is never sent over the internet.

#### 3.1.2 Which browser

| Phone | Opens the app | Adds it to the home screen |
| --- | --- | --- |
| Android | Any up-to-date browser: Chrome, Samsung Internet, Edge, Firefox | Chrome (recommended), Samsung Internet, Edge |
| iPhone | Any browser (all use Safari's engine) | Safari; on newer iOS also Chrome and Edge, through their Share menu |

On a laptop or desktop (section 4.3), the app opens at the same address in Chrome, Edge, Firefox, or Safari. Chrome and Edge can install it as a desktop app ("Install app" in the address bar); Safari on a Mac uses "Add to Dock".

- **Links opened inside WhatsApp,** Telegram, Facebook, or Instagram open in that app's small browser. It shows the map but cannot add the app to the home screen. The app detects this and shows "Open in Chrome" (Android) or "Open in Safari" (iPhone, plan PR 27), with the menu item to tap.
- **The install card.** The first time the app opens in a browser and is not installed, a card at the top offers **Install ZiziTripo**, with a close button ✕. The button:
    - on Android, when Chrome offers to install: opens Chrome's install window (one tap, then Install);
    - on Android otherwise: names the ⋮ menu item to tap;
    - on iPhone: opens the picture guide (plan PR 27; until then, no card on iPhone).

  Chrome sends its install offer only once, sometimes before the card shows, so the app keeps it whenever the card will show. The card is hidden while the app is installed: opened from the home screen, or, in a browser tab, when Chrome reports it installed (the manifest's `related_applications`). Once the app is removed, the card comes back, also on returning to an open tab. ✕ hides it for 7 days, so a mistaken tap never blocks installing for good; installing forgets ✕. A browser cannot install a web app by itself: the user always taps.
- **Permissions.** The app runs in the browser's sandbox like any web page. It cannot read the phone's files, contacts, photos, or other apps. Its only permission is location, asked the first time the user taps "My location" or starts navigation; the user can refuse it, or withdraw it in the phone's settings. The app's own security rules are in sections 14.3 and 14.4.

#### 3.1.3 What "installed" means

Adding the app to the home screen saves its files in the browser's storage (so it opens without a connection), puts an icon on the home screen, and opens the app full-screen without the address bar. It needs no store, account, or special permission, and it is removed like any app.

**Android (Chrome)**

1. Open the app's link in Chrome.
2. Tap **Install ZiziTripo** on the install card, or, when Chrome makes no offer, Chrome's ⋮ menu → **Add to Home screen** (or **Install app**), as the card says.
3. Tap **Install**. The icon appears on the home screen.
4. To remove: long-press the icon → **Uninstall**.

**iPhone (Safari)**

1. Open the app's link in Safari.
2. Tap **Share** (the square with an arrow) → **Add to Home Screen** → **Add**.
3. From now on, open the app from its icon: on iPhone the home-screen app does not share saved data with Safari.
4. To remove: long-press the icon → **Remove App** → **Delete from Home Screen**.

#### 3.1.4 When the app does not load

| Cause | What the user sees or does |
| --- | --- |
| No internet on the first visit | "No connection. Connect to the internet and open the app again." |
| No internet on a later visit | The trips on the phone open, with their offline maps if downloaded (section 7.4), and a small "No connection" note |
| A content blocker or "data saver" blocks part of the page | The app names the part that failed (map tiles, the trip file) and suggests allowing the app's address |
| An employer-managed phone blocks the address | The browser's own block page; the user needs another phone or the employer's permission |
| A very old browser or phone | "This browser is too old for ZiziTripo. Please update it." |
| The link opened inside WhatsApp | It works for viewing; to install, "Open in Chrome / Safari" (section 3.1.2) |

What the user sees when a trip cannot be loaded or added is in section 3.4.

#### 3.1.5 Known platform limits

None of these blocks the app:

| Limit | Phone | How the app deals with it |
| --- | --- | --- |
| "Add to Home Screen" is hidden in the Share menu | iPhone | A picture guide on first use |
| The home-screen app does not share saved data with Safari | iPhone | Trips are downloaded inside the installed app, so nothing has to be carried over |
| A website's data can be deleted after weeks without use; home-screen apps are exempt | iPhone | The app asks to be added to the home screen |
| No background work: no tracking or syncing while the app is closed | Both | Not needed: updates are checked when the app opens, and sharing a location is one tap |
| Not in the app stores | Both | The address is shared by link or QR code |

#### 3.1.6 First use and later visits

**First use**

1. The user taps the app's link (section 3.1.1). If it opened inside WhatsApp, the app first shows "Open in Chrome" or "Open in Safari".
2. The app loads in a few seconds and offers to be added to the home screen. From then on the user opens it from its icon.
3. The app asks the browser to keep its data permanently (section 3.3).
4. "My trips" is empty and offers the ways to get a trip (section 3.4). The user downloads one; the app checks it (section 10.2), saves it, and opens it.
5. The app offers "Download map for offline use" for the trip's area (section 7.4).
6. A short welcome note explains the basics: tap a pin for details, tap a chip to filter, use the buttons at the bottom for more.
7. The phone asks for location only the first time the user taps "My location" or starts navigation.

No step needs an account or a password.

**Later visits**

1. The app opens with the trip used last; the others are in "My trips".
2. Trips never update by themselves (goal 8). A trip downloaded again is checked like any new trip, and if it fails, the copy on the phone stays as it was.
3. If a new app version is available, the app asks first (section 3.2). The app and each offline map are updated separately.

### 3.2 App updates

- The app downloads a new version in the background, but switches to it only after the user accepts. It shows "New version of ZiziTripo available", a short list of what is new, and **Update** and **Not now**. "Not now" asks again the next time the app opens.
- The question is never shown during navigation: nothing changes during a walk.
- A user opening the app for the first time always gets the newest version.
- If a trip needs a newer app, the app says so and offers the update (section 3.4).
- An update replaces only the app. Trips, local sites, and settings stay, and the app saves an automatic backup just before updating (section 3.3).
- **"Try new versions first."** There is no separate test address: new versions are tried in the real app. A phone with this setting on (the app owner's and the testers') is offered each new version as soon as it is published. Every other phone is offered it only after the app owner marks the version ready (section 13.2). This is built in plan PR 4; until then every phone gets each version at once.
- Settings shows the app's version number.
- Newer app versions keep reading older trip files (section 11).
- Only the app owner publishes a version. Claude can prepare one (section 12.4). Users do nothing.

### 3.3 Your data on the phone

Downloaded and changed trips must be safe from automatic cleanup and common mistakes, and recoverable after a wipe. A web app cannot fully protect data from a user who deliberately wipes it.

**Where the app keeps its data**

| Storage | What it holds | Cleared by "clear browser cache"? |
| --- | --- | --- |
| The app's database in the browser (IndexedDB) | Trips, local changes, groups, settings | No |
| The app's private folder (Origin Private File System) | Each trip as a file, and the latest backup | No |
| The app's program files (Cache Storage) | The app itself, so it opens offline | No; if lost, they reload from the app's address |

**What is kept, and for how long.** The app keeps only what a feature needs, only for as long as it needs it. Anything temporary lives only in memory and is gone when the app closes.

| Data | Kept | Until |
| --- | --- | --- |
| Trips, local sites, local changes | Stored | The user removes them |
| Group key, write token, group ID; manager token (manager's phone only) | Stored | Leaving the group, renewing the key, or handing over |
| Invite labels; the private names list (section 14.2) | Stored, on this phone only | The invite is used or expires; the group is left |
| Latest backup | Stored, locked with the backup password | The next backup |
| Copy kept during a format conversion (section 11.1) | Stored | 30 days after a successful conversion |
| Own GPS position, members' shared locations, names typed when joining, search words, routes, error details | **Memory only** (Firebase's offline copy of locations and invites too) | The task ends or the app closes |

Settings has **"Delete everything on this phone"**, with the warnings and backup offer of protection 6.

**What deletes the data**

| Action | Trips and local changes |
| --- | --- |
| Clearing the browser's cache ("cached images and files") | Kept |
| The browser freeing space by itself | Kept, once persistent storage is granted |
| Clearing "cookies and site data", or the browser's "Clear storage" in the phone's settings | Deleted |
| Removing the app from the home screen | Deleted |

**Protections**

1. **Persistent storage.** Once installed, the app asks the browser to keep its data permanently, so the browser never deletes it to free space. Settings shows whether this was granted.
2. **Never in the cache.** Trips and changes live only in the database and the private folder.
3. **Restore link.** Every public trip can be downloaded again by its `uid`. "Save my restore link" in Settings makes a short link listing the user's trips, which the user sends to themselves (for example in WhatsApp). Tapping it downloads every trip on the list again.
4. **Copies in the group.** A group trip is also kept in Firebase; after a wipe, a fresh invite from any member brings it back (section 9.6).
5. **One-tap backup.** A web app cannot save a file by itself, so it asks the user:
    - When a trip has changes not yet in a backup, the app reminds the user: "You changed Barcelona since your last backup. Save a backup?"
    - One tap saves a backup file, to the phone's files or the user's own cloud drive; "Open a backup file" brings the trip back.
    - A backup is never sent to the app owner.
    - **Every backup is locked with a backup password** (section 14.3, threat row 6), because it can hold a group's key and the manager token, and backup files end up in Downloads, chats, or computers. It uses AES-GCM, with the key made from the password by PBKDF2 with many rounds. The user chooses the password once, in Settings, with the warning "Write it down: without it the backup cannot be opened". The app remembers it on this phone and asks for it on restore. A forgotten password cannot be recovered.
6. **Warnings.** "Remove from this phone" warns about local changes not in a backup, and offers a backup first. The app records whether each trip was changed on this phone, for these warnings and for a trip downloaded again (section 3.4).
7. **After a wipe.** If its data is gone, the app opens with "Your trips are not on this phone any more" and three ways back: "Open my restore link", "Open a backup file", and "Download from the trip list".
8. **Public trips are permanent.** They stay in the Trips repository and can always be downloaded again.

### 3.4 How trips move: getting, saving, and sending

Every way a trip arrives, leaves, or changes on the phone is listed here, once. **Trips are shared with other people only inside a group**: the app cannot send a trip or a site to anyone. A trip leaves the phone only to its group, or as a file the user saves. Everything works on Android and iPhone; the last column shows where the iPhone needs an extra step.

**Into the app** ("Add trip", under Trips or under Add; GUI.md screen 3)

| # | Way | From | How | Details | iPhone |
| --- | --- | --- | --- | --- | --- |
| 1 | Trip list | `trip-db`'s published trips | "Add trip" → "Trip list" → region → country → trip → Download | GUI.md screen 4 | – |
| 2 | A newer version of a downloaded trip | The trip list | Download it again (rules below) | Below | – |
| 3 | Add local trip | A trip file on the phone, for example one an AI agent wrote, or one saved earlier (row 9) | "Add trip" → "Add local trip" → pick the file | 10.2 | The file must be in Files |
| 4 | Paste trip | Text copied from a message, a note, or an AI chat | "Add trip" → "Paste trip" | 10.2 | – |
| 5 | Start a new trip | The app: an empty trip with a title and a place | "Start a new trip" | 8.1 | – |
| 6 | Join a group trip | Firebase, after an invite | Scan the QR code, or open the invite link and wait for approval | 9.3 | An invite link: Copy, then "Paste invite" |
| 7 | Restore | The user's backup file or restore link | "Restore" → pick the backup | 3.3 | – |
| 8 | Advanced users: a file from GitHub | `trip-db`'s published files | Download the file, then "Add local trip" | 12.1 | – |
| 8a | Plan on a laptop, use on the phone | A laptop, as one more device | Start a group on the laptop, join it from the phone | 4.3, 9.3 | – |

A trip made with an AI's help arrives as a file or as pasted text (rows 3 and 4; section 8.6).

**Out of the app**

| # | Way | To | How | Details | iPhone |
| --- | --- | --- | --- | --- | --- |
| 9 | Save trip to phone | A place the user chooses on the phone | "Save trip to phone" → the trip only, or with my local sites and notes → warning → choose the place | Below, 14.2 | Through "Save to Files" |
| 10 | Suggest a trip or a fix | A maintainer, who may add it to `trip-db` | Outside the app: save the file, then send it, for example by WhatsApp. Not for a group trip | 8.5 | – |
| 11 | Report this trip | The app owner | A message through the share menu | 13.5 | – |
| 12 | Group trip sharing | The group's members | Automatic, through Firebase | 9.4, 9.5 | – |
| 13 | Backup file | The user | "Make a backup" | 3.3 | – |
| 14 | Maintainers: a pull request to `trip-db` | The app owner, who reviews and merges | Outside the app; the same checks apply | 12.1, 12.6 | – |
| 15 | Give a trip to an AI | Any AI the user chooses | Allowed. The answer comes back as a new local trip (rows 3 and 4); the public trip never changes this way | 8.6 | – |

**Within the phone**

| # | Way | What happens | Details | iPhone |
| --- | --- | --- | --- | --- |
| 16 | Saved automatically | Every change is kept at once; there is no Save button | 3.3 | Safe only once the app is on the home screen |
| 17 | Make a copy | A new local trip with a new `uid`, independent of the original; also used by "Use a copy for the group" | GUI.md screen 2, 9.2 | – |
| 18 | Leave a group | The group trip becomes a local trip, marked as a former group trip | 9.6 | – |
| 19 | Old trips keep opening | New needs are met with optional fields, so old trips open unchanged (section 11) | 11 | – |
| 20 | Delete a trip | Removed from "My trips", after a confirmation | GUI.md screen 2 | – |
| 21 | A new phone | Local trips through backup and restore; group trips through a fresh invite | 3.3, 9.6 | – |

**Rules for trip files** (rows 3, 4, 9, and 13)

- **A saved file** follows the format of section 10, so an AI or a JSON editor can work on it directly. The user chooses: the trip only, or the trip with their local sites and notes. "The trip only" leaves out every note, so a file sent to a maintainer never carries one into `trip-db`. Before saving, the app warns: "This file holds the whole trip, including your own sites. Anyone who gets the file can read it." (section 14.2).
- **A saved file never includes** the group's key, ID, write token, or manager token, even for a group trip.
- **An added file is checked first** (section 10.2). A file with errors is not added, and the app lists what is wrong in plain words.
- **A trip from a file stays on this phone only,** separate from every other copy, and never changes by itself (goal 8).

**Adding a trip the user already has.** The app knows a trip by its `uid`. When a trip already in "My trips" is added again, from the trip list or from a file:

- **The user's copy was never changed** (section 3.3, protection 6): the new one replaces it, with no question.
- **It was changed:** the app asks "You changed this trip. Replace your copy (your changes are lost), keep both (yours becomes My copy), or cancel?"
- **Keep both:** the new trip stays the public one, so a later version is recognized again. The user's copy becomes their own trip, with a new `uid`, a new `id` (such as `haifa-3-days-my-copy`), and "(my copy)" after its title.

**When a trip cannot be loaded or added**

| Situation | What the user sees |
| --- | --- |
| The trip list cannot be loaded | "The trip list is not available right now. Try again later." Starting a trip and adding a local trip still work |
| A trip needs a newer app | "This trip needs a newer version of the app", with an Update button. A copy already on the phone stays and opens |
| A trip file fails the check | The checker's report, in plain words; the trip is not added (section 10.2) |
| A trip was removed from the trip list | The copy on the phone keeps working, with the user's changes. The app shows "This trip is no longer in the trip list. You are viewing your copy from <date>." From then on it is a local trip |
| The app's data was wiped | The recovery screen (section 3.3, protection 7) |

## 4. Screen layout

Every screen is described in [GUI.md](GUI.md): the frame all screens share, each screen with its drawing, the flows that start there, and every control with its ID (UI-01 and on). In short:

- The map fills the screen. The trip's title is at the top, and "My location" sits above the tray.
- One **tray** at the bottom holds everything else: a fixed row of five buttons (Trips, Legend, Search, Add, More), and above it a view that changes with the pressed button, at three heights. Closed, the view is one row of the active legend's chips.
- A tapped pin opens the site card in the same tray. The app's own notes (updates, install, errors) are short cards over the map.

The screens are a first version, improved in rounds tried on real phones.

### 4.1 Several trips: "My trips" and switching

A phone can hold several trips (goal 5); the app shows one at a time, and opens with the trip used last, wherever the user is. When the user taps "My location" and every site of the open trip is more than 75 km away, the map moves to the user, the trip stays open, and a note says so, with "Back to the trip" (GUI.md screen 14). The position is read only on that tap (section 13.8). "My trips" itself, its order, each trip's saved view, "Make a copy", and removing a trip are in GUI.md, screen 2.

### 4.2 Controls and what they do

Every control, its ID, and what a tap or a long press does are in GUI.md, with its screen. ARCHITECTURE.md maps each ID to the code that handles it, and each automated test names the IDs it checks. A new control gets a new ID in GUI.md first.

### 4.3 Big screens: laptop and tablet

The same app also works on a laptop, a desktop, or a tablet held sideways, so a trip can be planned comfortably on a big screen and used on the phone. It is not a separate app: same address, same trip format, same code, with a layout for a wide window.

**Phones come first.** Every feature is designed, built, and tested on phones first. The big-screen layout comes last (release F), and never changes how the app works on a phone.

| Part | On a big screen |
| --- | --- |
| When | Automatically, when the window is wide enough; a narrow window shows the phone layout |
| Layout | The trip on the left (legends, the list of sites, the site card), the map on the right |
| Mouse and keyboard | Click the map to add a site; drag a site from one legend entry to another; keyboard shortcuts for search and undo; hovering over a pin shows its name |
| Files | Drag a trip file into the window, or open it with "Add local trip" |
| Hidden | In-app navigation, "Share my location", and offline maps: they are for walking, not for a desk |
| To the phone | The laptop is one more device: start a group on the laptop and join it from the phone; both stay in step (section 9) |
| Installing | Optional (section 3.1.2) |

## 5. Pins and legends

The rules in chapters 5 and 6 are also rules for AI agents that write trips; the trip-author skill holds them (section 8.6).

### 5.1 Pin icon and pin color

**The icon comes from the site; the color comes from the legend.**

- Each site has its own position and icon. The icon says what the place is, and stays the same whichever legend is active.
- A pin has no color of its own: it takes the color of the legend entry it is shown under. Switching the active legend recolors the pins.
- Each legend entry's color is chosen by whoever defines the legend, and means what they want. A church can sit in "Architecture", or in a new "Famous buildings" entry with its own color.
- A site in no entry of the active legend shows a neutral grey pin, under an automatic "Other" chip.

**A site in more than one displayed entry: a pie-chart pin.**

- The pin is split into equal segments, one per displayed entry, in each entry's color.
- At most three segments are shown. With four or more, the pin shows the first three in legend order and a small count for the rest, such as "+2".
- Only entries of the active legend that are switched on count. When only one is displayed, the pin has that color alone.
- The site card lists every entry the site belongs to, in every legend, each with its color. The pin shows only the active legend.
- The "Add site" form shows a hint, without blocking, when a site is ticked into more than three entries of one legend: "This site is in 4 Category entries. Its pin will show 3 colors and +1."

**The chosen pin: a drop.** While a site's card is open, its pin becomes an upside-down drop, as in Google Maps, so the user sees which site was chosen (the owner's decision):

- The drop is bigger than a round pin, with the same colors, icon, and marks, and a shadow. Its tip is on the site.
- It stays above the pins around it.
- Only one pin at a time: tapping another pin moves the drop to it. When the card closes, the pin is round again.

### 5.2 Closed sites

- A site that is closed right now shows a red X on its pin.
- A site that closes within 30 minutes shows a yellow X ("closing soon").
- The pin keeps its icon and color, so the site stays recognizable.
- Open sites, sites always open, and sites with unknown hours show the normal pin.
- The status is the same one the site card shows (section 6).
- The marks change by themselves: one timer waits for the next moment a site opens, closes, or starts closing soon, and draws the pins again then. There is no polling, and no timer while the app is hidden; when it comes back, the marks are brought up to date (section 13.8).

### 5.3 Legends

**A trip's legends are decided by its author, not by the app.** The app has no built-in legends, entries, or colors; "Category" and "Day" in this document are only examples.

| Decided by the app | Decided by each trip's author |
| --- | --- |
| The icon set (section 5.4) | Which legends exist, and their names |
| How pins, chips, and cards look and behave | The entries of each legend, their names and colors |
| | Which sites belong to which entries |

The author designs the legends in the trip file, outside the app, usually with an AI tool (section 8.6).

- A legend is a named list of entries, for example Category (Art, Architecture, …) or Day (Day 1, Day 2, …). Each entry lists its sites.
- A site can be in several legends, and in more than one entry of the same legend. A trip can have any number of legends.
- A legend chip shows its entry's color, name, and number of sites. The chips are the map's color key.

**Local legends and entries.** A user can add, in the app, a new entry to one of the trip's legends (with a name and a color, for example "Famous buildings"), or a whole new legend (for example "Who wants to go", with an entry per person). Like local sites (section 8.3), they stay on the user's phone, never change the trip itself, and can be renamed, recolored, or deleted. They are included in "Save trip to phone" if the user chooses. In a group trip they are shared like any other change, and each member decides whether to take them (section 9).

### 5.4 Icon set (version 1.0: 31 icons, maximum 50)

| # | Icon | Name | ID | Example |
| --- | --- | --- | --- | --- |
| 1 | ![Breakfast](../icons/breakfast.svg) | Breakfast | `breakfast` | café, bakery |
| 2 | ![Lunch](../icons/lunch.svg) | Lunch | `lunch` | restaurant |
| 3 | ![Dinner](../icons/dinner.svg) | Dinner | `dinner` | restaurant |
| 4 | ![Architecture](../icons/architecture.svg) | Architecture | `architecture` | notable building |
| 5 | ![Music](../icons/music.svg) | Music | `music` | concert hall, jazz club |
| 6 | ![Market](../icons/market.svg) | Market | `market` | food market, flea market |
| 7 | ![Shopping mall](../icons/shopping-mall.svg) | Shopping mall | `shopping-mall` | department store |
| 8 | ![Shopping](../icons/shopping.svg) | Shopping | `shopping` | shopping street |
| 9 | ![Viewpoint](../icons/viewpoint.svg) | Viewpoint | `viewpoint` | hilltop lookout |
| 10 | ![Sea](../icons/sea.svg) | Sea | `sea` | boat trip, harbor |
| 11 | ![Promenade](../icons/promenade.svg) | Promenade | `promenade` | seaside walk |
| 12 | ![Holy place](../icons/holy-place.svg) | Holy place | `holy-place` | church, cathedral |
| 13 | ![Museum / art](../icons/museum.svg) | Museum / art | `museum` | art museum |
| 14 | ![History / monument](../icons/history.svg) | History / monument | `history` | ruins, castle, archaeological site |
| 15 | ![Park / garden](../icons/park.svg) | Park / garden | `park` | city park |
| 16 | ![Bar / drinks](../icons/bar.svg) | Bar / drinks | `bar` | cocktail bar |
| 17 | ![Airport](../icons/airport.svg) | Airport | `airport` | airport |
| 18 | ![Tickets / booking](../icons/tickets.svg) | Tickets / booking | `tickets` | reminder pin |
| 19 | ![Ski lift](../icons/ski-lift.svg) | Ski lift | `ski-lift` | cable car, chairlift |
| 20 | ![Winery](../icons/winery.svg) | Winery | `winery` | winery, wine cellar |
| 21 | ![Parking](../icons/parking.svg) | Parking | `parking` | car park |
| 22 | ![Home / accommodation](../icons/home.svg) | Home / accommodation | `home` | where the group stays: apartment, hotel, or one's own home |
| 23 | ![Underground station](../icons/underground.svg) | Underground station | `underground` | metro stop (a train in a tunnel, so it differs from the railway station) |
| 24 | ![Bus station](../icons/bus.svg) | Bus station | `bus` | bus terminal, bus stop |
| 25 | ![Railway station](../icons/railway.svg) | Railway station | `railway` | train station |
| 26 | ![Beach](../icons/beach.svg) | Beach | `beach` | beach |
| 27 | ![Gym](../icons/gym.svg) | Gym | `gym` | gym, fitness club |
| 28 | ![Stadium / arena](../icons/stadium.svg) | Stadium / arena | `stadium` | football stadium, sports arena |
| 29 | ![Hospital](../icons/hospital.svg) | Hospital | `hospital` | hospital, emergency room |
| 30 | ![Police station](../icons/police.svg) | Police station | `police` | police station |
| 31 | ![Ferry](../icons/ferry.svg) | Ferry | `ferry` | ferry terminal, ferry crossing |

- **One set for all trips.** The icon set belongs to the app. A trip cannot carry private icons of its own (if that is ever added, a trip would pick extra symbols from a built-in library).
- **Style:** solid, filled symbols in one style, shown in white on the pin's colors. They come from the Material Design Icons collection by Pictogrammers, free and open source (section 14.1). The app publishes each icon without its dark circle, so the white symbol sits on the pin's colors ([CI.md](CI.md), the build's assemble stage).
- **Files:** the set is its own file, `icons/icons.json`, with its own version number (section 11.4), not built into the code. The pictures are in `icons/`, one SVG per icon, named by its ID; the table above shows them.
- **IDs:** the ID column is the value of a site's `icon` field in a trip file. An ID is never reused or deleted; a retired or renamed icon keeps working through an alias, so old trips never break. Each icon also records the set version that added it (`since`), so one file holds the whole history.
- **Growing the set:** the app owner adds icons, and they arrive with an app update. The set holds at most 50 icons.

## 6. Site card

A short tap on a pin opens its card:

1. **Icon title:** the name of the site's icon, for example "History / monument".
2. **Address,** or the GPS position when the site has no street address.
3. **The walk** (release B), on its own line under the address: the walking route's distance and time, such as "450 m · 6 min walk". The card opens at once with everything else; the app then asks the routing server (section 7) for the route and adds the line when the answer comes. With no connection, no location, or no answer, the line is left out. Never a straight-line guess: the owner's decision, as in Google Maps and Apple Maps. Every card asks while the blue dot is on, with no setting (the owner's decision); with the blue dot off, nothing is sent.
4. **Description:** free text.
5. **Note:** the trip users' note on the site (`note`, section 10), such as "Tickets for 10:00 are in the shared folder". In a group trip every member sees it. A note is private: it is never in a public trip (rule I11). A trip written outside the app can carry it from plan PR 12; writing and editing it in the app comes in step 5.
6. **Webpage link.**
7. **Phone, WhatsApp, and e-mail:** a public place's number, shown as text under the address so the user sees where a tap leads, with a **Call** button that opens the dialer; its WhatsApp number, shown the same way when it is not the phone number again, with a **WhatsApp** button that opens a chat with it in WhatsApp (or WhatsApp's web page when the app is not installed); its e-mail address, with an **E-mail** button that opens the mail app with the address filled in. The app builds these `tel:`, `https://wa.me/`, and `mailto:` links itself, from the checked number or address only, never with extras such as `?cc=`, `body=`, or `?text=`, so a trip cannot make the mail app copy its author or fill in a message. A WhatsApp value of any other shape, such as one with `?text=` after the number, gets no button. The WhatsApp button is plain text, without WhatsApp's logo. WhatsApp learns of the chat only when the user taps it.
8. **Opening hours,** for any site that has them. The current status ("Open now, closes 19:00", "Closing soon, closes in 25 min", "Closed, opens Tue 10:00") and the weekly hours; "Always open" for a site that never closes. Open or closed is worked out from the site's hours and the current time **at the trip's location**, not in the phone's time zone.
9. **Legend entries:** every entry the site belongs to, in every legend, each with its color (section 5.1).
10. **Rating** (step 15): the trip author's own rating of the site, how much it is worth a visit. The field and how the card shows it are decided when step 15 is designed (section 8.6).
11. **See on Google Maps** (step 15): a link that opens Google Maps' own page for the site, in the phone's browser or Google Maps app, where the user sees its current ratings and reviews. The app builds it from the site's name and position only, with Google's public map links (no key, no cost); nothing from Google is copied into the trip or shown in the app (section 14.1). It is shown only on a trip's sites, never on the user's own sites or a group's, so Google never learns a private place. Google learns of the site only when the user taps it (section 14.2).

A line the site has no value for is hidden. So is its button: **Navigate** and **Copy** are always shown, first, so they never move; **Website**, **Call**, **WhatsApp**, and **E-mail** are shown only when the site has a link, a number, or an address, as in Google Maps and Apple Maps. They are hidden, not grey, because a grey button in the app means a step not built yet (GUI.md, section 5).

### 6.1 Interactions

| Action | Result |
| --- | --- |
| Long press on any text | The phone's own behavior: select and copy all or part of it; each field is copied on its own |
| Long press on the link | The phone's own link menu (Copy link, Open, …) |
| Tap on **Copy** | Copies the name, the address, the website, and the phone number, each on its own line; a line the site has none for is left out. A short "Copied" message shows for about 2 seconds |
| Short tap on the address | Opens the navigation panel (section 7.1), as Navigate does |
| Tap on **WhatsApp** | Opens a chat with the place in WhatsApp, or WhatsApp's web page when the app is not installed |
| Short tap on the link | Opens the page in the phone's default browser |

## 7. Navigation

### 7.1 Navigation panel

**Navigate** on a site card, or a short tap on its address, opens **"Navigate to <site>"**, with the walking distance and time. So does **Navigate** on a search result's card, for any address, place, or latitude and longitude the user types (section 8.4):

- **Start:** route, turn-by-turn directions, and voice, on the app's map (release B); without a connection, the direction and distance to the site (section 7.4, part A3).
- **Cancel:** back to the card.

With the blue dot off, Navigate turns "My location" on by itself, as a tap on its button would: the tap is the user asking for a walk (the owner's decision). The first time, the phone asks for permission. Until the walk is found, the panel says so ("Finding your position…", "Finding the walking route…"), and Start stays grey; with no route, it says "No walking route found." or, offline, "A walking route needs a connection.".

**Start** draws the route from the blue dot to the site on the map, shows all of it, and closes the tray. A **strip** under the trip's title shows the walk ("450 m · 6 min walk"), **End**, which takes the route away, and the routing server's credit with a link to report a map error (section 14.1). Plan PR 23 turns the strip into the turn-by-turn banner (the owner's decision). The strip lies over the install help, which shares its place: during a walk, the route comes first.

Navigation stays inside the app (the owner's decision): the panel offers no other navigation app. **Copy** still puts a site's details on the clipboard, to paste anywhere (section 6.1).

### 7.2 In-app navigation

- A walking route from the user's position, with distance and time.
- Follow mode: the map keeps the user centered.
- A turn-by-turn banner ("In 80 m, turn left onto …") and a list of all steps.
- Spoken directions, with an on/off button.
- A new route when the user leaves the route.
- An arrival message, after which the site card opens.
- The screen stays on (the browser's "keep screen awake" feature).

### 7.3 Limits of a web app

A web app runs only while it is on screen. When the phone is locked, or another app is in front, the browser pauses it: it cannot follow the position or speak directions in the background, as native navigation apps can.

| Situation | What happens |
| --- | --- |
| The app is on screen | Full navigation; the phone does not lock |
| The user switches app or locks the phone | Navigation pauses. The route, the destination, and the walked part are kept |
| The user comes back | Navigation continues at once: "Finding your position…" for the few seconds GPS needs, then "Navigation resumed", and a new route if the user left it (this needs a connection; without one, the direction and distance to the site, section 7.4) |
| The phone closed the app in the background (more common on iPhone) | The app saved the destination, route, and progress, and offers "Continue navigation to <site>?"; one tap resumes |
| The user wants guidance with the phone in a pocket | Not possible in a web app: directions are spoken only while the app is on screen. "Keep screen on" keeps it there (section 7.3.1) |

New routes need a connection; the map itself works offline in the trip's area (section 7.4).

#### 7.3.1 Saving battery during navigation

Navigation uses more battery than a native app, mostly because the screen stays on. The app saves what a web app can, and suggests the rest:

| Measure | Why it saves battery |
| --- | --- |
| **Dark map, suggested:** when navigation starts, "Use the dark map to save battery?"; a switch in the banner turns it on or off | Most phones have OLED screens, where dark pixels use far less power |
| **"Keep screen on" switch** in the banner, on by default, suggested off on long walks. When the screen wakes, navigation resumes at once and the next turn is shown large | The screen is the biggest consumer |
| **Less drawing:** the map is redrawn only when the position changes noticeably, without animations | Less work for the processor |
| **The offline map** (section 7.4) | No mobile data for map images |
| **Hints:** after 30 minutes, "Dim the screen to save battery"; on low battery, "Use the dark map, turn off Keep screen on, or dim the screen" | The user chooses, without being interrupted often |

Each hint is shown once per walk, as a small banner that closes by itself and never covers the directions. A web app cannot change the screen's brightness, so dimming is only suggested.

### 7.4 Offline maps (release A)

A trip's map works fully without an internet connection, in an area the user downloaded. This matters most to travelers without a data plan.

| Part | Without a connection |
| --- | --- |
| Trips, pins, site cards, legends, opening hours, local changes | Work (stored on the phone, section 3.3) |
| Your position (the blue dot) | **Always works**: GPS needs no internet. Outside the offline area, the dot and the pins are shown on a blank background |
| The map, with streets and names | Works in the downloaded area |
| Direction and straight-line distance to a site | Works: "850 m, north-east" |
| A walking route and turn-by-turn | Needs a connection. Offline, the app shows the direction instead |
| Searching new places | Needs a connection; searching within the trip works |

**Offline regions.** The app owner keeps a catalog of regions, for example "Barcelona and surroundings". Each region is one map file published next to the app.

- A region is added when the app owner approves it. A user can ask for one from the app: "No offline map here yet – request it" sends the app owner a message through the share menu.
- Any trip can use a region that covers it.
- GitHub Pages allows about 1 GB per site and 100 MB per file, so the catalog holds about 10 to 20 regions. More regions would need larger free storage later.

**Where the map data comes from.** The app never downloads from OpenStreetMap's tile servers, whose rules forbid bulk downloads for offline use. It uses OpenStreetMap's data, which may be copied and used offline with the credit "© OpenStreetMap contributors" (Open Database License, section 14.1):

1. When the app owner approves a region, a GitHub workflow cuts it out of a ready-made OpenStreetMap extract as one **PMTiles** file: the map cut into small square tiles for every zoom level, with an index at the start saying where each tile is and how big it is.
2. The file is published on GitHub Pages, at an ordinary web address.
3. On the phone, the app downloads only the small index first. From it, the app knows exactly which tiles fall inside the user's rectangle at every zoom level, and their exact total size.
4. On **Download**, it asks for only those parts of the file (HTTP "range requests"), and stores them in its private folder (section 3.3).

So the phone never downloads a whole region, and nobody else's servers are loaded. Technical details are in ARCHITECTURE.md.

**Choosing the area**, as with Google Maps offline:

1. On a trip, **"Download map for offline use"** (UI-33) shows the map with an adjustable rectangle around the trip's sites.
2. The user drags and zooms it. Below it, live and exact: "12.4 km² · 38 MB".
3. **Download** fetches the parts inside the rectangle, over Wi-Fi if possible, with a progress bar and **Cancel**.
4. An area can be at most 150 MB; above that, the app asks for a smaller rectangle.
5. If no region covers the rectangle: "No offline map here yet", with the offer to request it.

**At most 2 offline areas on the phone.**

- Each area belongs to one trip, which shows it in "My trips" ("Offline map: 12.4 km², 38 MB").
- With 2 areas stored, a third download first asks which one to delete, listing each area's trip, size, and date. A trip whose area was deleted keeps working online.
- Settings → **Offline maps** (UI-34) shows the 2 slots, each with **Delete** and **Change area**.

**Using it.** Without a connection, the app shows the downloaded area at street level, with street names; with one, it uses whichever is faster. A site outside the area shows "This site is outside the offline map". When a region has a newer version, the app offers to update the area, and asks first.

**To check before building it:** a source of OpenStreetMap data in PMTiles form that a GitHub workflow may use, and its license terms.

## 8. Adding sites and changing trips

### 8.1 Start a new trip

A user can start a trip from anywhere: GPS is not needed, and the user need not be at the place.

1. "My trips" → **Add trip** → **Start a new trip**.
2. A short form:
    - **Title** (required), for example "Lisbon, spring 2027".
    - **Place:** a city, picked from the search (section 8.4), for example "Lisbon, Portugal". It sets where the map opens and the trip's time zone, which opening hours use.
    - **Dates** (optional), shown as the subtitle.
    - **Starting legends** (optional, suggested and editable): "Day", with one entry per day if a number of days was given ("Day 1", "Day 2", …, never dates; section 10), each with its own color; "Category", empty, filled as sites are added; or none.
3. **Create.** The app gives the trip its own permanent `uid` (section 10), adds it to "My trips" as a local trip, and opens the map at the place, with the hint "Long press on the map, or search, to add your first site".
4. From there it works like any trip: add sites (section 8.2), share it with a group (section 9), download an offline area (section 7.4).

### 8.2 Add site

- **Choose the place:** search for a place or address (section 8.4), long press on the map, or use the current location.
- **Fill a short form:** name, icon, description, link, opening hours, and the legend entries. A new entry or legend can be added from the same form (section 5.3). The address is filled in from the position.
- **Checked before saving:** the whole trip with the new or changed site is checked (section 10.2). An Error keeps the change from being saved; a question waits for the user's answer; the report says what to fix.

### 8.3 Local sites

- A site added in the app is stored on that phone only. The map shows the trip's sites and the user's local sites together.
- The user can add, change, and remove any site on their phone, including the trip's own sites (goal 7). A changed or removed trip site is marked, and "Undo my change" restores the downloaded version.
- Local sites survive closing the app and app updates. They are kept in backups (section 3.3) and can be saved with the trip (section 3.4). Clearing the browser's data, or opening the app in another browser, loses them.

### 8.4 Search

Search has two uses, and one shared search behind them:

- **Finding a place to walk to** (release B, plan PR 39): the Search button, then Navigate on the result. It saves nothing.
- **Finding a place to add as a site** (part A2, plan PR 19): "Add site", then the site form, filled in from the result.

Both call the same search code, so it is written and tested once (the owner's decision). It looks in three places:

| | A position | Search my trip | Search OpenStreetMap |
| --- | --- | --- | --- |
| Finds | Latitude and longitude typed as two numbers: "32.08530, 34.78180" or "32.08530 34.78180" | Sites, entries, and addresses in the trip, local sites included | Any place, street, or address: "Sagrada Família", "pharmacy", "Carrer de Mallorca 401" |
| Offline | Yes | Yes | No |
| Service | None: the app reads the numbers itself | None: nothing is sent | OpenStreetMap's search service, Nominatim |

Only decimal degrees are read; degrees and minutes (32°05'07"N) are not, for now. A latitude outside −90 to 90, or a longitude outside −180 to 180, is not a position.

**Adding a site from a search**

1. "Add site" opens the form with a field "Search a place or address". The user types and taps Search.
2. Results show name, address, type of place, and distance; results near the visible map come first.
3. Tapping a result moves the map there, with a temporary pin. "Use this place" fills the form: name, address, position, and, where OpenStreetMap has them, website and opening hours. The app suggests an icon from the type of place.
4. The user checks the details, picks the legend entries, and saves. The site becomes a local site (section 8.3).

If nothing is found, the user can still long press on the map or use the current location.

**Searching from the map** (release B). The "Search" button opens a field over the map. A typed position comes first, then results from the trip; a "Search OpenStreetMap" line searches more widely. A trip site opens its card. A position or an OpenStreetMap place shows a temporary grey pin with a small card: the name and address (for a position, its numbers), "Navigate" (section 7.1), and "Copy". "Add to trip" joins the card in part A2.

**Rules for OpenStreetMap's search service** (its usage policy):

- **No search on every letter:** the user taps Search. The free service forbids search-as-you-type.
- **At most one search per second.** With no server, the app cannot count across phones, so each phone waits at least one second between searches and keeps recent results, so a repeated search is not sent again. With light use the total stays far below the limit.
- **The app identifies itself,** sending its own address, so the service can contact the app owner.
- **Credit:** results show "Search by OpenStreetMap".
- **Larger use** would need another search provider.

**Data taken from OpenStreetMap.** Fields filled from it are marked "from OpenStreetMap" in the form, and the user can change them; descriptions are always written by the user. Simple opening hours are converted to the app's format (section 10); complex ones are shown for the user to enter by hand. A site added this way carries the OpenStreetMap credit (section 14.1).

**Privacy.** Only the search words and the visible map area are sent to the search service (section 14.2).

### 8.5 Public trips change only through maintainers

The app sends nothing to the public trips. There is no "request to add my changes" or "request to add this trip": no requests to send, track, or merge, and nothing for the app owner to answer inside the app.

- **Only maintainers change public trips,** by pull request to the Trips repository, with the automatic checks and the app owner's review and merge (section 12.1; later the maintainer app, section 12.6). A maintainer works with an AI agent and the skill `updating-trips`.
- **A user with a trip or a fix to suggest** sends it to a maintainer outside the app (section 3.4, row 10). The maintainer decides.
- **A problem in a public trip,** such as a closed restaurant, goes to the app owner with "Report this trip" (section 13.5).
- **What a group makes stays in the group** (section 9): the app cannot send a group trip to the public trips, and a member should not send one to a maintainer without the group's agreement (section 15, question 2).

### 8.6 AI-aided trip generation

**Not designed yet.** The goal: any AI tool or chat plans a trip for the app with the user, who needs no technical knowledge, and the trip opens in the app through "Add local trip" or "Paste trip" (section 3.4). Everything about it, including the trip guide for AIs, the trip-author skill, and example trips, will be designed here from scratch, then built in one step in release E (section 13.3; section 15, question 4).

What already exists is not part of this design: the trip schema, the rule that positions come from OpenStreetMap, and the coordinates check (section 10.1).

**Ideas to start the design from** (not decisions; nothing is built from them):

- **Any AI, one public address.** Everything an AI needs (a short "read me first" page, the trip rules in plain words, the schema, the icon list, example trips, the checker) is public at one address, for example `https://projects-rs.github.io/trip-map/ai/`. Plain files, not web pages, so AIs read them best, with a short entry page, because AIs sometimes read only part of a long page. A fixed folder per format version, so old instructions keep working (section 11.1).
- **The AI does the work; the user only answers.** The first instruction to the AI: ask where, when, and what the user likes (and how to group the sites), then build the trip, run the checker, fix every error, and give the user the finished file.
- **In the app:** "Copy request for AI" copies one line with the address, for any AI chat; "Copy full instructions" copies the instructions as text, for an AI that cannot open web addresses. When the app finds a problem in a pasted trip, it offers a ready "please fix" text to paste back to the AI.
- **Without the app yet:** the toolkit's page starts with a part for people: the request to copy and a link to get the app.
- **The rules for agents** are every trip rule of this document: entry colors (section 5.1), icon IDs (section 5.4), card details written in the agent's own words (sections 6 and 14.1), positions looked up, never from memory (section 10.1), opening hours (section 10), the `uid` kept (section 10), copyright and credits (section 10), and no personal data (section 14.2). They are written once, in the trip guide and the schema; a skill (`skills/trip-author/`) points to them and never keeps its own copy.
- **Finding the toolkit:** `llms.txt`, `robots.txt`, `sitemap.xml`, a real HTML page with a clear title, and the repository's description and topics. The "Copy request for AI" line stays the reliable way.
- **Checking what the AI made:** an AI can get positions, addresses, and hours wrong, so every AI-made site is marked "not yet verified" until the user checks it (by dragging the pin or searching the address).
- **No built-in AI** in this version: someone would pay for every request, which conflicts with goal 15.

**Decided by the owner** (to build in step 15):

- **Richer descriptions.** The trip guide asks the AI for more than one line per site: why it is worth a visit, what to see, how long to plan, and a tip. Always in the AI's own words (section 14.1).
- **What visitors think, in the AI's own words.** A description may say, for example, "Very popular with locals; book ahead at weekends" or "Highly recommended by visitors", never naming a review site as the source. No star numbers, review quotes, or reviewers' names. Only a claim checked when the trip is written; an AI's memory can be old or wrong, so an unchecked claim is left out, and the maintainer's review catches a doubtful one.
- **The author's rating.** Each site may carry the trip author's own rating, for example 1 to 5 stars for how much it is worth a visit, written by the AI or the person making the trip (section 6, item 10). It needs a new optional field in the trip format, a minor version (section 11.1); its name and scale are decided with this design.
- **Google's and Tripadvisor's ratings are never copied** into a trip, not even one number with credit: their terms forbid storing them (section 14.1). The card links to Google Maps' own page instead (section 6, item 11).

## 9. Group trips (release C)

A group trip is **one trip that a few people travelling together share on their phones**, for example four friends in Barcelona. Everyone sees the same map, sites, and legends. When one person adds something, the others see it within a second or two.

**Why.** People on a trip plan together and change plans on the way. Without a shared trip, each person's copy drifts apart ("where is that restaurant Noa found?").

| What the group can do | Example |
| --- | --- |
| Start from any trip | A public trip, a file from an AI, or a trip built in the app, even an empty one (section 9.2) |
| Add private places | The apartment, a friend's home, the car park: seen only by the group |
| Change the trip together | Every site added, changed, or removed reaches the others by itself (section 9.4) |
| Show where I am | One tap shows my current position to the group, once, never tracked (section 9.4) |
| Navigate | Everyone navigates to the same sites (section 7) |

**Principles**

- **A small group** of people who know each other: about 8 at most (a recommendation; the app does not count members), for the length of one trip. Afterwards each member keeps the trip.
- **One way of sharing: Firebase,** a database run by Google. Every member's app reads and writes the group's data by itself (section 9.5). Users never see Firebase: they tap Start, Invite, and Join, with no account, sign-in, or settings.
- **Membership is having the group key.** Only apps holding it can read the group's data. The app keeps **no member list, no member IDs, and no names**.
- **What the group makes stays in the group.** The app cannot send any trip to the public trips, also after leaving the group (section 8.5). How a group could offer its trip to a maintainer is open (section 15, question 2).
- **Joining is simple:** scan a QR code on a member's phone, or open an invite link, and tap Join. No WhatsApp group is needed.
- **A device can be a phone or a laptop.** To plan on a laptop and use the trip on the phone, start a group on the laptop and join it from the phone (section 4.3).

Until release C, people pass trips as files (section 3.4).

### 9.1 What a group trip stores

On each member's phone, in the app's own database (separate from trip files):

| Item | Example | Leaves the phone? |
| --- | --- | --- |
| The group's name | "Barcelona Dec 2026" | Inside invites, and locked in Firebase |
| The trip | The trip, with every site the group added | Site by site, locked, in Firebase (section 9.5). Who changed a site is not stored |
| The group ID | A long random code | Inside invites; it names the group's space in Firebase |
| The group key, and the write token made from it | (hidden) | Only inside the locked answer to an approved invite (section 9.3); the key never goes to Firebase. The browser keeps it so it can be used but not read out of the app |
| The manager token, on the manager's phone only | (hidden) | Never. Only its fingerprint is in Firebase |
| The group's offline area | A rectangle: four numbers | Locked in Firebase, so every member can download the same offline map (section 7.4) |

Not stored anywhere: members, member IDs, names, phone numbers, e-mail addresses, or other contact details. "Save trip to phone" and feedback never read the group key, write token, or group ID.

### 9.2 Starting a group trip

**A group always starts with a trip,** chosen in the first step. "Start a group" is on a trip in "My trips", or in More → Group, which first asks "Choose the trip": one already in "My trips", or one brought in now from the trip list, a file, pasted text, or a new trip (section 3.4). A trip brought in is also added to "My trips".

```mermaid
flowchart TD
    A[Tap Start a group] --> B[Choose the trip]
    B --> C[The app checks the trip]
    C --> D[Name the group]
    D --> E[The app makes the group key and uploads the trip, locked]
    E --> F[Your group is ready: invite the others]
```

1. **For a trip already in "My trips",** the app asks: "Turn *Barcelona* into a group trip? Everything in it will be shared with the group, including the sites you added." with **"Use a copy for the group" (recommended)**, **"Use this trip"**, and **Cancel**. "Use a copy" starts the group with a copy (section 3.4, row 17), so the user's own trip stays as it is.
2. **The trip is checked** (section 10.2), whatever its source; a trip that fails cannot start a group, and the app says why.
3. The app suggests the trip's title as the group's name. Before creating the group, it warns "Everything in this trip will be shared with the group, including the sites you added", with the personal-data check's findings (section 14.2).
4. The app makes the group key, a long random group ID, and the write token, creates the group's space in Firebase, and uploads the trip in one batch, one locked entry per site (section 9.5). If the phone is offline, the upload waits and is sent when the internet is back.
5. **"Invite now"** (section 9.3).

**Rules**

- A trip can have only one group on each phone.
- **The member who starts the group is its manager.** The manager's only extra right is **"Delete the group"** from Firebase; in everything else all members are equal. The manager's app makes a **manager token** when it creates the group: a long random secret kept only on its phone, with only a fingerprint in Firebase (section 9.5).

### 9.3 Inviting and joining

Any member can invite, at any time, in two ways. Both work the same: **the invite holds only a long random, one-use code**, valid for 15 minutes; the person joining types their first and family name; **the inviter approves**; only then does the inviter's app send the group's details through Firebase, locked so that only the new member's app can open them. Since the app keeps no member list, it does not matter who invites, how many at once, or in which order people join.

| Way | When | Valid |
| --- | --- | --- |
| **In person, with a QR code (recommended)** | The members are together | 15 minutes, once, shown only while the screen is open |
| **An invite link** | Someone not there in person; sent any way (WhatsApp, e-mail, a text message) | 15 minutes, once |

An invite holds no group name, group ID, key, or name of the person invited, and never the trip. So a photo of the QR code, or a link that is forwarded or found later in a chat backup, cannot let anyone in by itself. The key never appears in a QR code, a chat, a chat backup, or the browser's history.

```mermaid
flowchart TD
    A[The inviter shows a QR code or sends a link] --> B[The invited person opens it and types their name]
    B --> C[Their app sends a join request, locked]
    C --> D{The inviter approves?}
    D -->|Approve| E[The new member gets the group's details, locked for their app only]
    E --> F[The trip appears on the new member's phone]
    D -->|Reject| G[The request is deleted]
    D -->|No answer in 15 minutes| H[The invite expires]
```

**Step by step**

1. **The inviter taps "Invite"** → "Show QR code" or "Send invite link". The app makes the one-use code and a waiting place for it in Firebase. A QR code comes with the warning "Show this only to the person joining". For a link, the app may ask for a label for the inviter's own use ("Tamar"), kept only on the inviter's phone.
2. **The invited person opens it:** "Join with QR code" in the app (the app's own scanner; the camera is used only to scan, and no picture is kept), or the link (on Android, tapping opens the app; on iPhone: Copy, then "Paste invite" in the app). If they have no app yet, the inviter's screen first shows a "Get the app" QR code with only the app's address.
3. **They type their first name and family name** (both required). Their app sends a join request through Firebase: the name, locked so only the inviter's app can read it, and a one-time public key made for this request. Their screen shows "Waiting for approval…".
4. **The inviter's app shows the request:** "Your invite **Tamar** was used by **Tamar Levi**. Approve?", with the warning "Tamar Levi will see the whole trip and future changes. Approve only if you know them." (section 14.2). In person, the inviter checks it is the person in front of them. The inviter's app keeps a "Waiting for Tamar…" screen open; if it was closed, the request shows when it opens, within the 15 minutes. Both phones need the internet at that moment.
5. **Approve:** the inviter's app locks the group's name, ID, key, and write token with the requester's public key, and sends them through Firebase. The new member's app unlocks them, joins, and reads the whole trip from Firebase.
6. **Reject, or no answer in 15 minutes:** the request is deleted, and the person sees "Your request was not approved" or "This invite has expired". Nothing about them is kept, on any phone.

**Rules**

- **One use.** If someone else used the invite first, the right person sees "This invite was already used", so a mistake shows up within minutes: the inviter rejects the wrong request, or, if it was approved, the manager renews the group key (section 9.6).
- **The typed name** is shown only on the inviter's approval screen. It is locked in Firebase and deleted with the request; it never becomes a member list.
- **The QR code** is made and read without any outside service: a small open-source library makes it (for example *qrcode-generator*, MIT); the browser's barcode reader scans it where there is one (Android), or a small open-source library (for example *jsQR*, Apache 2.0) on iPhone. Both are packed into the app and listed in the notices (section 14.1). The app asks for the camera the first time someone scans.

**After joining**, the new member has the whole trip, with everything the group added. If the group chose an offline area, the app offers "Download the group's offline map: Barcelona centre, 12.4 km², 38 MB. Wi-Fi recommended." The map comes from the region catalog (section 7.4), not from Firebase. Nobody else needs to do anything; someone who joins late gets an invite like everyone else.

### 9.4 Sharing in the group

**Everything is shared automatically.** There is no Share button: every site or legend entry a member adds, changes, or removes reaches the others by itself, within about a second when their app is open, or the next time they open it. It reaches only the group: never the public trips or GitHub.

```mermaid
flowchart TD
    A[A member adds, changes, or removes a site] --> B[The app checks for private information]
    B --> C[The app locks the site and sends it, with the version it started from]
    C --> D{Still at that version on the server?}
    D -->|Yes| E[The server saves it as the next version]
    D -->|No| F[The member is asked: keep theirs, keep mine, or see both]
    E --> G[Every member's app receives it within about a second]
```

1. The member's change is saved in the trip on their phone.
2. The app runs the privacy checks (section 10.2), locks the changed site with the group key, and writes it to the group's space in Firebase (section 9.5).
3. Every other member's app receives it, unlocks it, merges it into its copy, and shows, for example, "1 new site: Café Jansen". Who made the change is not stored.

**Merging rules**

- **The server keeps the one true copy, in its order.** Each site is its own entry in Firebase, under the site's ID (there are no user IDs). The server stamps every change with its own time; the phones' clocks never count, so a wrong clock cannot make an older change win.
- **A version check, so nothing is lost silently.** Each site's entry has a version number, raised by one on every change. A phone may save a change only if the site is still at the version it started from: Firebase's security rules check this on the server ("compare and swap"), reading only the version, never the locked site. Otherwise the save is refused and the member is asked; the choice is saved as the next version. A change made offline is checked the same way when the phone is back.
- **A removed site's entry is deleted** on the server, and Firebase tells every phone (one that was offline, when it next opens). A later change to it is refused, because it has no version to start from, and the member is asked whether to restore it. A new site is sent as version 0, so the server tells it apart from a change to a removed one.
- **Site IDs.** A site found by search gets its OpenStreetMap ID, so two members adding the same place get the same ID; otherwise an ID made from the name and a short random part (section 10).
- **A new or changed legend entry** is offered to each member, who takes it or skips it; skipped, its sites appear under "Other".
- **"Group only"** (`groupOnly`, section 10) marks a site such as the group's apartment. Since the app sends nothing to the public trips, it is an extra safeguard: the checker refuses such a site in a public trip.

**When several members change things**

| Scenario | What happens | What the members see |
| --- | --- | --- |
| Two members change or add **different sites** | Each site has its own entry and version, so both saves are accepted | Both changes, on every phone |
| Two members change **the same site** | The first save becomes the next version; the second starts from the older one, so it is refused | The second is asked: **"Tamar changed Café Jansen meanwhile. Keep hers, keep yours, or see both?"** |
| One **removes** a site while another **changes** it | Whichever reaches the server first lands; the other is refused | The second is asked: **"Tamar removed Café Jansen meanwhile. Restore it with your change, or let it go?"** (or **"Daniel changed it meanwhile. Remove it anyway?"**) |
| Two members **remove** the same site | The second finds nothing to remove | Nobody is asked |
| A member is **offline**, even for days | Changes wait on the phone with the version they started from, and are checked as above when sent; the phone receives everything it missed, removals included | Asked only about a site someone else changed or removed meanwhile |
| Two members add **the same place by search** | Same OpenStreetMap ID: the second add is a change to the first | One site; the second is asked only if the details differ |
| Two members add **the same place by hand** | Two IDs; the app notices a similar name within about 30 m | **"Looks like the same place: Café Jansen. Merge or keep both?"** "Merge" keeps the newer details under one ID |

To prove when group trips are built: that Firebase reports deletions to a phone that was offline for a long time. It does by design; a test proves it.

#### "Share my location"

Shown only in a group trip, and it reaches only the group.

1. The user taps "Share my location". The app shows the current position on the map, "This shows where you are now", and asks to confirm. The confirmation warns before anything leaves the phone (section 14.2), and notices when the position is near a "Group only" site such as the apartment: sharing from a private place shows the group where it is.
2. The app locks the position (with its time and accuracy, nothing else) and writes it to the group's space in Firebase. Every open app shows a temporary pin within about a second, labeled with the time ("Shared location, 14:05").
3. **After 15 minutes** every app removes the pin by itself, and Firebase deletes the entry soon after (section 9.5).

It is one position at one moment, only when the user taps and confirms: never automatic, repeated, or live tracking. A location is never part of the trip: it is kept in a separate list in the group's space, and never in a trip file, local changes, "Save trip to phone", or feedback. A member who receives it can choose "Add as site".

### 9.5 How group trips work with Firebase

Firebase does the hard parts of sharing: safe updates when several phones write at once, passing every change to every open app within a second, keeping offline changes until the phone is back, and deleting old data by date. The app signs in to it anonymously by itself; users need no account.

#### One-time setup by the app owner

Done once, before group trips are built, with the app's own Google account (a dedicated address with two-step sign-in), about 30 minutes, recorded in section 12.5 when done. Every group of every user lives in this one project. Claude never gets access to it.

| Step | What it is |
| --- | --- |
| Create the Firebase project | On the free plan ("Spark"): no credit card |
| Add a web app | Gives the app its settings; its key is restricted to `projects-rs.github.io` |
| Turn on anonymous sign-in | Each phone gets a random hidden number; nobody signs in to Google, so no consent screen is needed |
| Create the database (Firestore) | Where groups are stored |
| Set the security rules | Who may read and write what (below) |
| Set automatic deletion | Locations after 15 minutes; a group 30 days after its last change |
| Turn on App Check | Helps ensure only the real app talks to the project; before opening to the public |

#### What Firebase holds

```
groups/{group ID}                  the group: the check for its write token, and when it was last changed
groups/{group ID}/sites/trip       the trip itself: its title, legends, legend entries, offline area
groups/{group ID}/sites/{site ID}  one entry per site: the locked site and its version
groups/{group ID}/locations/{ID}   a shared location, locked: hidden by the apps after 15 minutes, then deleted
invites/{invite code}              one invite's waiting place: the locked join request and the inviter's locked answer;
                                   deleted after 15 minutes
```

- **The group ID** is a long random code, known only to members' apps. Each group lives under its own ID, so groups never mix.
- **Every site is locked with the group key:** the site as JSON, compressed, locked and sealed with AES-GCM (a fresh random number for each write), then turned into letters and digits (Base64), starting with `TM1.` for the format's version. Google stores it but cannot read it. Only the version number is kept unlocked beside it, for the version check (section 9.4).
- **Never in Firebase:** the group key, names, phone numbers, e-mail addresses, or anything readable about the trip.
- **Each phone keeps its own full copy** of the trip, as an ordinary trip file (section 10). It is the copy the member uses, also offline. Firebase is only the meeting point.
- **Offline:** Firebase's own library keeps the phone's changes, including the first upload, and sends them when the internet is back.

#### Security rules

- A group can be read or written only by an app that knows its ID. Listing or searching groups is not allowed.
- **Writing needs the write token,** made from the group key; an app that learned only the ID cannot change a group.
- **Deleting the group needs the manager token.** Firebase stores only its fingerprint (a one-way hash), so no one who reads the group, not even a member, can learn the token. The manager's app presents the token and the rules check it.
- A save is accepted only at the version it started from (section 9.4).
- An invite's waiting place accepts **one** join request, only before it expires; only the app that created it can write the answer.
- Every entry must have the expected shape and size; anything else is refused.
- **One group must not use up the shared daily limits** (section 14.3): before opening to the public, the rules limit how often one group can write (for example one write per site every few seconds, and a daily number per group), and the app never writes the same entry more than once in a short time.
- The rules are reviewed in the security review before group trips are released (section 14.3).

#### Deleting

| What | When |
| --- | --- |
| Invite waiting places, with any join request and typed name | Automatically, 15 minutes after the invite was made |
| Locations | Each app hides the pin after 15 minutes; Firebase's automatic deletion removes the entry, usually within a day. Until then it stays locked and unseen |
| The whole group | When the **manager** taps "Delete the group" |
| A safety net | Automatically, 30 days after the group's last change |

After deletion, each member keeps their copy of the trip as a local trip.

#### Free plan limits

As checked on 2026-11-23, the free plan allows about 50,000 reads and 20,000 writes a day, and 1 GB of stored data, for the whole app (to check again before release C). A group of four on a busy day uses a few hundred reads and writes, so about 100 busy groups fit in one day. When a limit is reached, sharing stops for the rest of the day: the app shows "Group sharing has paused" and offers "Save trip to phone"; every phone keeps its copy and its changes, which are sent once sharing works again. A paid plan, priced per 100,000 operations, can be chosen if the app grows.

#### Privacy and limits

- Google stores the group's entries but cannot read them. It sees when phones connect, from which internet address, and each phone's random number; no names, phone numbers, or e-mail addresses.
- Firebase is one service shared by all groups. If it is down, members can pass the trip as a file.
- A member whose app is closed sees a shared location only on opening the app, within its 15 minutes: a closed web app cannot show notifications.
- Firebase runs under Google's terms, checked before group trips are built.
- How group trips are tested is in section 13.4.

### 9.6 Leaving, a new phone, and after the trip

- **Leaving:** "Leave group" removes the group, its key, and its ID from that phone. The trip stays as a local trip, marked as a former group trip.
- **"Renew the group key"** (section 14.3, threat row 5). Leaving relies on the person's own phone: someone who left, kept an old backup, or lost an unlocked phone may still hold the key, and could read the trip and every shared location unnoticed. So after someone leaves, is approved by mistake, or loses a phone, the manager taps "Renew the group key". Each member's open app answers with a one-time public key; the manager's app makes a new key, write token, and ID, locks the new key separately for each of those apps, sends it through Firebase, and re-locks the trip under the new ID. The old ID and its data are deleted, and the old key opens nothing new. A member whose app was not open gets a fresh invite.
- **A new phone:** a fresh invite from any member; the app reads the trip from Firebase.
- **After the trip:** the manager taps **"Delete the group"** and confirms ("This removes the group and all its content for everyone. Each member keeps the trip on their own phone."). The app deletes the group's sites, locations, and pending invites from Firebase. The other members' apps show "The group was deleted by its manager. Your copy of the trip is kept.", and keep the trip as a local trip, marked as a former group trip.
- **The manager token** is kept in the app's storage, with the protections of section 3.3, and in the user's backup file. After a reinstall, restoring the backup brings the manager's right back.
- **"Hand over manager":** in person, the manager's app shows a QR code with a one-use code; the other member scans it and the manager approves, as for an invite. The new manager's app makes a new token and replaces the fingerprint in Firebase; the old token stops working.
- **A lost manager token** (lost phone, no backup): nobody can delete the group; Firebase deletes it 30 days after its last change.

## 10. Trip file format

One JSON file per trip. Its exact rules, kept forever, are the schema `schema/trip-3.2.json`; the app's types are in `src/format/trip.ts`. The current format is **3.2**.

```json
{
  "formatVersion": "3.2",
  "iconSetVersion": "1.0",
  "revision": 7,
  "uid": "6f1c2a9e-4b7d-4e21-9a3f-2c8d5e7b1a40",
  "id": "barcelona-2026",
  "title": "Barcelona Trip",
  "subtitle": "Gaudí and the old town",
  "place": { "country": "ES", "city": "Barcelona", "timezone": "Europe/Madrid" },
  "created": "2026-11-20T09:00:00Z",
  "changed": "2026-12-02T18:30:00Z",
  "copyright": "© 2026 The Trip Map authors",
  "license": "CC-BY-4.0",
  "credits": ["The Trip Map authors"],
  "start": { "lat": 41.3905, "lng": 2.1735, "zoom": 14 },
  "sites": [
    {
      "id": "sagrada",
      "name": "Sagrada Família",
      "lat": 41.4036,
      "lng": 2.1744,
      "icon": "architecture",
      "address": "Carrer de Mallorca 401, 08013 Barcelona",
      "desc": "Book ahead; tower included.",
      "url": "https://sagradafamilia.org",
      "phone": "+34 900 000 000",
      "whatsapp": "+34 600 000 000",
      "hours": {
        "mon": "09:00-18:00", "tue": "09:00-18:00", "wed": "09:00-18:00",
        "thu": "09:00-18:00", "fri": "09:00-18:00", "sat": "09:00-18:00",
        "sun": "10:30-18:00",
        "closedDates": ["2026-12-25"]
      }
    }
  ],
  "legends": [
    {
      "id": "category",
      "name": "Category",
      "entries": [
        { "id": "arch", "name": "Architecture", "color": "#7F77DD", "sites": ["sagrada"] }
      ]
    },
    {
      "id": "day",
      "name": "Day",
      "entries": [
        { "id": "day-1", "name": "Day 1", "color": "#E8590C", "sites": ["sagrada"] }
      ]
    }
  ]
}
```

**The fields**

| Field | Meaning |
| --- | --- |
| `formatVersion`, `iconSetVersion`, `revision` | The versions of section 11 |
| `uid` | The trip's permanent identity: a random UUID made once, when the trip is created, never changed, even when the trip is renamed or published. Two trips never share one. In the Trips repository, the maintainer's tool makes it, and the check refuses one already published or one that changed (section 12.1) |
| `id` | A readable short name, unique, lowercase, no spaces. Not used to recognize the trip: two people can choose the same name (section 12.1) |
| `title`, `subtitle` | Shown at the top of the map |
| `place` | Where the trip is: `country`, the ISO 3166 two-letter code (`"ES"`; the app shows its name in the user's language); `city` (optional); `timezone`, the IANA time zone (`"Europe/Madrid"`) in which open or closed is worked out. The trip list is sorted by country and city |
| `created`, `changed` | When the trip was first made, and when its content last changed; optional, in UTC (`"2026-12-02T18:30:00Z"`) |
| `copyright`, `license`, `credits` | See "Copyright and credits" below |
| `start` | Where the map opens, and its zoom |
| `sites` | The sites; each has an `id`, `name`, `lat`, `lng`, and `icon`, and the optional fields below |
| `legends` | The legends; each has an `id`, a `name`, and `entries`. Each entry has an `id`, a `name`, a `color` (`#RRGGBB`), and the IDs of its `sites`. Sites have no color of their own |

**A site's optional fields**

| Field | Meaning |
| --- | --- |
| `address` | The street address. Empty: the card shows `lat, lng` |
| `desc` | A free-text description |
| `note` | A note on the site by the trip's users, such as "Tickets for 10:00 are in the shared folder"; shown on the card (section 6). In a group trip every member sees it. Private: it stays on the phone and in a group, never in `trip-db`. Refused in a public trip (rule I11), and left out when a trip is saved to send (section 3.4). Written in the trip's JSON (format 3.1); in the app from step 5 |
| `url` | The site's webpage |
| `phone` | **A public place's** phone number (a restaurant, a museum, a hotel), with digits, spaces, dashes, brackets, and a leading `+` (`"+34 900 000 000"`). The card's **Call** button opens the dialer with it; the app calls no one itself |
| `whatsapp` | **A public place's** WhatsApp number, in international form with its country code and a leading `+` (`"+34 600 000 000"`), often not its `phone`. The card's **WhatsApp** button opens a chat with it (format 3.2) |
| `email` | **A public place's** e-mail address. Plain address characters only (letters, digits, `.`, `_`, `+`, `-`, `@`, and a domain), so it carries no extras such as `?cc=me@evil.com`. The card's **E-mail** button opens the mail app with it |
| `hours` | Opening hours. A day left out is closed. Two periods: `"09:00-13:00, 16:00-20:00"`. A period ending earlier than it starts runs past midnight: `"19:00-02:00"` on Friday means open until 02:00 on Saturday. `closedDates` lists single closed days. `"always"` marks a site that never closes (the card shows "Always open"). No `hours`: the hours are unknown, and the card shows none |
| `verified` | `false` marks a site made by AI and not yet checked; the card shows "not yet verified" (section 8.6). Left out, the site counts as checked |
| `source` | `"osm"` marks a site whose details came from OpenStreetMap; the card shows its credit (sections 8.4, 14.1) |
| `changed` | When the site was last added or changed, in UTC |
| `groupOnly` | `true`: seen only by the group, such as the apartment. Refused in a public trip (rule I11) |

A "Home / accommodation" site marks where the user stays, such as a hotel, so it may have a public `phone` and `email` too.

**Group trips** (section 9) add `offlineArea` on the trip, the group's offline rectangle: `{ "south": 41.37, "west": 2.14, "north": 41.42, "east": 2.20 }` (section 7.4). None of the fields names a person. A removed site is simply gone from `sites`: a file never keeps notes of what was removed.

**Site IDs** for sites added on a phone or by an AI: a site found through OpenStreetMap's search gets an ID built from its OpenStreetMap number (`osm-n123456789`), so two people adding the same place get the same ID. Any other new site gets an ID from its name and a short random part (`cafe-jansen-7k2m`), so two places with the same name never share one.

**Order.** The order of an entry's sites is its display order; in a Day legend, the visiting order.

**No dates of travel.** The format has no field for when a trip happens, because a trip's dates tell others when a home is empty (section 14.2). A Day legend's entries are "Day 1", "Day 2", never dates, and the checker asks about dates written in a trip's texts (rule P7).

**Limits,** so a file cannot freeze the phone:

| Item | At most |
| --- | --- |
| Sites | 500 |
| Legends | 20 |
| Entries in a legend | 50 |
| Any list | 500 items (checking a far longer list item by item could freeze the phone) |
| A name or title | 100 characters |
| An address | 200 characters |
| A description or a link | 2,000 characters |
| The file | 0.5 MB (about ten times a real trip; the biggest honest one is about 470 KB) |
| Nesting | 12 levels (a trip needs 6, so 6 are left for later versions; a test file nested 100,000 levels deep filled the memory) |

**Copyright and credits.** A JSON file cannot carry a comment like a code file's notice (section 14.1), so they are fields of the trip:

- `copyright` is the notice as shown, for example `"© 2026 The Trip Map authors"`; for trips in the Trips repository today it is always "The Trip Map authors".
- `license` is the license's SPDX code: today always `"CC-BY-4.0"`; a trip built mostly from OpenStreetMap data may need `"ODbL-1.0"` (section 14.1).
- `credits` lists who made the trip, including people whose suggestions a maintainer added, named as they chose, or "anonymous".
- All three are optional in a local trip. A maintainer or an AI agent fills them in for a public trip, and the checker refuses a public trip without `copyright` and `license` (rule I10). The app shows them on the trip's info screen.

**Fixed in every 3.x version.** The app's code relies on this shape (for example, to name the site or entry a problem is about), so these hold for every 3.x version and change only with a new major format (section 11.1):

1. `sites` and `legends` are top-level lists of the trip.
2. The names `sites`, `legends`, `entries`, `name`, and `id` never change.
3. A legend's entries may mean anything: days, routes, favourites, cities, kinds. A new way of grouping sites is a new **legend**, never a new kind of list.
4. Entries exist only inside legends (`legends[].entries[]`), and list their sites by `id`.
5. Lists stay lists `[ ]`, never objects keyed by ID (`"sites": { "sagrada": … }`): an entry's order is its display order, and a place in the file is written with numbers (`/sites/3`).
6. `name` is always plain text. A name in another language comes as a new, separate field.
7. Every site, legend, and entry has an `id`, unique in its list and never changed: entries refer to sites by it, and group trips merge by it (section 9.4).
8. Within a major version, fields are only added, and optional: never renamed, removed, or changed in type (section 11.1).
9. A file nests at most 12 levels.

For format 3 (3.0 to 3.2) the schema enforces rules 4, 5, and 6, and that everything has an `id`; the checker enforces unique IDs (rule I6). The others are kept by reviewing every format change.

### 10.1 Trip files written outside the app

A person or an AI can write a trip file outside the app. What helps:

- **The schema,** so editors and AI tools can check a file while writing it.
- **The icon set file,** with each icon's ID, name, and the version that added it (section 5.4).
- **The checker** (section 10.2) and **the coordinates check** (below).

**Positions are looked up, never written from memory.** An agent looks up every site's latitude and longitude in OpenStreetMap, and writes it with at least 5 decimals (about 1 m, so a pin shows no drift). It lists for the owner the sites it could not confirm, to be checked on the ground. The reason: the AI-written Haifa test trip had sites 100 to 200 meters off, written from memory, and the checker sees only a position's form, not whether it is true (rule I4).

- **A lasting place** (a museum, a landmark, a church, a monument, a station, a park) is found by its name and kind. Its position may also come from Wikidata (free of conditions, CC0), when it has at least 5 decimals and lies within 50 meters of the same place in OpenStreetMap. For a large place, an entrance is taken, so navigation leads to a door.
- **A changing place** (a restaurant, a bar, a café, a shop, a club) opens, closes, and moves, and is often missing from OpenStreetMap. It is found only in OpenStreetMap, by its name or its street address, and left out when neither finds the place itself.

**The coordinates check,** `tools/check-coordinates.ts`, looks up every site of a trip in OpenStreetMap's search service:

- by its name in the trip's city; when that is not found or too far and the site has an address, by the address too, taking only the exact building with its house number, never a street alone;
- it reports each site more than 50 meters from what it finds, not found at all, or written with fewer than 5 decimals;
- it follows the service's rules (section 8.4): at most one request a second, identifies itself, and keeps the answers it already got so a place is not asked twice;
- it runs when an agent or a person starts it (the skill `updating-trips` tells the agent to run it with the checker), and in `trip-db`'s check on a pull request, only for the trips the pull request adds or changes, as notes for the owner that never fail the check (section 12.1).

A trip whose positions come from OpenStreetMap carries its credit, "© OpenStreetMap contributors", in `credits`; a trip built mostly from OpenStreetMap's data takes its `license` from section 14.1.

### 10.2 Checking a trip file

One set of rules is used everywhere, so a file accepted in one place is accepted in all. The report lists each problem with its place in the file and a plain explanation, for example: entry "Day 1" lists site "sagarda", which does not exist.

Each rule has a **level**:

- **Error:** the trip is not accepted until the problem is fixed.
- **Ask:** the user confirms before the trip is used.
- **Note:** shown, but does not stop the trip.

Every rule has its own test.

**Contexts.** The checker is told what a trip is checked for, and each rule applies only where it is right. In the code the context is `CheckContext` in `src/format/check-trip.ts`.

| Context | When | Rules that apply only here |
| --- | --- | --- |
| `own` | A trip kept on this phone only ("Add local trip", "Paste trip", a trip from the trip list) | — |
| `group` | A group trip, and every change another member sends (release C) | The privacy rules except P6 (a group trip may keep group-only sites) |
| `public` | A trip for the Trips repository, checked on every pull request and when published (section 12.1) | I10, I11 (no group-only site, no note), the privacy rules |

The user's own trip stays on the phone, so the privacy rules never run for `own`.

**Integrity: the file and its references**

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| I1 | The file is valid JSON, an object, at most 0.5 MB | Error | A cut-off file; a list instead of an object | This file is not a trip: it is not valid JSON. |
| I2 | `formatVersion` is readable: 3.x opens; an older major opens only through a proven conversion, otherwise it is obsolete (section 11.1); a newer major does not open | Error | `"formatVersion": "4.0"` | This trip needs a newer version of the app. |
| I3 | Every required field is present, with the right type (the schema) | Error | A site with no `lat`; `"revision": "7"` | Site "Sagrada Família" has no latitude (`lat`). |
| I4 | Values in range and well formed: coordinates, IDs, colors `#RRGGBB`, dates, hours `09:00-18:00`, the time zone, the country code, `phone` and `email` | Error | `"lat": 141.4`; `"mon": "9-18"`; `"country": "Spain"` | Site "Café X": opening hours on Monday should look like 09:00-18:00. |
| I5 | The limits of section 10 | Error | 600 sites; a 5,000-character description | This trip has 600 sites; the most is 500. |
| I6 | Every ID is unique: sites, legends, entries in a legend | Error | Two sites with `"id": "cafe"` | Two sites have the same ID "cafe". |
| I7 | Every site an entry lists exists | Error | Entry "Day 1" lists "sagarda" | Entry "Day 1" lists site "sagarda", which does not exist. |
| I8 | No site listed twice in the same entry; nothing refers to itself | Error | "sagrada" twice in "Day 1" | Entry "Day 1" lists site "sagrada" twice. |
| I9 | Every icon is in the icon set the trip names | Error | `"icon": "castle-x"` | Site "Castle" uses icon "castle-x", which is not in icon set 1.0. |
| I10 | A public trip has a non-empty `copyright`, and a `license` that is `CC-BY-4.0` or `ODbL-1.0` | Error (public) | No `license`; `"license": "whatever"` | A public trip's license must be CC-BY-4.0 or ODbL-1.0, not "whatever". |
| I11 | No group-only site and no note in a public trip | Error (public) | `"groupOnly": true`; `"note": "Door code 4471"` | Site "Apartment" is for the group only and cannot be public. Site "Apartment" has a note. Notes are private and cannot be in a public trip. |
| I12 | A site in no legend entry; an empty entry; a field the format does not know | Note | `"adress"` (misspelled) | Site "Café X" has a field "adress" that the app does not use. Did you mean "address"? |
| I13 | Every link passes the link check | — | — | The link rules R1 to R6, where each runs, and when it is built: section 14.3.2 |

**Security** (section 14.3). These apply to every text except links (section 14.3.2):

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| S1 | No markup or script in text: `<script`, `<img`, `on…=`, `javascript:` in names, addresses, or descriptions | Error | `"name": "<img src=x onerror=…>"` | Site name contains code-like text, which is not allowed. |
| S2 | No hidden characters: zero-width spaces, right-to-left overrides, control characters. Allowed, because ordinary text needs them: tab and new line, the zero-width joiner (emoji such as 👨‍👩‍👧) and non-joiner (Persian), and the plain left-to-right and right-to-left marks of Hebrew and Arabic | Error | A name that reads differently than it is | Site "Café X" contains hidden characters. |

Even if a rule misses something, the app shows every text as plain text, never as code (section 14.3): the checker is the first wall, plain text the second.

The privacy and security rules read **every text in the file,** including fields the format does not know. Unknown fields stay allowed, so a trip in a newer minor format still opens (rule I12), but nothing hides in them: `"doorCode": "4321"` is asked about like a door code in a description.

**Privacy: a draft, not built.** The privacy rules P1 to P7 are rethought after navigation works (release B), then built in release C, before any trip is shared. Until then the app makes no group or public trip, so nothing needs them.

Private information in a trip is:

- the place of someone's own home. A "Home / accommodation" site marks where the user stays, such as a hotel or a rented apartment: not private, so it keeps its exact position, phone, and e-mail. The checker cannot tell which site is someone's own home; the review before sharing catches it (section 14.2);
- phone numbers, e-mail addresses, and names of private people;
- booking and confirmation codes, ticket numbers, door, key-box, and safe codes, and Wi-Fi passwords;
- payment card numbers, bank details, and passport or identity numbers;
- the dates of a trip (section 10);
- links with personal tokens, such as a link to a personal booking page.

The rules run only for `group` and `public` trips: on the phone, before a trip is shared with the group, with the review of section 14.2; and in `trip-db`'s check on a pull request (`tools/trip-db-tools.ts`), for the trips it adds or changes. GitHub runs P3 to P7 only, because the user's phone, e-mail, and names list never leave the phone.

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| P1 | The user's own phone number, typed in the review before sharing (section 14.2), used for this check only and never kept. Two numbers that both start with a country code (`+` or `00`) are compared whole, so +971 54… is not +972 54…; otherwise by the last 9 digits, so a leading 0, spaces, and dashes do not matter | Error, the same number; Ask, one digit different or missing | "2025550143" when the user typed "+1 202-555-0143" | Site "Apartment" holds your phone number. Remove it. |
| P2 | The user's own e-mail address, typed and used like P1, compared without regard to capitals | Error, the same address; Ask, the same name before the `@` with another domain, or that name alone | "Dana.Levi@Example.com" when the user typed "dana.levi@example.com" | Site "Café X" holds your e-mail address. Remove it. |
| P3 | A card number (13 to 19 digits that pass the card check digit), an IBAN that passes its check digits, or a passport or identity number (a number next to "passport" or "ID") | Error | A 16-digit card number | Site "Hotel" has what looks like a card number. Remove it. |
| P4 | Booking codes, door or key-box codes, Wi-Fi passwords: "code", "PIN", "password", or "wifi" (also in Hebrew, such as "קוד כניסה") next to a number or word. Not "postal code" or "zip code" | Ask | "Door code 4471" | Site "Apartment" may hold a private code. Remove it, or keep it? |
| P5 | Links with personal tokens (`token=`, `booking=`, `ref=`, a long random path) | Ask | `…/reservation?token=8f2…` | Site "Hotel": this link may open your personal booking. |
| P6 | Names of private people: a name on this phone's private names list (the user's own name when joining a group, names of people asking to join, invite labels; kept on this phone only), or two capitalized words after "ask for", "contact", "host", or "call" | Ask (public) | "Ask for Daniel Cohen" | Site "Café X" may name a private person. |
| P7 | Dates or weekdays of travel in a trip's texts: a month or weekday name next to a number, or a date in numbers. Not a weekday or month before a time ("Mon 9:00"), and not `hours`, `closedDates`, `created`, or `changed` | Ask | "Fri Dec 11"; "Dec 10–15"; "11/12" | "Fri 11" may tell others when you travel. Use "Day 1", or remove the date? |

An Error keeps Send off until the text is edited, each finding highlighted. An Ask shows each finding with "Remove" or "Keep, it's public information". Free text can never be checked perfectly: the rules catch the common mistakes, and the person reading every text in the review catches the rest (section 14.2).

#### How the checker is built

The checker is `src/format/check-trip.ts`, with a few helper files in `src/format/`.

- **Plain TypeScript:** it shows nothing, stores nothing, and never uses the network, so the same code runs on the phone and in Node (the tests, `trip-db`'s check).
- **In and out:** it receives the file's text, and returns the trip (when no problem is an Error) and the list of problems. Each problem names its rule, level, place in the file (such as `/sites/3/lat`), and a message in plain words.
- **Who checks which rule:** the rules written in the schema (I3, I4, I5, I8, and link rule R1) are checked by the schema itself, which the build turns into plain JavaScript with Ajv ([CI.md](CI.md), the compile stage); each problem it finds is reworded to name its site or entry. Every other rule is our own code.
- **Early stop:** a file that is not JSON, has a format version the app cannot read, nests deeper than 12 levels, or holds a list longer than 500 items is never a trip: it gets that one problem, and nothing else is checked. The list limit is read from the schema by the build, and checked before the schema runs.
- **One source for the format:** its version is written once, as `FORMAT_VERSION` in `src/format/trip.ts`. The build picks the schema by it, and reads from the same schema the known fields for rule I12.
- **On the phone, in a background thread:** the checker runs in a Web Worker, so the screen never freezes; it shows "Checking the trip…". If no answer comes within **10 seconds**, the app ends the worker, adds nothing, and says: "This file could not be checked: it may be broken. Try another file." The slowest honest trip takes about a tenth of a second, so 10 seconds stops only a broken or crafted file. The security policy allows a worker from the app's own site.

#### When the app checks a trip

- **Whenever a trip is added:** trip list, group, "Add local trip", "Paste trip". A trip that fails is not added; the app shows the report in plain words, and for a trip made by AI, a ready "please fix" text to paste back to the AI.
- **Whenever the user adds, changes, or removes a site:** the whole trip with the change, before it is saved (section 8.2), because a pasted link or text may be harmful, and some rules (I6, I7, I12, the limits) need the whole trip.
- **After each app update:** the trip kept on the phone, because the new version may have new rules. A question or an error shows the same report as for a new trip, and the trip opens only after the user's choice; Close keeps the trip, and the question comes again at the next start. The app knows it was updated by the version kept next to the trip (the one that accepted it); a trip kept with no version, or whose text is no longer JSON, is checked the same way.
- **Not at any other start:** everything kept passed the full check before it was kept, so the app only decodes the saved JSON. Its notes were seen when it was added, so they are never shown again. A trip changed outside the app is covered in section 14.2.
- **Whenever an update arrives:** a trip downloaded again (section 3.4), checked whole before it replaces the user's copy; and every change another member sends (release C), checked in the `group` context before it is applied, because another phone may be faulty or a sender harmful. A change that fails is not applied, and the user is told.

**Outside the app**, with the same rules and no upload: the automatic check on every `trip-db` pull request that adds or changes a trip (goal 10; section 12.1), and the schema in JSON editors and AI tools (section 10.1).

## 11. Versioning

Four separate numbers, each answering its own question:

| Number | Where | Answers | Changes when |
| --- | --- | --- | --- |
| Format version | `formatVersion` in each trip file | Can this app read this file? | The file format changes |
| Icon set version | `icons/icons.json`, and `iconSetVersion` in each trip file | Does this app know every icon this trip uses? | Icons are added or changed |
| Trip revision | `revision` in each trip file | Has this trip's content changed? | A change to a public trip is published |
| App version | `version` in `package.json`; shown in Settings | Which release of the app is this? | Every app release |

### 11.1 Format version

Written `major.minor`, for example `"3.0"`.

- **Major** (3.0 → 4.0): a breaking change, which an app that does not know it would show wrongly or fail on: a field renamed, moved, or removed, or its meaning changed.
- **Minor** (3.0 → 3.1): an addition older apps can safely ignore, such as a new optional field.
- New icons never change the format version; they change the icon set version (section 11.4).

| Trip file compared with the app | Behavior |
| --- | --- |
| Same major, same or older minor | Opens normally |
| Same major, newer minor | Opens; unknown fields are ignored |
| Older major | Opens only through a conversion proven on the real trips; otherwise the trip is obsolete (below) |
| Newer major | Does not open: "This trip needs a newer version of the app", with an Update button |

**When the format changes.** Old trips must never be damaged, and an automatic conversion cannot be proven safe in advance. So:

1. **Additions, not breaking changes.** The format changes only when a feature needs it, and a new need is met with a new **optional field** (a minor version). Older trips keep opening, with nothing converted. This is how `phone` and `email` were added.
2. **A breaking change only when there is no other way.** Its conversion is written then, and **tested on the real trips**: every public trip in `trip-db`, and real samples of local and group trips, compared before and after.
3. **Public trips are converted on GitHub,** once, in a `trip-db` pull request the owner reviews; phones then download the new version.
4. **Trips that live only on a phone** (local and group trips) are converted by the app when opened, if the conversion was proven; the original is kept until the converted trip passes the checker and is saved. If the conversion cannot be made reliable, the old format becomes obsolete: the app does not open such a trip, and says "This trip was made for an older version of ZiziTripo and can't be opened any more. Download it again from the trip list, or open a backup file." The file stays on the phone, untouched.

Format 3 is the first major version in use, so no conversion exists yet. A conversion is one small step from one major to the next (`src/format/convert/3-to-4.ts`), kept with the old version's schema and its tests: real old files and the exact files they must become. The AI's trip guide states the current format version, and an AI always writes it.

**Format history**

| Version | Date | Change | Why major or minor |
| --- | --- | --- | --- |
| 1.0 | 2026-11-14 | First format: sites carry `category` and `day`; legends hold colors | First version |
| 2.0 | 2026-11-14 | Sites own an `icon`; legends are lists of groups, each with a `color`, that refer to site IDs; `id`, `iconSetVersion`, `revision`, `timezone`, `start`, `address`, `url`, `hours` added | Major: the legend structure changed |
| 3.1 | 2026-12-27 | `note` on a site, shown on its card; the schema `schema/trip-3.1.json` (plan PR 12) | Minor: a new optional field, which older apps ignore |
| 3.2 | 2026-12-30 | `whatsapp` on a site, with the card's WhatsApp button; the schema `schema/trip-3.2.json` (plan PR 13) | Minor: a new optional field, which older apps ignore |
| 3.0 | 2026-12-03 | Each legend's `groups` renamed to `entries`; `timezone` moved into the new `place`; optional `created` and `changed`, and no dates of travel; the limits; the schema `schema/trip-3.0.json` | Major: a field renamed and one moved. No conversion: no file was in users' hands |

### 11.2 Trip revision

A whole number that starts at 1 and rises by one with every published change to a public trip's content. It describes the content only, and is unrelated to the format version.

### 11.3 App version

- Written `major.minor.patch`, for example `2.1.0`. **Major:** a redesign, or a new format major (ask the owner first). **Minor:** the user can see or do something new. **Patch:** anything else: a fix, a library update, a build change.
- Written in one place, `version` in `package.json`. The build copies it into the published app (`version.json`), where Settings shows it and updates compare it, and into `src/app-version.ts`, where the app compares it at start-up with the version that accepted the kept trip (section 10.2).
- **A pull request that changes the app raises the version once,** one step from `main`'s, with `npm run version:patch` or `npm run version:minor`: never typed by hand. A pull request that changes only documents, tests, workflows, or tools that never reach the phone keeps the version. Which files count as "the app", and the check that enforces this, are in [CI.md](CI.md) (the version stage); the skill `raising-version` guides the choice. When unsure between two steps, take the higher and say so in the pull request. Only the choice between patch and minor is left to the review.
- Each published version is a release: a Git tag `v<version>` and a GitHub Release with the built app attached (section 13.7).
- Each release states the highest format version it reads and the icon set version it carries.

### 11.4 Icon set version

Written `major.minor`, for example `"1.0"`.

- **Minor** (1.0 → 1.1): icons are added. Existing trips are not affected.
- **Major** (1.0 → 2.0): an icon's meaning changes, or the set is reorganized. Rare, because icon IDs are never reused or deleted.

A trip's `iconSetVersion` is the set it was written for, and it may use any icon of that version. A trip for 1.2 opens correctly in an app with 2.6: every icon of 1.2 still exists, directly or through an alias. If it is later edited to use a newer icon, its `iconSetVersion` is raised then; the checker reports an icon newer than the version the trip names (rule I9).

| Trip's icon set version compared with the app's | Behavior |
| --- | --- |
| Same or older | Opens normally; retired icons show through their aliases |
| Newer minor | Opens; an unknown icon shows a default pin, and the app suggests an update |
| Newer major | Opens with default pins for unknown icons, and the app asks for an update |

**Icon set history**

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-11-15 | First set: 31 icons |

## 12. Repositories, roles, and access

### 12.1 Repositories

Three repositories in the `projects-rs` organization on GitHub:

| Repository | Visibility | Contains |
| --- | --- | --- |
| `trip-map` (the app) | Public, published | The app, the icon set, the tools for `trip-db`, this document |
| `trip-db` (the trips) | Private; its trips published for everyone | All public trips, one file per trip, and the trip list the app reads. Content under CC BY 4.0 (section 14.1) |
| `trip-map-test` | Private, never published | Test data |

- **The same settings on all three:** both squash merging and merge commits are allowed, so whoever merges can keep a large pull request's commits (section 13.6); the main branch needs a pull request and an approval (section 12.3). `trip-db` is left out of GitHub's long-term archive ("Preserve this repository" off), so a trip removed for privacy is not kept in an archived copy (section 14.2).
- **`trip-db` is private.** Only the app owner and the maintainers the owner invites can see it and propose trips, so a stranger's pull request never reaches its check. Its trips and trip list stay public on its website (GitHub Pages; the organization's paid GitHub Team plan allows this for a private repository), at `https://projects-rs.github.io/trip-db/`, where the app downloads them.
- **Only `trip-map` and `trip-db` are published.** A browser keeps data per website, and every repository an organization publishes shares one website (`projects-rs.github.io`), so nothing else in `projects-rs` turns on GitHub Pages.
- **`trip-db` will check every link** before publishing and every week, from release E (section 14.3.2). The keys for the harmful-site services are GitHub secrets set by the app owner.

#### How `trip-db` is organized

- **`trip-db` holds only trips.** Its check refuses any file other than trip files (`.json`) in `trips/`, its `README.md`, and its two workflows (one checks pull requests, one publishes). Only the trips and the trip list go on the website.
- **Folders by place:** one file per trip, in a folder for its region and one for its country, for example `trips/asia/israel/haifa-3-days.json`. There is no city folder, because a trip may cover an area; the city is written inside the trip.
- **Country names come from one list,** `tools/countries.ts`, copied from the United Nations' list of world regions, never typed by hand (one country can have several names, such as Turkey and Türkiye):
    - each country has its English name and one of five regions: Africa, Americas, Asia, Europe, Oceania; Antarctica is a region of its own;
    - a folder name is that name in lowercase, without accents, with every other sign turned into a dash: `asia/israel`, `americas/united-states-of-america`, `asia/turkiye`; never a short code such as `il`, which is easy to misread;
    - Taiwan (Asia) and Kosovo (Europe, as `XK`, the code in common use, since ISO has none) are missing from the UN's list and added by hand; any other missing country is added by hand with its first trip;
    - inside the trip file, the country stays its two-letter code (section 10).
- **One country per trip.** A journey across countries is split into one trip per country. A territory with its own code in the UN's list (Puerto Rico `PR`, Hong Kong `HK`, Greenland `GL`) has its own folder.
- **English, for now:** a public trip's text is written in English (section 15, question 15).
- **File names:** a trip's file is named by its `id` (`haifa-3-days`), which never changes, even when the title does, so the file keeps its name and history. Two trips in different folders may share an `id`.
- **The `uid` identifies a trip** (section 10). A changed trip keeps its `uid`, and its `revision` rises by one, which the owner checks at review.
- **Test trips** are in `trips/test-trips/`, shown in the app's trip list under "Test trips", at least until there are real trips. Trips broken on purpose are not in `trip-db`: they test the checker, so they are in its unit tests (`tests/check-trip.node.spec.ts`), each expecting exactly its rule's problem. To try one on the phone, paste its text with "Paste trip".

#### The trip list

`registry.json` is the file the app reads for its list of public trips. For each trip: the title, region, country (name and code), city, the file's location, its `id` and `uid`, and when it was created and last changed (never the dates of a journey). A test trip's region is "Test trips". Nobody edits it by hand. Each time `trip-db` is published after a merge, `tools/trip-db-tools.ts` updates it:

1. It takes the list now on the website.
2. It reads only the trips added or changed since the last publish that worked, and adds or replaces their lines. Each publish also puts up the commit it was built from (`published-commit.txt`), so a failed publish is caught up by the next one.
3. It removes the line of a trip whose file is gone.

The list is rebuilt from all trips when there is no list yet, the commit of the last publish is unknown, publishing is started by hand, a workflow changed (it may bring newer tools), or the list on the website cannot be read. So no trip is ever missing, and publishing never stops.

#### The check on every pull request, and publishing

- **The check** reads and judges only the trips a pull request adds or changes; the others were checked when they were merged. It checks the app's rules for public trips (the privacy rules join once built), that each trip is in the right folder with the right file name, and that each trip has a `uid` no other trip uses and a changed trip keeps (other trips' `uid`s are read from the published trip list; before the first publish, only the pull request's trips are compared). Any of these stops the merge. It also shows, without stopping the merge: each site whose position differs from OpenStreetMap (`tools/check-coordinates.ts`), the checker's notes, and the trip list as it will look after the merge.
- **Publishing does not check the trips again:** every trip was checked and approved in its pull request. It reads each trip only to write its line in the list. A badly named file cannot be merged while the check is required (an owner's setting).
- **One fixed version of the tools.** Both workflows use `trip-map`'s tools at one commit, named by its full ID, never by a branch, which could change under it. Moving to a newer version takes a `trip-db` pull request, which checks every trip again, so a new rule is tried on all of them first. The commit must be on `trip-map`'s main, or both workflows stop (GitHub also serves a commit that exists only in a fork). A pull request that changes a workflow checks every trip, and both workflows must use the same tools' version.
- **Safety:**
    - The check only reads. Only the publish job, after a merge, can change the website.
    - The trip list it downloads is read with a size limit and must hold a list of trips. It is the list our own publish job wrote, so its lines are trusted.
    - It keeps OpenStreetMap's answers between runs, so a place is not asked twice.
    - It refuses a pull request that holds a symbolic link anywhere, so a link cannot bring a file from GitHub's machine onto the site.
    - Publishing does not rely on the check: it copies only the `.json` files in `trips/`, and stops at a link or any other file, so a web page can never reach the app's address, even if a pull request weakened the check.
    - A file name is checked through the trip's `id`, whose form the checker fixes: lowercase letters and digits joined by single hyphens.

#### Maintainers

A maintainer adds or changes a trip with an AI agent following the skill `updating-trips`. The agent:

1. checks the trip's place: its city is in its country (found in OpenStreetMap), its time zone belongs to that country, a site far from the city is a note for the owner, and a disputed place is the owner's to decide;
2. puts the file in its folder, creating the folder if needed;
3. runs the same checks as the pull request, which then runs them again.

Tools that do this the same way every time come with the maintainer app (section 12.6).

### 12.2 Who can change the app

The app has one owner, who alone publishes and controls every setting.

| Role | Who | Can do |
| --- | --- | --- |
| Owner | The app's owner | Approve and merge changes in every repository; publish; choose the approved members; hide or remove a public trip that breaks the rules; change settings |
| Approved member | People the owner lists in `CODEOWNERS`, per repository, with Write access (never admin) | Review, approve, and merge changes. Cannot publish or change settings |
| Maintainer | Advanced users the owner invites to `trip-db` | Propose trips by pull request; the checks must pass |
| Anyone else | Any person | Propose a change to the app by pull request; report a problem from the app; download trips and "Report this trip" (section 8.5) |
| Claude | Works for the owner | Prepare changes, run checks, prepare example trips, open pull requests, and review (section 12.4). Never merges |

- **Settings are the owner's only:** the GitHub account, the organization `projects-rs`, and every repository's settings (rulesets, Pages, environments, access, secrets). Neither approved members nor AI agents change them.
- **Nothing is changed directly.** Every change arrives as a pull request, merged only when **both** every automatic check has passed **and** the owner or an approved member has approved it (section 12.3).
- **A merge publishes** at once (section 13.7; [CI.md](CI.md)). The approval happened on the pull request, so publishing does not wait. Once plan PR 4 is built, only phones with "Try new versions first" are offered the new version until the owner marks it ready (section 3.2), so a merged change cannot reach all users by accident.

### 12.3 Access control

Access is controlled by GitHub's settings on each repository and by the automatic checks. There is no server of our own.

- **Merging needs approval,** in all three repositories:
    - A `CODEOWNERS` file names who may approve every file: the app owner (`* @sheferreuven`), and the approved members on the same line.
    - The `Protect-main` ruleset requires a pull request, **one approval**, **review from a code owner**, **approval of the most recent push** (so nothing changes after the approval), and the required checks. Direct changes, deletions, and force-pushes are blocked. "Restrict updates" is not used.
    - Others may get Write access: they push their own branches and open pull requests, but nothing is merged without an approval.
- **The owner's own pull requests,** Claude's included (GitHub shows them under the owner's account, because Claude works through the owner's GitHub connection): GitHub does not let anyone approve their own pull request, so while there are no approved members, the owner is on the ruleset's bypass list, set to "Always", and merges them with "bypass rules" after reviewing them the same way. Once there is at least one approved member, the bypass is removed, so the rule holds for everyone.
- **`trip-db`:** only invited maintainers send pull requests; the automatic checks must pass (section 12.1), and the owner reviews and merges every one: nothing is merged automatically.
- **Access keys and tokens** are limited to the one repository they are for, and to the permissions they need.
- **The owner's GitHub account** uses two-step sign-in, with recovery codes kept safe.

### 12.4 Claude as a working tool

- Claude works through the Claude GitHub App, installed on the organization with access to `trip-map`, `trip-map-test`, and `trip-db` only. Its commits carry a "Co-Authored-By: Claude" line, and its pull requests say they were made with Claude.
- Claude prepares changes on a branch, opens and reviews pull requests, runs the checks, and answers questions about the code. It is not a maintainer: it works for the owner, and the owner decides.
- Claude cannot merge or publish (section 12.3), and has no access to settings, keys, tokens, or the Firebase project.
- **For every AI coding tool,** each repository has an entry point (`AGENTS.md`) with what the repository is, where things are, and the working rules; and `docs/ARCHITECTURE.md` describes how the app is built. This document says what the app does; that one says how.
- **Emergency stop:** uninstalling the Claude GitHub App in the organization's settings removes all of Claude's access at once.

### 12.5 GitHub setup as built

The steps, with every setting and its reason, are in the separate "Trip Map: GitHub setup plan (new account)" document.

| Part | As built |
| --- | --- |
| Owner's account | A personal GitHub account on the owner's private e-mail, used only on the owner's private laptop and phone, with nothing connecting it to work. Two-step sign-in with an authenticator app; recovery codes printed |
| Organization | `projects-rs`, on the GitHub Team plan. Membership private, two-step sign-in required; members cannot create, delete, or change the visibility of repositories; only GitHub's own and our own Actions may run |
| `trip-map` | Public, MIT. Ruleset `Protect-main` (section 12.3), requiring the check "Type check, build, and phone tests". Squash merging and merge commits allowed. Pages: Source "GitHub Actions", at `https://projects-rs.github.io/trip-map/`. Environment `github-pages`: deployment branches `main` only, no required reviewers |
| `trip-map-test` | Private, Pages off. Ruleset `Protect test` |
| `trip-db` | Private, its trips published, CC BY 4.0; the same settings as `trip-map`, "Preserve this repository" off |
| Claude | The Claude GitHub App on the three repositories only |
| Not yet created | The Firebase project, for group trips (release C; section 9.5) |
| Optional later | "Require signed commits" on `trip-map`, kept only if squash merging still works with it |

### 12.6 The maintainer app (designed in release E)

The maintainers' tool for adding and changing public trips, always through a pull request the owner merges. Its design is written in release E, with AI-aided trip generation (section 15, question 16). What it must do is known:

1. **Check a trip** before its pull request: the checker, its place (its city in its country, its time zone), and its positions against OpenStreetMap.
2. **Give a new trip its `uid`,** from the computer's secure random source, never typed by a person; a changed trip keeps its `uid`.
3. **Put the file in its folder,** named by its `id` (section 12.1).

Until then, an AI agent follows the skill `updating-trips`, with the two existing tools, `tools/check-coordinates.ts` and `tools/trip-db-tools.ts`.

## 13. Implementation plan

How the app is built, in small steps that can each be tried on a phone.

### 13.1 Roles while building

| Who | Does |
| --- | --- |
| Claude | Writes the code, the tests, and the documents. Fixes reported problems. Opens a pull request for every change. Explains each change in plain words, including the code (the app owner is not a JavaScript expert), answers questions on pull requests, and reviews others' pull requests. Never merges |
| App owner | Makes the decisions; does the setup that needs the owner's identity (accounts, repositories, keys; the Firebase project before release C); tests each step on a real phone; reviews, approves, and merges |
| Contributors | Advanced users, and the owner too, can write code, tests, or documents themselves. The same rules apply to every pull request, whoever wrote it: the checks must pass, Claude can review it, and the owner or an approved member merges (section 12.3) |
| Testers | People on the trip. With "Try new versions first" on, they get each version first, try it in the real app, and report what they find. At least one Android phone and one iPhone |

What sets the pace is not writing code but decisions, setup, and testing on real phones.

### 13.2 How each step works

There is no published test version. New code is tried by automated tests on GitHub, then in the real app by the owner and the testers, before anyone else gets it.

1. Claude builds the step and opens a pull request.
2. The automated checks and tests run on GitHub, including the phone tests in simulated Android and iPhone browsers, with screenshots ([CI.md](CI.md)). All must pass.
3. The owner reviews the change and the screenshots, and merges.
4. The merge publishes the version and marks the release ([CI.md](CI.md), section 6). From plan PR 4, only phones with "Try new versions first" are offered it, after an automatic backup (section 3.2).
5. The owner, and testers where useful, try it on their phones (below).
6. Problems are reported to Claude, with a screenshot where possible, and fixed in a new pull request.
7. When it works, the owner marks the version ready, and every other phone is offered it.

**Real-phone tests, by testers.** After each merge that publishes a new version, a tester tries it on a real phone, which finds what a simulation cannot: real GPS, touch, network, and browsers. They use the "What to try on the phone" list in the merged pull request's description, with the Haifa and Caesarea test trips (step 0b), including real walks where the change needs them.

- **Who:** for now one tester, on one phone, Android or iPhone. The owner raises this as the team grows.
- **Reports:** one comment on the merged pull request, saying which phone was used and that it works, and a GitHub issue for each problem, with a screenshot where possible, fixed in a new pull request.
- **Until plan PR 4** (after the June 2027 trip), a merge reaches everyone who opens the app. That is acceptable while nobody else uses it, and during the trip, when only six known users do. **During the trip, merge carefully:** try each version on the owner's phone first, and merge nothing during a walk.

A step is done when its automated tests pass, it works in the real app on a real phone, and this document is updated where the step changed a decision.

### 13.3 Steps

The releases in build order (the owner's decision). Each is detailed below, with its steps and pull requests. **Lines** is a rough estimate of each release's code and tests, without comments or blank lines.

| Order | Release | What it brings | Steps | Lines | When |
| --- | --- | --- | --- | --- | --- |
| 1 | A1 | The map, a trip, legends, site cards, Copy, the WhatsApp button | 0 to 4 | ~6,600 | Done |
| 2 | B | Navigation inside the app: route, turn by turn, voice; search for any address, place, or position to walk to; Settings → About | 7 (part), 8 to 10 | ~1,600 | Before the June 2027 trip |
| 3 | A2 | Build your own trip: the backup, Add site (with release B's search), your own sites and legends, "Start a new trip", several trips; install help on iPhone | 5, 7 (part) | ~2,000 | Before the June 2027 trip |
| 4 | A3 | Offline maps, and the direction to a site without a connection | 5a | ~1,100 | Before the June 2027 trip |
| 5 | C1 | Share a trip with a group: invites by QR code or link, one shared map, every change shared; renewing the key, deleting the group, automatic deletion | 11, 12 and 13 (parts) | ~1,900, may reach ~2,400 | Before the June 2027 trip, if field-tested in time |
| 6 | A4 | App updates | 6 | ~520 | After the trip |
| 7 | C2 | Group extras: "Share my location", "Looks like the same place?", leaving, a new phone, handing over the manager | 12 and 13 (parts) | ~600 | After A4 |
| 8 | D | Reports, and "Send feedback" | 14 | ~1,580 | After C2 |
| 9 | E | AI-aided trip generation (not designed yet), the maintainer app | 15 | ~1,000 | After D |
| 10 | F | Laptops and tablets | 16 | ~500 | After E |

#### Release A: trip-ready version, in four parts

The **Pull requests** column splits each step into small pull requests, numbered in build order across the whole release, so that each one can be reviewed on its own: one purpose each and not too many lines of code. Two steps can share one pull request where their parts belong together. Release C is split into two parts here, and into pull requests when it starts; releases D to F are split when they start.

Release A is split into four parts, each usable and testable on the phone on its own. Release B comes right after part A1, then parts A2 and A3, part C1, and part A4 (the owner's decision). Release B, parts A2 and A3, and part C1 are targeted for a trip in June 2027 of three couples who share one trip (the owner's decision: the app was not ready for the Barcelona trip of December 10, 2026, and the trip moved from March to June 2027); part A4 comes after it. Last before the trip, the app owner walks a route in their own city with the whole app, on both phone types (step 7).

#### Part A1: map and the trip (done)

Enough to use on the trip: the Barcelona trip added from a trip file saved on the phone ("Add local trip"), with pins, legends, site cards, and opening hours. A site's details are copied with one tap, to paste into Google Maps or a message; navigation comes in release B, inside the app (the owner's decision).

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 0. Setup | • A GitHub account with two-step sign-in, the organization, and the App and test repositories (section 12.5)<br>• The Trips repository, `trip-db` (section 12.1)<br>• Before step 1: the test repository made private, and its GitHub Pages turned off (section 12.5)<br>• Claude connected to the App and test repositories, and to `trip-db`<br>• The notices file (section 14.1), added with the first code | • The test repository is private and not published | — (done) |
| 0b. Test trips | • Two test trips in `trip-db`, made before any app code, so that every step is tried on the same known trips:<br>&nbsp;&nbsp;– `trips/test-trips/haifa-3-days.json`: 3 days, 39 sites; legends Day and Kind (Museums, Nature, Fun, Restaurants, Transportation, Bars)<br>&nbsp;&nbsp;– `trips/test-trips/caesarea-3-days.json`: 3 days, 17 sites; legends Day and Kind (Historical, Natural, Sports, Restaurants and cafés, Hotel)<br>• Phones, websites, and WhatsApp numbers on many sites, so the card's buttons can be tried<br>• Places the app owner visits, so walks and opening hours can be tried for real<br>• They include split pins, overlapping pins, and sites with no Day<br>• All sites are marked "not yet verified" until checked on the ground<br>• The automated tests use copies kept in the test repository (section 13.4)<br>• Trips broken on purpose are not in `trip-db`: they are in the checker's unit tests, and are tried on the phone by pasting their text (section 12.1) | • Each step from step 1 on is tried with both trips on the phone | — (done) |
| 1. App, map, and updates | • A full-screen map with street names<br>• "My location"<br>• The app's icon and name for the home screen<br>• The browser security policy (section 14.3), from the start, so that every later step reaches the phones safely<br>• App updates: moved to part A4 (note 1) | • The map loads and moves smoothly<br>• The blue dot appears after allowing location<br>• The app can be added to the home screen | 1. Foundation files, and the map with "My location"<br>2. The home-screen icon and the security policy<br>3. Safer pull requests and reviews (note 2)<br>4. App updates: moved to part A4 (note 1)<br>5. Install help on Android (note 3) |
| 2. Trip files and the checker | • The trip format 3.0 and its schema (section 10)<br>• The trip checker (section 10.2)<br>• "Add local trip": open a trip file, see the checker's report, simple pins, the trip kept on the phone<br>• "Download a trip" from `trip-db`, such as the Haifa and Caesarea test trips (note 4)<br>• "Paste trip": a trip's text pasted from anywhere, checked and opened like a file<br>• `tools/check-coordinates.ts`, which checks every site's position against OpenStreetMap (section 10.1) | • "Add local trip" opens a test trip<br>• A file with a deliberate mistake shows a clear report | 6. The trip format 3.0 and its schema<br>7. The checker and its tests<br>28. "Add local trip" and "Download a trip" from `trip-db`: the report, simple pins, keeping the trip (notes 4, 5)<br>32. GUI design: every screen, its flows, and its controls, documents and drawings only, in `docs/GUI.md` (note 6)<br>33. GUI basics: the tray, the shared frame every later feature uses (note 6)<br>34. The report's choices for a question (level Ask): "Remove the link" next to "Open anyway", and the kept trip checked again after each app update through the same report, so a new rule's question is never skipped (security review of plan PR 28, finding 2)<br>35. "Paste trip": a box on "Add trip" for a trip's text from anywhere, a message, a note, or an AI chat, checked and opened like a file (GUI.md flow 13)<br>31. Tools for `trip-db`, in `trip-map`: `tools/trip-db-tools.ts`, which checks trips and writes the registry; `tools/check-coordinates.ts`, which checks positions against OpenStreetMap; the country table; the skill `updating-trips` (sections 10.1 and 12.1)<br>36. `trip-db`: its check on pull requests and its publish job, which writes the registry; the trips moved to region and country folders; Tel Aviv in 4 days and Madrid in 5 days, at least 50 sites each, every position from OpenStreetMap (section 12.1)<br>25. The trip list by place, region → country → trips, or all trips in one list (GUI.md screen 4); moved here from step 6 (the owner's decision). Last in the step |
| 3. Pins and legends | • The icon set file<br>• Pin colors from the legend entry<br>• Pie-chart pins, for a site in several entries<br>• The "Other" chip<br>• The Legend view: the legend switch, each entry on or off, Show all and Hide all (UI-02, UI-18, UI-13; GUI.md, screen 6)<br>• Filtering by chips | • Switching legends recolors the pins<br>• A site in two legend entries shows a split pin<br>• Turning a chip off hides its sites | 10. The icon set, pin colors, and split pins<br>11. The Legend view, chips, and "Other" |
| 3b. Cleanup and project documents | • Fixes left from earlier reviews<br>• The app's name, ZiziTripo, on the phone: the home screen, the trip's title, and a start screen (section 15, question 1)<br>• CI documentation in its own document, [docs/CI.md](CI.md): every workflow file, which checks and tests run at each stage, how to run and debug each one, and how a merge is published<br>• DESIGN.md rewritten in plain English as one coherent document: no contradictions, each rule in one place with references elsewhere, the build moved to docs/CI.md, and the version history in its own file, [design-history.md](design-history.md) | The name ZiziTripo under the icon, in the title, and on the start screen | Fixes from reviews (#47 and a second pull request); the name (#48, #49); the CI document and the DESIGN.md rewrite, one pull request in two commits. Before step 4 (the owner's decision) |
| 4. Site card and opening hours | • The site card: text shown only as plain text, links limited to https, and a public place's phone, WhatsApp, and e-mail with Call, WhatsApp, and E-mail buttons<br>• Opening hours, with open, closing-soon, and closed marks<br>• Copy: the site's details with one tap, and the phone's own copy menu<br>• The navigation panel moved: it comes with release B (the owner's decision) | • The status text and pin marks are right at different times of day<br>• Copy puts the site's details on the clipboard<br>• WhatsApp opens a chat with the place | 12. The site card and opening hours<br>13. Copy, and the WhatsApp button (trip format 3.2) |

Notes to part A1:

1. Moved to part A4, after the June 2027 trip: app updates with the "New version available" notice, "Try new versions first", and the automatic backup before updating (section 3.2).
2. Added from the security walk-through of plan PR 2: GitHub's dependency review, deps.dev before a new library, the security-review agent, the sensitive-files check, and the pull request template.
3. Moved out of plan PR 2: an "Install ZiziTripo" button where Chrome allows it, a guide to the ⋮ menu's install item otherwise, and "Open in Chrome" in in-app browsers such as WhatsApp's (sections 3.1.2, 3.1.3). The iPhone part is plan PR 27, in step 2 (note 7).
4. `trip-db` is published at the app's own address, so the security policy already allows downloading from it; this is a simple first form of the trip list of step 6.
5. Split from plan PR 7, so each pull request can be reviewed on its own. It also runs the checker in a background thread, with a 10-second limit (section 10.2). "Download a trip" is in the same pull request: both put a trip on the phone through the same checker, report, and pins. A new trip replaces the open one (GUI.md, section 5).
6. Added from the review of plan PR 28 (the owner's decision), before step 3. **Plan PR 32, GUI design,** documents only: every screen, card, menu, and button by its UI number; what each shows in each state (no trip, one trip, a group trip), what opens and closes it, and the phone's Back button on each; the common rules that keep the screens coherent (where each kind of control sits, which layer is above which, nothing hides a pin); a drawing of every screen and a phone screenshot of it, approved before any code. It answers how menus and buttons work, before step 3. The UI parts each step adds are in GUI.md, section 5, not in a column of these tables (one place, not two). **Plan PR 33, GUI basics:** the shared frame, built once: the tray of GUI.md section 2, with its button row (buttons grey until their pull request), its three heights and handle, the steps inside a view, the Back button, and the layers.
7. Install help on iPhone, plan PR 27, moved from step 2 to step 7 (part A2, note 2), the owner's decision.

#### Release B: in-app navigation

Target: field-tested before the June 2027 trip (see the fallback below). It comes right after part A1 (the owner's decision): navigation stays inside the app (section 7.1), and walking tests need the most time.

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 7. About | • The More button, with Settings and About (docs/GUI.md, screen 13)<br>• Settings → About: the version, the notices list, and the privacy notice (section 14.2), before the first route sends a position to the routing server<br>• "Send feedback" moved to release D (the owner's decision): the app has no feedback address yet, and testers report problems to the app owner, who opens the issues | • More opens Settings and About, with the version<br>• The privacy notice names every server the app talks to | 38. Settings and About (split from plan PR 16, the owner's decision) |
| 8. Route | • The navigation panel (section 7.1), opened by Navigate and by a tap on the address<br>• A walking route on the app's map, with distance and time, from the panel's Start<br>• The walk line on the site card (section 6)<br>• Search for any address, place, or latitude and longitude, with Navigate on the result (section 8.4), moved here from step 5 (the owner's decision): not every walk goes to a trip's site. The search code is shared with "Add site" in part A2 | • A route is drawn from the blue dot to a site<br>• Searching an address, or typing a latitude and longitude, then tapping Navigate, draws a route there | 22. The navigation panel, and the route on the map<br>39. Search and the place card, with Navigate and Copy |
| 9. Turn by turn | • Follow mode<br>• The turn-by-turn banner, and the list of steps<br>• Re-routing<br>• The arrival message<br>• Keeping the screen on | • On a real walk, the banner gives the right turns<br>• Leaving the route triggers a new one | 23. Follow mode, the banner, and the list of steps<br>24. Re-routing, arrival, screen kept on (shared with step 10) |
| 10. Voice | • Spoken directions, with an on/off button | • Directions are spoken on both phone types, with the screen on | 24. Spoken directions (shared with step 9) |

#### Part A2: build your own trip (target: before the June 2027 trip)

It comes before offline maps and group trips (the owner's decision): adding, changing, and removing sites on one phone is what part C1 then shares with the group, so each site gets its lasting ID from the start (section 9.4, merging rules). Offline maps follow it because each offline area belongs to a trip in "My trips" (plan PR 17).

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 5. My trips and local sites | • "Start a new trip": an empty trip with a title and a place (section 8.1), moved here from step 6 (the owner's decision)<br>• Several trips, switching between them, and each trip's saved view<br>• Protecting the user's data (section 3.3): persistent storage, a restore link, a one-tap backup locked with the backup password, and recovery after the phone is wiped<br>• "Add site", with the search from plan PR 39 (section 8.4)<br>• Writing and editing a site's note on its card (section 6)<br>• Local sites, and local legends and legend entries<br>• "Save trip to phone", with its warning (section 14.2)<br>• "Make a copy"<br>• A trip already on the phone, from the trip list or a file: replaced when unchanged, otherwise "Replace, keep both, or cancel?", where "keep both" makes the user's copy their own (section 3.4)<br>• The harmful-site check on the phone (note 1)<br>• "Far from the trip": a note when "My location" finds every site of the open trip more than 75 km away (section 4.1) | • Searching "Sagrada Família" in Add site fills in its name, address, and location<br>• Searching the user's own trip finds its sites | 18. Data protections and the backup<br>19. Add site, with the search from plan PR 39, and "Add to trip" on the place card<br>20. Local sites and legends<br>26. "Start a new trip"<br>17. Several trips and saved views<br>21. "Save trip to phone", "Make a copy", and the "Add local trip" choices<br>30. The harmful-site check on the phone (note 1) |
| 7. Install help on iPhone | • Install help on iPhone (note 2) | • An iPhone user installs the app with the picture guide | 27. Install help on iPhone: the picture guide, and "Open in Safari" in in-app browsers (sections 3.1.2, 3.1.3; note 2) |

Notes to part A2:

1. Layer 3 of section 14.3.2, which checks every link a user adds against Google Safe Browsing; built before part C1, after open question 9 (section 15) is settled.
2. Install help on iPhone, plan PR 27, moved from step 2 (the owner's decision): it is built when an iPhone user can help test it, and before the June 2027 trip, since people on it may use iPhones. Its frame, the app's notes (GUI.md, screen 14), is already built. Until then an iPhone user installs the app by themselves, with Safari's Share → "Add to Home Screen".

#### Part A3: offline maps (target: before the June 2027 trip)

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 5a. Offline maps | • The offline region catalog, with a Barcelona region built by the automatic check<br>• Choosing the area, shown in km² and MB; at most 2 areas on the phone<br>• "Download map for offline use", and the offline map display<br>• Settings → Offline maps<br>• The direction and distance to a site without a connection (section 7.4) | • In airplane mode, the Barcelona trip shows streets and street names everywhere in its area, all pins and cards, and the blue dot | 14. The region catalog, and choosing the area<br>15. Download and offline display; Settings → Offline maps<br>16. Direction and distance offline, in the navigation panel |

Not in release A: in-app navigation (release B), group trips (release C), error reports, and AI-aided trip generation with the maintainer app.

Fallback: part A1 is the minimum for the trip; release B, parts A2 and A3, and part C1 are additions. If release B is not field-tested a week before the trip, it continues after the trip, and the trip goes without in-app navigation. If part A3 is not ready, offline maps wait until after the trip, and the trip uses mobile data. If part C1 is not field-tested a week before the trip, one member builds the trip and sends it to the others as a file or as text for "Paste trip", again after each change.

On the trip, each member can add their own sites locally (part A2), on their own phone. Sites from several members come together in one shared trip with group trips (part C1).

#### Release C: group trips, in two parts

Decision, confirmed by the app owner: group trips (section 9) are built as release C, in two parts. **Part C1** holds what a group needs on a trip: inviting people, one shared map of the trip, and every change shared, with the protections that must be there from the first shared trip: renewing the group key, deleting the group, and automatic deletion (sections 9.5, 9.6; from the security review of this plan). It comes after part A3 and before the June 2027 trip, for three couples who share one trip. **Part C2** comes after part A4. Reports (release D), AI-aided trip generation with the maintainer app (release E), and the big-screen layout (release F) come after them. Requests from the app are not planned: public trips change only through maintainers (section 8.5; the owner's decision). Part C1 starts only after part A3 is published.

Checks before release C starts: Claude checks by web search, and the app owner confirms, (1) Firebase's current free-plan limits and what happens when they are reached (section 9.5), and (2) Firebase's terms of service and data-processing terms, including where the data is stored. The results are written into section 9.5.

**Part C1: share a trip with a group** (target: before the June 2027 trip)

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 11. Firebase, starting, and joining | • The privacy checks (section 10.2), rethought first, before any trip is shared<br>• The app maker's one-time Firebase setup (section 9.5), and anonymous sign-in<br>• "Start a group", with "Choose the trip" and the check<br>• The group key, ID, write token, and manager token<br>• "Use a copy for the group", and the first upload<br>• Invites: QR codes and one-use links, both holding only a one-use code, with the typed name and the inviter's approval<br>• The group key sent through Firebase, locked for the new member<br>• Joining, declining, and rejecting<br>• The security rules | • A group of four is started<br>• Members join by QR code and by an invite link sent by e-mail, each approved by the inviter, and see the trip at once<br>• A photo of the QR code, used by another phone, is refused<br>• A second use of the same link is refused<br>• An app without the write token cannot change the group<br>• A person who declines leaves no trace | 8. The privacy checks (section 10.2), rethought first<br>The rest planned when the release starts |
| 12. Sharing in the group | • Every change shared automatically through Firebase<br>• Transactions, live updates, and offline queueing<br>• The version check: two phones changing the same site at once, the second is asked which version to keep (section 9.4)<br>• The privacy checks | • Four phones, two of them offline for a while, end with the same trip<br>• Two phones changing the same site at once: the second is asked which version to keep | Planned when the release starts |
| 13. Protecting and deleting the group | • "Renew the group key", for a lost phone or a member approved by mistake<br>• "Delete the group", by the manager only; the manager token in the backup<br>• Automatic deletion: invites after 15 minutes, a group 30 days after its last change (section 9.5)<br>• Each phone keeps its full copy when Firebase cannot be reached | • After deletion, nothing of the group is left in Firebase<br>• After "Renew the group key", a phone with the old key can read and write nothing new<br>• A manager restoring the backup on a new phone can still delete the group | Planned when the release starts |

**Part C2: group extras** (after part A4)

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 12. Sharing in the group | • "Looks like the same place?"<br>• Taking or skipping new legend entries<br>• "Share my location", for 15 minutes | • Two members adding the same place are asked whether it is the same<br>• A location appears on the others' open apps within seconds, and is gone after 15 minutes | Planned when the release starts |
| 13. Leaving | • "Leave group"<br>• A new phone, with a fresh invite<br>• "Hand over manager", by QR code | • A member who leaves keeps the trip as a local trip<br>• After the manager hands over, only the new manager can delete the group | Planned when the release starts |

#### Part A4: app updates (after the trip)

Not needed for the June 2027 trip. **App updates come here** (plan PR 4): until the June 2027 trip nobody else uses the app, and during it only the six travelers do, so a merge reaching everyone at once is an accepted risk until then (section 13.2). Install help is built before the trip: on Android in plan PR 5, on iPhone in plan PR 27 (part A2).

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 6. App updates | • App updates (note 1) | • A new version is offered, and installed only when the user agrees | 4. App updates, "Try new versions first", and the backup before updating (note 1) |

Notes to part A4:

1. Moved here from step 1. The rest of step 6 was built earlier or moved: the trip list and Download in step 2 (plan PRs 25 and 28), and "Start a new trip" (plan PR 26) in part A2 (the owner's decision).

#### Release D: reports

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 14. Reports and feedback | • Error reports, with consent, sent through the share menu (section 13.5)<br>• "Send feedback", first form: a prepared message through the phone's share menu, with its warning (sections 13.5, 14.2); moved here from step 7 (the owner's decision)<br>• "Report this trip", a message to the app owner through the share menu (section 8.5) | • An error report reaches the app owner<br>• "Send feedback" reaches the app owner<br>• A report of a trip reaches the app owner | Planned when the release starts |

#### Release E: AI-aided trip generation

| Step | Build | Check | Pull requests |
| --- | --- | --- | --- |
| 15. AI-aided trip generation | • First its design, from scratch (section 8.6)<br>• Then all of it in this one step: the trip guide, the trip-author skill, and the example trips (plan PR 9), and whatever the design adds<br>• The maintainer app (section 12.6), designed with it, with the place checks as tools (the city in the trip's country, the time zone one of the country's, a site far from the city as a note, the file placed in its folder) that `trip-db`'s check also runs (moved from step 2, plan PR 37)<br>• The format converter (section 11)<br>• The owner's decisions in section 8.6: richer descriptions, what visitors think in the AI's own words, the author's rating (a new optional field), and the card's "See on Google Maps" link (section 6, items 10 and 11) | • Decided with the design | Planned when the design is written |

#### Release F: big screens

Decided: built only after the phone versions of the earlier releases work and are verified on real phones (section 4.3).

| Step | Build | Try it | Pull requests |
| --- | --- | --- | --- |
| 16. Big screens | • The two-pane layout for wide windows<br>• Mouse and keyboard<br>• Dragging files into the window<br>• Hiding navigation, location, and offline maps<br>• Installing on a laptop | • On a laptop, plan a trip, start a group, and join it from a phone: every change appears on both<br>• On the phone, nothing has changed | Planned when the release starts |

Rough effort for releases C to F together: about four to five weeks, mostly set by testing on real phones, plus the app owner's one-time Firebase setup before release C. These are planning estimates, not promises.

### 13.4 Testing

Where each test runs, and how to run and debug it, is in [CI.md](CI.md). This section holds the rules.

**Tests never change or harm the app's code or any real data:**

- Tests use only fake data: test trips, test groups, planted values (section 13.5.1). They never open, read, or change a user's real trips, keys, or locations.
- Tests run in a clean browser profile, on GitHub or on a developer's machine, never on the real app's address and never on a user's phone.
- Tests only read the app's repository: they never write to it, merge, or publish. The test workflow has read-only permission and no keys of any kind.
- Tests never write to `trip-db`; the checker's tests use test trips kept with the tests.
- Firebase tests run only against the Firebase emulator on the test machine, never the real project, and fail at once if they are not connected to it.
- A scan of the test files fails if one contains the real app's address, the real Firebase project's name, or `trip-db`'s address for writing.
- There is no published test version: new versions are tried in the real app by phones with "Try new versions first" (sections 3.2 and 13.2).

**What is tested**

- **Interfaces, not the obvious.** Tests check each module's public functions and, above all, the calls between modules ("trip file → checker → report"). Tests that repeat what the code plainly does ("setting a field sets the field") are not written: they multiply, are hard to maintain, and do not help reviewers. A small internal function gets its own test only when it is easy to get subtly wrong: opening hours (time zones, daylight saving, hours past midnight, closed dates), pie-chart segments, the icon set version rules, and locking group data.
- **Bad inputs.** Everything that receives outside data (a trip file, a user's text, a link, a GPS position, a message, a library's callback, a file a build tool reads) is also tested with wrong, unusual, and forbidden inputs: wrong type; missing, empty, `null`; too long or too large; out of range (`NaN`, `Infinity`, a position off the map); HTML or script in text; unusual text (right-to-left, emoji, zero-width and control characters); duplicates; calls in the wrong order or twice. They call the code directly, in Node, and run once, not once per phone; a build script that runs as soon as it is loaded is run on small fake files in a temporary folder. The expected result is a clear refusal or a safe default, never a crash, a hang, or outside text shown as HTML. Each pull request adds them for the code it adds. Reason: code is usually tested only with the inputs its author expected, and the unexpected ones are where bugs and attacks come from.
- **Phone tests:** every flow runs in simulated Android and iPhone browsers, with touch, a phone-sized screen, and a fake GPS position, at phone size first, and from release F at laptop size too. Every test also fails if the page throws an error, even when the screen looks right. A screenshot of every screen is kept for the review.
- **Trips:** the example trip and the icon set are checked on every change.
- **Storage:** after every flow, everything left in the phone's storage is compared with the table of what is kept (section 3.3); planted names and locations must not appear where they should not.
- **Security** (section 14.3): harmful content in every field, broken and oversized links and messages, and the browser security policy; and, from the threat table: a phone with an old key reads nothing after "Renew the group key" (row 5); a backup does not open without its password and holds no readable key (row 6); `trip-db`'s check refuses any file that is not a trip file; each link rule R1 to R6, and Google's Safe Browsing test address, is caught (section 14.3.2); the app never loads anything from an address inside a trip.
- **Group trips** (release C), against Firebase's emulator: the security rules (no reading without the group ID, no writing without the write token, no deleting without the manager token), changes made offline, the same site changed on several phones at once, and twenty simulated groups in one day staying well within the free plan (section 9.5).
- **Conversions,** if a format ever needs one: real old files, each of which must become exactly the expected new file (section 11.1).
- **A security review before each release** (section 14.3).

**Real phones.** Each release is also tested on real phones, because GPS, voice, installing, the camera, the share menu, going offline and online, and the iPhone's storage rules only behave truly on a device: a short checklist on at least one Android phone and one iPhone, first on phones with "Try new versions first" (section 13.2). Usability: give the app to someone not involved, without explanation, and watch where they hesitate; check large tap targets, text readable in bright sunlight, one-handed use while walking, and the phone's larger text setting.

The skill `writing-tests` gives the agent these rules with examples, before it writes or changes any test.

#### 13.4.1 How each test is described

Every test starts with a description block; a test without one fails the build's check (`tools/check-tests.ts`).

| Field | For | What it says |
| --- | --- | --- |
| **What** | All tests | What it checks, in one or two sentences |
| **How** | All tests | The input, the action, and the expected result |
| **Interface** | All tests | The module and API tested, or the cross-module call ("A → B") |
| **Specifics** | When needed | Anything unusual: fake time, fake GPS, a sample file, iPhone-only behavior |
| **Flow** | Connectivity and Firebase tests | The steps in order: who does what, when the connection is cut and restored, what each phone should see |
| **Usability** | Firebase tests | What the user would notice if this broke |
| **Threat** | Security tests | The attack or gap checked, and its known kind (for example cross-site scripting) |
| **Hazard** | Security tests | What could happen if the protection is bypassed |

### 13.5 Feedback and error reports

- **"Send feedback",** under More. The user writes a message; the app adds the app version, the phone type, and the browser. The user sees everything that will be sent, with the warning "Your message goes to the app's maker. Don't include personal details." (section 14.2). It opens in the phone's share menu, ready to send by WhatsApp or e-mail to the app's own feedback address (a dedicated address, not the owner's personal one). Advanced users can also open an issue in the app's repository.
- **Error reports, with consent.** When something fails, the app records the error on the phone and offers to send it through the same share menu. Without a server, sending is never automatic: the user sees the report and taps Send.
- **Privacy.** Feedback and error reports never include the user's location, local sites, or trip content.
- **Trip problems** ("this restaurant has closed") go with "Report this trip" (section 8.5); the feedback screen points there.

#### 13.5.1 Testing these channels

Feedback and error reports are the only channels where the app itself prepares something that leaves the phone, so both are tested before first use (release D) and security-tested.

- **Arrives intact:** on both phone types, by WhatsApp and by e-mail, with the text unchanged, including Hebrew, emoji, and a very long message.
- **Shown = sent:** what the user sees before sending is exactly what arrives.
- **Technical details** are right.
- **Error report:** a deliberate error makes the app offer a report, sent only after the user taps Send.

| Security test | Threat | Hazard if it fails |
| --- | --- | --- |
| **Planted values.** The test phone is filled with fake secrets (a group key, write token, manager token, group ID, invite code, a location, site names); errors are forced in every module; no report may contain any of them. Like marked bills: whatever the route, a leak shows | Error text often carries what the code was handling, such as a URL with an invite code. Known kind: sensitive data in logs | A group key in an e-mail opens the whole group trip; a location reveals where someone is |
| **An allowlist, not a cleanup.** Reports are built only from fixed fields: the message, version, phone type, browser, error type, and the error's module and line | Leaks from new code a filter did not anticipate | New features would leak by default |
| **Size and repetition.** A huge message, or an error repeating in a loop, does not freeze the app, reopen the share menu, or flood the owner | Accidental denial of service | The app unusable mid-trip |
| **Plain text only:** no files or trip data attached | Leaks through attachments | A trip or backup sent by mistake |

On the receiving side, the owner treats reports as untrusted messages: attachments are not opened and links are checked first. The app's e-mail account has two-step sign-in. Issues in the public repository are visible to everyone, so the "Report a problem" link warns: "This page is public. Don't include personal details."

### 13.6 Documentation

| Document | Explains |
| --- | --- |
| `README.md` | What the app is, who it is for, how to open it, how to contribute, the license, and links to the rest |
| `docs/DESIGN.md` (this document) | What the app does, and why |
| `docs/GUI.md` | Every screen, its flows, and its controls |
| `docs/ARCHITECTURE.md` | How the code is built and how its parts work together |
| `docs/CI.md` | The workflows, the build, the tests, publishing, and how to debug them |
| `docs/design-history.md` | When each design decision was made or changed |
| `AGENTS.md` | The working rules for every AI coding tool (and every contributor) |
| `CONTRIBUTING.md` | Setting up, and the step-by-step workflow for contributors |
| `NOTICES.md`, and Settings → About in the app | Every library and resource the app uses, with its license and credit (section 14.1) |
| `docs/reviews/` | The review process, and the basics every reviewer may need |
| Help in the app | Short explanations where they are needed, such as the welcome note and the install guide |

**Comments in the code.** Every file starts with the license notice (section 14.1) and a short comment saying what it is for. A function gets a `/** … */` description only when it tells the reader something its name and types do not: why it exists, the rule it follows, a side effect, a unit, a special case. Comments explain why, not only what. Where code follows a rule of this document, the comment names it ("DESIGN.md section 5.1").

**Design documents.**

- Every drawing is in a text format, such as Mermaid or SVG, so it is reviewed and changed like code. A drawing is used where it makes a flow simpler than words.
- **No dates in the text:** a decision is written as it stands; the history records when. A date stays only where it is information (a trip's date, an example, when a fact was checked).
- **No broken links:** a test checks that every link and image in every committed `.md` file points to a file and heading that exist. Links to websites are not checked; an example link is written as code.
- **Plain English for engineers:** short sentences, one idea each, technical terms where they help. Each fact is written once, in the place that owns it; other places refer to it.

**Pull requests.** The rules for branches, size, commits, descriptions, review guides, and marked copies are in `AGENTS.md`; the review process is in `docs/reviews/README.md`. Two of them are decisions of this design:

- **The code and the documents always agree.** Every change is cross-checked against the code and every document; each place that no longer agrees is updated in the same pull request, and when two disagree and the right one is unclear, the owner decides. Reason: a rule written in several places drifts apart, and an AI tool follows whichever copy it reads first.
- **Sensitive pull requests.** A pull request that matches a row of the table below starts its description and its review guide with a ⚠️ alert, naming each hazard, what raises it, why, and how and when it is handled. A check on GitHub fails a pull request that changes a sensitive path without the alert ([CI.md](CI.md), section 2.2); it matches paths only, and a hazard that depends on what the code does is flagged by the author. A green check says only that an alert is there; what it says is the reviewer's to judge. A pull request opened by Dependabot, with every commit Dependabot's, needs no alert: the dependency review covers it (section 14.3). Before the human review, a separate agent session that did not write the change reviews it, with the skill `reviewing-security` (the agent `security-reviewer`), reading only chapter 14, the rules of `AGENTS.md`, and the change. Reason: the author is the one most likely to miss a change's holes, and an unwarned reviewer reads a workflow or code that handles a location as quickly as a document.

  | Hazard | The change touches | Why |
  | --- | --- | --- |
  | Security | `.github/` | The workflows, their permissions, and who approves |
  | Security | `tools/` | What is built and published |
  | Security, rights | `package.json`, `package-lock.json` | Outside code that reaches the phone or runs in the build, and its license |
  | Security | `index.html` | What the page loads, and its security policy |
  | Security | Code in `src/` that reads outside data: trip files, links, messages, anything a user pastes | Outside text is shown only as plain text (section 14.3) |
  | Security | `SECURITY.md`, and the "Never" list of `AGENTS.md` | The security rules themselves |
  | Security | `.claude/`: the skills and agents, and `CLAUDE.md` | The instructions AI tools follow: a changed skill can weaken a rule without touching `AGENTS.md` |
  | Security | The project's safety settings: `.npmrc` (install scripts off), `eslint.config.js` (the code rules), `tsconfig.json`, `playwright.config.ts`, `.gitignore`; and the tests that hold a security rule | Weakening one weakens the rule it holds, with every check still green |
  | Privacy | Code that reads the location, stores data on the phone, sends anything off it, or writes logs and error reports | What is kept, where, for how long, and who can see it (section 14.2) |
  | Privacy | Trip data or examples with real names, addresses, or locations | Personal data in the repository (sections 13.4 and 13.5.1: tests use fake data only) |
  | Rights | A new library, font, icon, image, or map data; `NOTICES.md`; `icons/` | Its license, and the credit it requires (section 14.1) |
  | Rights | Text, code, or data copied from elsewhere: another project, a website, a guidebook, Google Maps | Copying without a license is forbidden (section 14.1) |
  | Rights | `LICENSE`, `AUTHORS`, the license notice | The app's own license and who owns it (section 14.1) |

#### Everything the app relies on

Each item has a known license or terms, and each online service a known fallback, so the app is not stuck if a free service changes its terms (another map image provider, a routing server of our own). Nothing is added without a reason. An item marked "for example" is chosen in the step that first needs it. `NOTICES.md` lists what is in use today.

| Kind | Item | Used for | License or terms |
| --- | --- | --- | --- |
| Library | Leaflet | The map, pins, and routes | BSD-2 |
| Icons | Material Design Icons (Pictogrammers) | The icon set | Apache 2.0 (a few icons under their own licenses) |
| Map data | OpenStreetMap | Streets, names, and the data behind routes | ODbL, credit required |
| Online service | OpenStreetMap tile server | Map images | Tile usage policy: light use only |
| Online service | FOSSGIS routing server (OSRM) | Walking routes | One request per second, no heavy use |
| Online service | Nominatim, OpenStreetMap's search | Searching places (section 8.4) | One request per second for the whole app, no search-as-you-type, credit required |
| Online service | GitHub and GitHub Pages | Code, trips, hosting | GitHub's terms of service |
| Online service | Firebase (Google), free plan | Group trips (section 9.5); everything stored is locked | Google's terms; free within its limits |
| Library | Firebase's JavaScript library | Talking to Firebase | Apache 2.0 |
| Library | A QR maker, for example *qrcode-generator*; a QR reader, for example *jsQR* | Invite QR codes (section 9.3) | MIT; Apache 2.0 |
| Library | Ajv's compiled checker, with `ucs2length` and `fast-deep-equal` | The trip checker on the phone (section 10.2). Ajv itself runs only in the build, because it builds code at run time, which the security policy forbids (section 14.3); the phone gets only its compiled output (45 KB, 4.7 KB compressed), with no code built at run time, no `innerHTML`, no network calls | MIT |
| Other apps | WhatsApp or another messaging app | Invite links, feedback (sections 9, 13.5); the WhatsApp button (section 6). Used only through the share menu or a link; nothing is copied from them | — |
| Browser features | Location, speech, keeping the screen on, encryption, offline storage, the share menu | GPS, spoken directions, group trips, saved trips, sending messages | Standard web features |
| Development tools | Playwright, Firebase's emulator, TypeScript, esbuild, ESLint, Prettier | Building and testing ([CI.md](CI.md)) | Apache 2.0, MIT |
| Development tool | Claude | Writing code, tests, and documents | Anthropic's terms; a paid subscription |

### 13.7 Code, build, and publishing

The rules for writing code are in `AGENTS.md`; the build and publishing are in [CI.md](CI.md). The decisions behind them:

- **TypeScript.** The app is written in TypeScript (`src/`): types are part of the language, close to C++ (`function f(id: string): HTMLElement`), and the compiler checks every type before anything runs, with strict settings, including every call into Leaflet through its published type descriptions. Chosen over plain JavaScript with types in comments (JSDoc), whose comments acting as casts were hard to read in review. Casts and `any`, which would bypass the compiler, are forbidden, and ESLint finds them in the build.
- **The build makes `site/`,** exactly what the phone downloads: the page, the styles, the packed code, and each library's license. It is never stored in the repository; every build makes it again.
- **A bundler: esbuild.** Like a linker, it follows the imports from `src/main.ts` and writes one JavaScript and one CSS file into `site/js/`, with Leaflet, its styles, and its images inside, and a source map back to our files. Our code is not minified, so the published file stays readable, and the browser's developer tools show the TypeScript when debugging on a phone. A new library is just `npm install` and an `import`. After an app update the phone downloads Leaflet again with it (about 42 KB), accepted rather than a second build entry.
- **Leaflet through one gateway.** Only `src/leaflet.ts` imports Leaflet and exports it; every other file writes `import { L } from "./leaflet.ts"`, and the compiler refuses a global `L`. Every Leaflet call is listed in `docs/ARCHITECTURE.md`, "Leaflet API", against the [Leaflet 1.9.4 API reference](https://leafletjs.com/reference.html). **Planned later:** Leaflet 2.0 (still in beta when checked: 2.0.0-beta.5, November 2026); only `src/leaflet.ts` and the calls whose API changed would need updating.
- **Libraries** come from their official npm packages, at exact versions written only in `package.json`, with their files' checksums in `package-lock.json`; `npm ci` installs exactly those, with install scripts off. They are packed into the app's own files, never edited, and never loaded from another website while the app runs.
- **Prefer a proven library to new code.** When a well-known, official, permissively licensed, well-tested library does exactly the job, the agent offers it to the owner (what it does, its size, its license, and what deps.dev shows), and the owner decides: it has fewer bugs than new code, and leaves less of our own code to review. A library the phone runs is weighed against its size and battery use (section 13.8).
- **A library the phone runs follows the app's limits.** It may not reach other websites, download code or data, or send data without the owner's approval: the security policy (section 14.3) enforces this whatever the library tries, and a new address needs a reviewed change to `index.html`. Two more limits the policy does not cover, so the agent checks them first: it must not show outside text as HTML (Leaflet's popups use `innerHTML`, so the app gives them elements built with `textContent`), and it must not need code built at run time (such a library is used only in a form compiled by the build, like Ajv). Build and test tools run outside the policy; exact versions, checksums, install scripts off, and review cover them. The steps are in the skill `adding-libraries`.
- **Updates never change an API by themselves.** Dependabot proposes newer stable versions once a week, as pull requests reviewed like any other ([CI.md](CI.md), section 2.4): never a beta, a version younger than 14 days, or a major version, and for a library the phone runs (Leaflet) only patches. A minor adds to an API and a major breaks it, so either comes only as a planned pull request. The agent looks for them (`npm outdated`) whenever it works with a library, and offers one to the owner when it may be worth it (performance, battery, a security fix), with what it brings, what it breaks, and a recommendation; the owner decides. A refused or postponed version is noted in the pull request and offered again no sooner than a week later, unless a security fix makes it urgent. Build tools never reach the phone, so their minor updates are proposed.
- **One source of truth.** A value used in more than one place (a version, an error code, a limit, a fixed message, a list of allowed values) is defined once and imported everywhere else. The trip format's version, for example, is written only as `FORMAT_VERSION` in `src/format/trip.ts`.
- **Code style is checked by the build:** ESLint, Prettier (lines at most 120 characters), and the license notice, on a laptop and on every pull request. Chosen as the counterpart of Python's PEP 8 with `black` and `flake8`: written rules, a formatter, and a checker. The limits are in `AGENTS.md`, "Code style"; breaking one needs the owner's approval, marked in the code.
- **Publishing on merge.** A workflow builds, tests, and publishes after each merge into main, and marks the release ([CI.md](CI.md), section 6). Chosen over committing the compiled files: the repository holds only what people write. Each release is a Git tag `v<version>` and a GitHub Release with the built `site/` attached: a permanent copy of exactly what the phones received, since GitHub Pages keeps only the latest. A merge that does not change the app makes no release.

### 13.8 Performance

The phone has two budgets: time and battery. The app's code runs in short steps between screen redraws, about 16 ms each; past about 100 ms a tap feels slow (`docs/reviews/background.md`, section 7). The battery goes mostly to the screen, GPS, and work done while nobody looks.

- **Event handlers are short.** A tap, a GPS position, or a map move finishes in a few milliseconds; heavy work moves out (`setTimeout`, `requestAnimationFrame`, a Web Worker), as a Linux interrupt handler defers to a bottom half.
- **No repeated work on frequent events.** The app reacts to `moveend`, not to every step of a move, and never to every finger movement, with one exception: the tray follows the finger while it drags the handle, as in Google Maps, because a sheet that jumps only when the finger lifts feels broken. The finger's event only keeps its place; the sheet moves at most once per frame (`requestAnimationFrame`), with `transform` only, and only while a finger holds the handle (GUI.md, UI-12).
- **Battery:** no polling; GPS only while the user asked for it ("My location", navigation); work stops while the app is hidden. Navigation adds its own measures (section 7.3.1).
- **No heavy logging** in handlers that run often.
- **Every optimization is a design decision:** a new one, or a rule that trades speed or battery for something else, is written here with its reason, and as a rule in `AGENTS.md`, in the same pull request.
- **Readable code first.** The code is reviewed line by line by people who are not JavaScript experts, and most of it runs rarely, so it is written plainly (`AGENTS.md`, "Readable code"); where the plain form would be slower or use more memory, the faster form is kept, with a comment saying why.
- **Split only when it helps the reader.** Many short functions across many files make a reader jump to follow one path, which is harder to review and debug than one function read top to bottom. So code becomes its own function only when it is used in more than one place, or would break a size limit; a function aims at 20 to 30 lines, with a hard limit of 50 (`AGENTS.md`, "Structure").

## 14. Licensing, rights, privacy, and security

This chapter is a design guide, not legal advice. Before the app and the Trips repository are opened to people outside the trip group, the app owner should have it checked by someone qualified.

### 14.1 Respecting other people's rights

The app uses only components and data whose licenses allow it, follows every condition of those licenses, and gives visible credit.

| Component | Used for | License or terms | What the app must do |
| --- | --- | --- | --- |
| OpenStreetMap data | The street map | Open Database License (ODbL) | Show "© OpenStreetMap contributors" on the map, linked to OpenStreetMap's copyright page |
| OpenStreetMap tile server | Map images | Tile usage policy | Light use only: no bulk downloading or pre-loading for offline use, only the browser's normal caching. Heavy use may be blocked without notice; beyond light use, switch provider |
| FOSSGIS routing server | Walking routes | FOSSGIS usage terms | At most one request a second, no heavy use, credit with a link to report map errors. The app limits how often it asks for a route, re-routing included |
| Nominatim, OpenStreetMap's search | Searching places | Nominatim usage policy | At most one request a second for the whole app, no search-as-you-type, identify the app, show credit; results kept on the phone (section 8.4) |
| Leaflet | The map's code | BSD-2 | Keep its license notice |
| Ajv's helpers and fast-deep-equal | The trip checker on the phone (section 10.2) | MIT | Keep their license notices: the build publishes them with the app |
| PMTiles and its Leaflet reader (Protomaps) | Reading offline map files (section 7.4) | BSD-3 | Keep their license notices |
| The offline map data | Offline map files | To check before building offline maps: OpenStreetMap data (ODbL) in PMTiles form | Credit "© OpenStreetMap contributors" and the provider, on the map and in Settings → About |
| Material Design Icons (Pictogrammers) | The icon set | Apache 2.0, a few icons under their own licenses | Keep the license text and notice; check each icon's license before each release |
| The app's icon and the start screen's globe (`app-icon/`) | The home screen and the start screen | MIT, like the app: drawn for the app from no other picture; the globe's land is made-up shapes, not a real map | Nothing more: each carries the license notice |

**Rules**

- **A notices file.** `NOTICES.md` lists every outside component, its source, its license, and its license text; the app shows the same list under Settings → About.
- **New components only with a compatible license:** permissive and compatible with the app's own. An automatic check on every pull request lists the licenses of all components and stops the merge on an unknown or incompatible one.
- **Pictures and fonts only from trusted sources.** Nobody can tell who owns a picture by looking at it, so a new picture or font comes only from a source on this list, named in the pull request: **drawn for the app** (MIT); **Material Design Icons** by Pictogrammers (Apache 2.0); **Google Fonts** (SIL Open Font License), if a font is ever needed. The reviewer checks that the source is on the list. Anything else (never "found on the internet", never a screenshot) needs the owner's explicit decision, with its license recorded here and in the notices first.
- **No copied code.** Code is written for this project, or taken from a component under its license. Claude is instructed not to copy code from other projects.
- **The app's license is MIT.**
- **A license notice in every file we write:** `SPDX-License-Identifier: MIT`, then "Copyright (c) <year> The Trip Map authors", with the year the file was first written, in the format's comment (`//`, `#`, `/* */`, `<!-- -->`). It may follow `<!doctype html>` or `<?xml …?>`; in a skill it follows the `---` header block. It covers code, pages, styles, settings (`.yml`), drawings (`.svg`), and documents (`.md`). Not covered: short lists with no file ending (`AUTHORS`, `CODEOWNERS`, `.gitignore`); JSON, which allows no comments (`package.json` says `"license": "MIT"`); `package-lock.json`; and the `LICENSE` files. `tools/check-headers.ts` stops a merge if a file has none. Outside files keep their own notices and are never marked as ours: the libraries (packed into `site/js/`, their licenses in `site/licenses/`) and the icons in `icons/`.
- **The authors.** "The Trip Map authors" are the people in the `AUTHORS` file; each keeps the copyright in their own contributions, and adds their name in their first pull request. Code written with an AI tool is credited to the person who directed and reviewed it; the tool is named in the commit (`Co-Authored-By`), not in `AUTHORS`. The name never changes as people join, so no notice ever needs changing.
- **Contributions.** Anyone who sends a pull request agrees that it is published under the app's license, as `CONTRIBUTING.md` says.
- **The name.** Before the app is announced, check that "ZiziTripo" is not someone else's registered trademark.

**Data in trips**

- **Descriptions are written in the author's own words,** never copied from websites, guidebooks, or review sites.
- **Nothing is copied from Google Maps:** no place data, descriptions, reviews, opening hours, or photos.
- **No ratings or reviews are copied** from Google Maps, Tripadvisor, or any review site, not even one star number with credit: their terms forbid storing them, and a copied number goes stale. A description may say in its own words what visitors think, when that was checked at the time of writing (section 8.6). A link to the site's page on Google Maps is allowed: it copies nothing (section 6, item 11).
- **OpenStreetMap facts** (addresses, opening hours) may be used, with the credit "© OpenStreetMap contributors"; a public trip built substantially from OpenStreetMap data may have to be shared under the ODbL.
- **No photos** are part of the trip format, so no image rights arise.
- **Public trips** are published under **CC BY 4.0**: anyone may reuse them, with credit. The maintainer confirms they have the right to share the content; the notice is in the trip's `copyright`, `license`, and `credits` (section 10).

### 14.2 Privacy: keeping private information safe

#### Before anything leaves the phone

Before the app sends, shares, or saves anything outside its own storage, it shows **who will see it, and what**, and asks to confirm. The same screen is used every time; the stronger the exposure, the clearer the warning.

| Operation | Who will see it | What could be private | The warning |
| --- | --- | --- | --- |
| **Share my location** (section 9.4) | The group, for 15 minutes | Where the user is, for example their home | "Your group will see where you are now, for 15 minutes. Don't share from home or another private place." With the spot on the map |
| **Start a group** (section 9.2) | Everyone the user invites | Their own sites and notes, such as their home or a booking | "Everything in this trip will be shared with the group, including the sites you added", with the privacy check's findings |
| **Send an invite link** (section 9.3) | Whoever receives the link | Nothing secret, but the wrong person could ask to join | "Send it only to the person you're inviting. You'll approve them before they can join." |
| **Approve a join request** (section 9.3) | The new member | The whole trip, from now on | "**Tamar Levi** will see the whole trip and future changes. Approve only if you know them." |
| **Save trip to phone** (section 3.4) | Anyone who later gets the file | Everything in the trip | "This file holds the whole trip, including your own sites. Anyone who gets the file can read it." |
| **Send feedback** (section 13.5) | The app's maker | Whatever the user writes | "Your message goes to the app's maker. Don't include personal details." |

- **The title says who will see it:** "Your group will see…", "Anyone with this file…".
- **It shows what exactly:** all of the trip's text, with the privacy rules' findings highlighted (section 10.2).
- **Your phone and e-mail** (when starting a group): two optional fields, which the phone may fill in itself, so the checker can find the user's own number and address in the trip (rules P1, P2). Used for this check only: never kept, never sent.
- **"Confirm" and "Cancel",** with Cancel as the default.
- **Near a private place:** when sharing a location within about 100 m of a "Group only" site (such as the apartment) or a site named "home", the warning adds "You seem to be near *Apartment*."

#### What the app keeps on the phone today

- **When the install card was closed** (a time, in the browser's local storage), so the card stays hidden for 7 days. Nothing personal, never sent. Installing the app removes it, and so does clearing the browser's data. While the card shows, it stops Chrome's own install banner, so there is one place to install.
- **The open trip** (the trip file's text, in local storage under one key), so the trip opens again without a connection. One trip only, replaced by the next one, until "My trips" (plan PR 17) moves trips to the app's database (section 3.3). It never leaves the phone. It is checked again after each app update, and otherwise only read (section 10.2).
- **The legend choice** for the open trip: the active legend and the IDs of its hidden entries. IDs only, never sent, and only for the trip it was made for. Since another site could write it (below), the app reads it field by field and drops anything else; a list of more than 1000 hidden IDs is refused whole, since a legend has at most 51 entries and searching a planted list could freeze the start-up.
- **Where it is kept:** under the app's origin, `projects-rs.github.io`, which every Pages site of the organization shares (section 15, question 6), so any of them could read it, and so could every item added here later, until the app has its own domain. Such a site could also write the kept trip and the version that accepted it, and the app would show that trip unchecked until the next update: an accepted risk, since only the app and `trip-db` (which holds only trip files) are published (section 12.1).

What the app will keep later (trips, settings, backups) is in section 3.3.

#### Keeping private information out of trips

No trip that others see holds private information. What counts as private, and the rules that look for it, are in section 10.2 (rules P1 to P7, a draft, built in release C). Descriptions are free text, so no single measure is enough; the app uses several layers:

| Layer | What it does |
| --- | --- |
| The format | No fields for personal data: no private phone, e-mail, or names, and no dates of travel. `phone` and `email` hold a public place's number and address. A site's `note` may hold private text, so it stays on the phone and in a group, and a public trip may not have one (rule I11) |
| The user's own details | Before a trip is shared, the user may type their phone and e-mail, so the checker finds them for certain (P1, P2); used once, never kept |
| The checker | In a group or public trip, the privacy rules block or ask; `trip-db`'s check runs them again for every public trip |
| Review before sharing | Before a trip is shared with the group, the app shows all its text and the findings, and the person confirms: it catches what no rule can, such as someone's own home or a name |
| AI instructions | The trip rules for AIs forbid private information, and ask the AI to run the checker (section 8.6) |
| Public trip oversight | The app owner reviews every maintainer's pull request (section 12.1); anyone can "Report this trip"; the owner can hide a trip at once |
| Reports and feedback | Never include the user's location, local sites, or trip content (section 13.5) |

#### What leaves the phone

The user's GPS position stays on the phone, with four exceptions, explained in the app's privacy notice under Settings → About (the phone's own permission prompt asks for location; the app adds no screen of its own):

- **"See on Google Maps"** (step 15) sends the site's name and position to Google when the user taps it; it is shown only on a trip's sites, never on the user's own or a group's (section 6, item 11).
- **The WhatsApp button** tells WhatsApp (Meta) the place's number when the user taps it; nothing is sent before the tap (section 6).
- **In-app walking routes** send the start point (the user's position) and the destination to the routing server, which keeps the request in its log. So does opening a site card while the blue dot is on, for its walk line (section 6), for every site, the user's own and a group's included (the owner's decision: the server learns only the two positions, and the walking time to the apartment is worth it; unlike "See on Google Maps", which is kept to public sites). The app asks at most once a second, and keeps recent answers, so the same walk is asked once.
- **Map images** are requested from the map server (today OpenStreetMap's) for the area being viewed. Each request carries the area and the phone's internet address, so the server can tell roughly where the user is looking; after "My location", that is the area around the user. Every online map works this way. An offline map (section 7.4) sends no such requests.
- **Searching OpenStreetMap** sends the search words and the visible map area (section 8.4), from release B. A typed latitude and longitude is read on the phone and sent nowhere.

Nothing else about the user, their trips, or their group is sent anywhere, except what the user sends themselves through a messaging app (an invite, feedback, a report), and group trips, which go through Firebase, locked (section 9.5).

**Removal has limits.** Prevention is the main protection: once something is published, it may already have been seen or copied. GitHub keeps the history of every file, so removing private information from a public trip means rewriting the repository's history and asking GitHub to clear its cached copies; copies others made cannot be recalled. The app owner has a written procedure for this.

### 14.3 Security

The app must be safe to use. Nothing a user receives (a trip, a link, a shared change, an app update) may harm the phone or expose the user's data.

**What the app can reach.** The app runs inside the browser's sandbox: it cannot read the phone's files, photos, contacts, messages, or other apps, or install anything. It can reach only its own storage, and the location once the user agrees. So the worst case of a successful attack is limited to the app's own data on that phone (trips, local sites, group details, keys): harmful code could read and send that data away, track the location while the app is open, show fake screens, and damage trips, but could not leave the sandbox. That data is still worth protecting. Messaging apps protect messages in transit, not the app from harmful content inside them; the app protects itself, whatever way content arrives.

**Threats and protections.** Risk is how likely the threat is now (one small trip group), and once the app is public.

| # | Threat | Protection | Risk (now / public) | Good enough? | When |
| --- | --- | --- | --- | --- | --- |
| 1 | **Running code inside the app,** hidden in the text or a script link (`javascript:`) of a trip, change, or search result, from any source (a file, `trip-db`, a group member, an AI, OpenStreetMap) | Everything received is checked against the format first (section 10.2), shown only as plain text, and limited in size. The security policy (below) forbids any code that is not the app's own. **No link can run a script:** only `https://` links are accepted, checked again with the browser's own address reader just before a card shows them, and blocked by the policy if both checks failed. Trips are read as data only (`JSON.parse`, never `eval`) | Medium / Medium | **Yes** | Release A |
| 2 | **A link to a harmful website** (phishing, malware, scams) | The link rules and harmful-site lists, in four layers (section 14.3.2). The card shows the address before it opens | Medium / Medium | **Yes**: only a brand-new site no list knows can pass | Release A; the lists later (section 14.3.2) |
| 3 | Someone using an unlocked phone | The phone's own screen lock; an optional app lock with fingerprint or face, where the browser supports it. A lost phone in a group: the manager renews the group key (section 9.6). Malware on the phone, or a phone with its protections removed, is beyond what any web app can defend | Medium / Medium | **Partly** | Release A; renewing the key in release C |
| 4 | Data lost or damaged on a phone | Saved data is checked when loaded; the backup and "Save trip to phone" keep a copy (sections 3.3, 3.4) | High / High | **Partly:** changes not yet backed up are lost after a wipe | Release A, step 5 |
| 5 | A former member, or whoever holds an old backup or a lost phone, keeps the group key and goes on reading the trip and every shared location unnoticed | "Renew the group key" (section 9.6) | Medium / Medium | **Yes,** once built | Release C, step 13 |
| 6 | A backup file holds the group key and the manager token, and ends up in Downloads, a chat, or a computer | Every backup is locked with the user's backup password (section 3.3) | Medium / Medium | **Yes** | Release A, step 5 |

**The browser security policy** (threat 1). `index.html` holds a Content Security Policy, as a `<meta>` line before anything else, since GitHub Pages cannot send it as a header. **This table is the policy:** a test fails if `index.html`'s policy differs from it by one rule, or allows inline code, `eval`, or `*` (`tests/security-policy.node.spec.ts`), so a pull request cannot loosen the policy without changing this section.

| Rule | Means | Why |
| --- | --- | --- |
| `default-src 'self'` | Anything not named below comes only from the app's own address | A safe starting point |
| `script-src 'self'` | Only the app's own script files run: no inline code, no code from another website | Code hidden in a trip, a link, or any outside text can never run, even if it got past every other check |
| `style-src 'self'` | Only the app's own style files | Outside text cannot restyle the page to mislead |
| `img-src 'self' data: https://tile.openstreetmap.org` | Images from the app, from OpenStreetMap's map server, and inline `data:` images | The map images; Leaflet swaps a map image it stops loading for a tiny blank `data:` image. An image cannot run code, and a `data:` image is already inside the page, so no website learns anything. A common setting for map apps |
| `connect-src 'self' https://routing.openstreetmap.de` | The app's code may ask only its own address, and the FOSSGIS routing server for walking routes (section 7), for data | Nothing is sent elsewhere by accident; each new service (search, Firebase) is added by the pull request that brings it |
| `font-src 'self'`, `manifest-src 'self'` | Fonts and the manifest from the app only | Nothing else is needed |
| `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` | No plugins, no changing the page's base address, no form sent anywhere | Closes old ways around the rules above |

Phone tests plant a script in the page and check that the browser refuses it, check that the app itself breaks no rule while showing the map and "My location", and record every request the app makes while used, failing if any goes anywhere but our own site and OpenStreetMap's map server (`tests/install-and-security.spec.ts`): a tracker, an analytics script, or code that sends data elsewhere turns it red. Its list of allowed places changes only with this section.

**Framing is not blocked yet** (risk low). Stopping another website from showing the app inside its own frame and tricking the user's taps ("clickjacking") needs `frame-ancestors`, which works only as a header; GitHub Pages sends none, and a `<meta>` policy cannot hold it. Little harm today, with no action a hidden frame could misuse. To fix in release C (section 15, question 8).

**Outside code we take.** We cannot stop a library's or an action's account from being hijacked; we decide what we take and when, and keep their code from running where it need not:

- **A 14-day wait** before Dependabot proposes a version: most hijacked releases are found and removed within days.
- **The lock file:** `package-lock.json` lists every package with its SHA-512 checksum; `npm ci` installs exactly those files, and a build stage checks that each comes from `https://registry.npmjs.org/` ([CI.md](CI.md), section 3).
- **No install scripts:** `.npmrc` sets `ignore-scripts=true`, so no package runs code while installed. A package that needs one needs the owner's approval.
- **Registry signatures:** `npm audit signatures` refuses a package not signed by npm.
- **Dependency review:** GitHub fails a pull request that brings a version its advisory database lists as vulnerable or harmful.
- **deps.dev before a new library:** its known vulnerabilities, its OpenSSF Scorecard, and how many packages it pulls in (skill `adding-libraries`).
- **Pinned actions and test image:** every action by its commit ID, not a movable label such as `@v4`, and Microsoft's official Playwright image by its digest, so a changed image under the same name is refused. The image runs only the build and the tests: it never publishes and holds no key.
- **Hand edits are suspicious:** a change to `package-lock.json` or an action's commit ID is accepted only from Dependabot, or with the `package.json` change that explains it; a hand-edited pin may name an imposter commit from a fork.
- **Accepted risk:** a hijacked release nobody notices for more than 14 days that passes the tests and the review. Every project that uses outside code shares it; few libraries on the phone keep it small.

**Other measures**

- **Only two jobs can write:** `publish` (to GitHub Pages) and `release` (tags and releases), in the publish workflow, from `main` only, after a merge that required passing checks and a CODEOWNERS approval. Every other check on GitHub only reads ([CI.md](CI.md), section 8).
- **CodeQL,** GitHub's code scanner, reads our TypeScript and workflows on every pull request and on `main`, looking for outside text that could become HTML or code, workflows that run text from a pull request as a command, and too-wide permissions. It is an owner's setting with no file of ours, and records its findings in the Security tab with GitHub's own permission.
- **Security tests** are part of the automated tests (section 13.4).
- **A security review before each release,** by a reviewer who did not write the code, with only this chapter and the code; its findings are fixed before publishing. For a sensitive pull request, the same kind of review comes before the human review (section 13.6).
- **Checks by hand:** what no machine checks (outside scans of the live site, open alerts, the repository's settings, account safety) is listed in `docs/manual-checks.md`, with when to do each.
- **A human security expert** reviews the app once before it is opened to the public. This may cost money.
- **Reporting a weakness:** `SECURITY.md` says how to report a problem privately, and promises a reply.
- **No absolute guarantee:** these measures make an attack hard and limit the damage.

### 14.3.1 The phone's inputs and outputs

| # | Channel | Risk | Rule |
| --- | --- | --- | --- |
| L1 | GPS | Reveals where the user is (section 14.2) | Used only while the app is open, after the user agrees; never stored in trips, exports, backups, or reports |
| L2 | Camera | Low | Only while the QR scanner is open; frames are read on the phone, never kept or sent (section 9.3) |
| L3 | Voice directions | Bystanders hear the destination | Off by default; earphones suggested when turned on |
| L4 | Screen | Shoulder-surfing, photos | "Show this only to the person joining" on the QR screen; QR codes hold no key |
| L5 | Clipboard | Other apps can read what is copied | Keys, tokens, and group IDs are never copied; the card's Copy writes only a site's name, address, website, and phone, when the user taps it (section 6.1); "Paste trip" and "Paste invite" read only when the user taps Paste |
| L6 | Share menu and files | Sent to the wrong person | The warnings of section 14.2; backups locked (threat 6) |
| L7 | Screen kept on | Battery | Only during turn-by-turn navigation |
| L8 | Microphone, contacts, photos, Bluetooth, notifications | None | Never asked for |
| L9 | Addresses inside trips | A trip's author learning who opened it, and from where | The app never loads anything from an address inside a trip: links open only when tapped, after showing the address, and trips hold no pictures |

### 14.3.2 Checking links

Every rule about links is decided here, once: the rules, the lists of harmful websites, dead links, where each check runs, and when it is built. The checker's other rules are in section 10.2, which points here (rule I13). Links are checked in four layers, so a harmful link is caught whichever way it arrives.

#### Part 1: rules the checker applies itself

These need no outside service, so they run everywhere the checker runs: on the phone for every trip, site, and change, and on GitHub. A link that breaks one is rejected, except a lookalike address, which is asked about. A link is checked in order, and only the first rule it breaks is reported.

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| R1 | Only `https://` links (in the schema) | Error | `javascript:…`, `http://…`, `intent://…` (threat 1) | Site "Café X": links must start with https://. |
| R2 | No bare internet addresses | Error | `https://185.23.4.9/menu` | Site "Café X": this link is a bare internet address, which hides where it goes. |
| R3 | No link shorteners | Error | `https://bit.ly/…`, which hides where the link goes | Site "Café X": this link uses a link shortener, which hides where it goes. |
| R4 | No hidden user names in the address | Error | `https://booking.com@evil.com`, which really goes to evil.com | Site "Café X": this link hides a name before "@"; it really goes to evil.com. |
| R5 | No unusual ports | Error | `https://example.com:8080/` | Site "Café X": this link uses an unusual port (:8080). |
| R6 | Lookalike addresses are asked | Ask | `bookіng.com` with a Cyrillic "і" (an international address, shown in its real form) | Site "Hotel": this link's address uses unusual letters. It really goes to xn--…; is that right? |

When every question in a report is about a site's link (today R6), the report offers **Remove the link** (recommended), next to **Open anyway** and Close: the trip opens without those links, and is kept without them, so the question does not come back. A question about anything else, such as a door code, offers only Open anyway and Close.

**Dead links** are a nuisance, not a danger: they are checked on GitHub only, for public trips (layers 1 and 2), because the app must not contact other websites.

#### Part 2: lists of harmful websites

| Service | What it knows | Used in |
| --- | --- | --- |
| Google Safe Browsing (v5) | Phishing, malware, and unwanted software | All layers |
| VirusTotal | One question checks a link against more than 70 antivirus engines and lists | Layers 1 and 2 only: its key must stay secret |
| URLhaus (abuse.ch, with Spamhaus) | Links that spread malware | Layers 1 and 2 only: its key must stay secret |

Each finds new harmful sites through its own sources, so a site one list does not know may already be on another. (PhishTank accepts no new users; OpenPhish adds little beyond VirusTotal.) Google Safe Browsing and VirusTotal's free service are for non-commercial use only, which fits a free app; if the app ever earned money, both would move to paid plans. VirusTotal allows 500 questions a day, 4 a minute, so the weekly check is spread over the week. Warnings must say "may be harmful" and name Google Safe Browsing, with a link to its advisory.

#### Part 3: the four layers

| Layer | When | What | Result |
| --- | --- | --- | --- |
| 1. GitHub, before publishing | Every pull request to `trip-db` | R1 to R6, Google Safe Browsing, VirusTotal, URLhaus | A harmful link fails the check, so the pull request cannot be merged |
| 2. GitHub, every week | Every link in every published trip | The same three services; a safe link can turn harmful later, for example when its domain expires and someone else buys it | An issue for the app owner; the link is marked "not checked" until fixed |
| 3. The phone, when something arrives | Every time data with a link arrives or changes: a trip opened or downloaded, a group update, a site added or edited (from search or an AI too). Only new or changed links; a link checked in the last 7 days is not asked again | R1 to R6, and Google Safe Browsing. Group sites are checked on the phones, before sending and on arrival, never in Firebase, which cannot read them | See part 4. Offline, or no answer: the link is marked "not checked yet" and checked later; nothing is blocked only because a check could not run |
| 4. The browser, when the link opens | Always | Chrome's and Safari's own protection | A last layer, not ours |

Layer 3 exists because trip files added on the phone, group trips, and the user's own sites never pass through GitHub. Its privacy: the app sends only short hash prefixes of the links, from which Google cannot tell which link was checked, through Google's privacy relay (Oblivious HTTP), which hides the phone's internet address (section 15, question 9). The Safe Browsing key in the app cannot be secret, so it is limited to the app's own address.

**When each part is built**

| Part | Built in | Its tests |
| --- | --- | --- |
| R1 to R6 | Done (plan PR 7) | One broken link per rule, with its exact message; a lookalike asked, not refused (`tests/check-trip.node.spec.ts`) |
| Layer 4 | Nothing to build | — |
| Layer 3 | Plan PR 30, before release C, after question 9 is settled | Google's official Safe Browsing test addresses, answered by a fake server (section 13.4); offline, a link stays "not checked yet"; a harmful link is blocked and the choices of part 4 are offered |
| Layers 1 and 2 | Release E, with the maintainer app | Each list's official test address; a dead link |

Until plan PR 30, a link the user adds is checked against R1 to R6 only, and the browser protects when it opens.

#### Part 4: when a harmful link is found

The link is **blocked at once**: it cannot be opened from the app, and the card shows "⚠ This link may be harmful (Google Safe Browsing)" with its address. The app asks:

| Choice | What happens |
| --- | --- |
| **Remove the link** (recommended) | The link is deleted; the site and the trip stay |
| **Delete the site card** | The site is removed from the trip (in a group trip, for every member) |
| **Delete the trip** | The trip is removed from the phone, after the usual warning and backup offer (section 3.3). While a trip is being opened or downloaded, this reads **"Don't open this trip"** |
| **Keep it blocked** | Nothing is deleted; the link stays blocked, and the app asks again next time |

Then: in a group trip, removing the link or site is shared like any change, protecting the others; for a public trip, the app offers **"Report this trip"** (section 8.5), so a maintainer fixes it for everyone; for a file someone sent, the app suggests telling the sender. A link not yet checked has a small "not checked" mark, and every link shows its full address before it opens.

**What is left:** a harmful site so new that no list knows it. The link rules, the address shown before opening, and the owner's review of public trips still apply, and a link found harmful later is handled the same way the next time the trip opens.

### 14.4 Security checklist

**For the app owner, once**

1. **GitHub account:** a strong, unique password kept somewhere safe at home, and two-step sign-in with an authenticator app, not text messages.
2. **Recovery codes** kept somewhere safe and offline.
3. **The e-mail account** linked to GitHub: two-step sign-in, since it can reset the GitHub password.
4. **Repository settings:** branch rules, security alerts for outside components, and warnings for keys pushed by mistake.
5. **Claude account:** a strong password. Every few months, check which apps have access to GitHub, and remove those no longer used.
6. **Phone:** a screen lock (PIN, fingerprint, or face), since it holds the two-step sign-in; phone and browser kept updated.
7. **Computer** used for GitHub: updated, with a screen lock.

**For every change**

8. Merge only when the automated checks pass.
9. Read the summary of the change, and ask for an explanation of anything that touches security (keys, links, the security policy) before merging.
10. Never turn off the branch rules, not even once.
11. Never put a password or key in the repository.

**For every release**

12. Try it first with "Try new versions first" on an Android phone and an iPhone, then mark it ready (section 13.2).
13. Run the security review (section 14.3), and fix what it finds.
14. Publish deliberately, at a time when problems can be watched and fixed.

**Ongoing**

15. Act on GitHub's security alerts: update the component and publish a fix.
16. Answer reports of weaknesses.
17. Keep backups of the repositories and saved trips.
18. Never give anyone, Claude included, the GitHub password or a publishing key.

**If something goes wrong** (a one-page plan kept in the app's repository):

19. Change the GitHub password and sign out all sessions.
20. Replace the access keys.
21. Publish the last good version again ([CI.md](CI.md), section 6).
22. Tell the users through WhatsApp.

**For users** (in the app's help): open the app only from its official address, since a lookalike may be a fake copy; open invite links only from people you know; turn on two-step verification in WhatsApp; keep the phone locked and updated.

## 15. Open questions

Only questions still open are listed. Decided questions are written in the sections they concern, and in the history.

1. **The name and the icon before the app is announced.** The app is called **ZiziTripo**: a web search found no other app or product with that name (the nearest, Tripitizi, is a different travel planner). The phone shows it: the page title, the name under the home-screen icon, and the app's texts. The address (`/trip-map/`), the repository, the names the app stores its data under, and the copyright holder ("The Trip Map authors") keep the old name, so installed apps, saved trips, and links keep working. **Left:** the trademark check (section 14.1); and the icon, whose blue and map-with-pin look are close to Google Maps' (the start screen's globe uses the same colors, so check it with the icon).
2. **Publishing from a group trip.** The app sends no trip to the public trips (section 8.5), and a member should not send a group trip to a maintainer alone. Later, a group might agree to offer its trip, or some sites, to a maintainer, for example with every member's approval. Without a member list or a server the app cannot tell when everyone has approved, so this needs its own design.
3. **Keeping a user's data when the phone loses it.** A web app's data is not in the phone's own backup (iCloud, Google), so a new or reset phone, or the browser's cleanup without persistent storage, loses every trip. Public and group trips can be fetched again (section 3.3), but a trip made on the phone and unsent local changes survive only in a backup file the user remembered to save; and if every member of a group loses the key, the group's copy in Firebase can no longer be read. **Proposed, not decided:** an opt-in automatic backup to Firebase, like a group of one: locked on the phone with a key made from the backup password, so the server holds only unreadable data; found again through the restore link; refreshed while the app is used, deleted after long disuse or by "Delete my backup"; holding the keys of the user's groups too, so any one member can bring a group back. **To weigh:** users' data on a server, even locked (section 14); a forgotten password loses the backup for good; Firebase's cost and rules; and whether a store app wrapping the same web app would serve better.
4. **AI-aided trip generation: design it from scratch** before release E (section 8.6): how a newcomer first hears of it, how the AI learns the trip format, and whether the app should guide the user step by step.
5. **The owner's bypass of the `main` ruleset** (risk medium). While the owner is the only approver, the owner merges with the ruleset's bypass, which skips the checks and the approval (section 12.3); PR #12 was merged that way with its checks still running. Whoever controls the owner's account, or a harmful tool on the owner's laptop with its stored git login, could put code into `main`, and onto every phone, with no review. **The fix:** at least one approved member in `CODEOWNERS`; then the bypass is removed. **Until then:** the bypass is set to "Always" (Settings → Rules → Rulesets → Protect-main → Bypass list), so the owner's account could also push to `main` directly, though the owner never does (AGENTS.md: never commit to `main` directly); "For pull requests only" would close that; checks are waited for before merging; and the owner's account has two-step sign-in with a passkey.
6. **Group keys on a shared origin: decide before release C** (risk high from release C). A browser's security boundary is the origin, `https://projects-rs.github.io`; the path `/trip-map/` does not count. So every Pages site of `projects-rs` is the same site to the browser: its pages could read and change the app's stored data, and the policy's `script-src 'self'` trusts its scripts too. **Closed for now:** only `trip-map` and `trip-db` publish Pages, and Pages on `trip-map-test` is off (section 12.5); today the app stores only the install flag, the open trip, and its chosen legend, none of which is a key or a token (section 14.2). **Open:** from release C the phone stores each group's key and write token, so one page published by mistake on `projects-rs.github.io`, or a harmful file slipped into `trip-db`, could read them. **To decide:** give the app its own domain or subdomain, the only fix for shared storage; until then, narrowing the policy's scripts to `https://projects-rs.github.io/trip-map/` would stop another site's scripts running in the app, but not its pages reading the data.
7. **Library updates are trusted, not read** (risk medium, accepted for now). A Dependabot pull request shows version numbers, not the library's code, and one person approves everything. It is covered by the lock file's exact versions and checksums, npm's signatures, the 14-day wait, the dependency review, deps.dev before a new library, and the full build and tests on GitHub (section 14.3), and by testing a new library version only on GitHub, never on a laptop, where its code would run with the owner's git login. **Could lower it further:** a second approver (question 5); a service that reads each new version's code for harmful behavior, such as Socket (`socket.dev`, free for public repositories), which needs an outside app with access to the repository: not now, with few libraries.
8. **Framing ("clickjacking"): fix in release C** (risk low now). Another website can show the app in an invisible frame and make the user tap its buttons unknowingly. The standard protection, `frame-ancestors 'none'`, works only as a header: GitHub Pages sends none, and the browser ignores it in the page's `<meta>` policy (section 14.3). Little harm today; from release C the app has "Leave group", invites, and sharing. **The fix:** the app's own domain (question 6), whose server sends the header; or, sooner if needed, a check in `src/main.ts` that shows only "Open ZiziTripo" when the app finds itself in another website's frame.
9. **Google's privacy relay for Safe Browsing: settle before plan PR 30.** Layer 3 of section 14.3.2 asks Google Safe Browsing through Google's privacy relay (Oblivious HTTP), so neither Google nor the relay learns which link a user checks, or who asks. First check: that Google offers the relay to an app like ours, on what terms and cost, what the security policy must allow, and what to do if it is unavailable (for example, layer 4 alone, or checking only links of trips that came from outside).
10. **A test that keeps the checker's rules and the design in agreement.** Nothing compares the rule names in sections 10.2 and 14.3.2 (I…, S…, P…, R…) with the code and its tests: removing a rule's code and test would leave the design promising a check that no longer exists. **Proposed:** a test on every build that reads the rule names from the design's tables, from the checker's code (`rule: "I7"`), and from `tests/check-trip.node.spec.ts`, and fails, naming the rule, when they disagree; rules not built yet are marked in the design with the plan PR that builds them. About 40 lines. **To decide:** when (its own pull request, or with plan PR 8).
11. **Checking trips for bad language.** An idea: when maintainers other than the owner add trips (release E), the checker could ask about bad language in a trip's texts, in English, Hebrew, Spanish, Portuguese, French, and German, with word lists made by others, each with its license and credit (section 14.1). **To decide before release E:** whether, which languages, and which lists.
12. **A long trip list: read the registry in parts.** The app downloads the whole `registry.json` each time the list opens, about 300 bytes per trip: fine for a thousand trips, slow at ten thousand, too large at a hundred thousand. `trip-db` is plain files with no server to ask for "only Israel", so reading in parts means splitting the registry into files downloaded when needed, for example a top file with the countries and one file per country. The list also shows at most 200 trips (`MAX_TRIPS` in `src/download-trip.ts`, a guard against a huge or harmful registry) and silently leaves out the rest; the limit should apply to one country's list, not the whole registry. **Ideas for many trips:** a small list per country; each country's trips packed into one `.json.gz` when `trip-db` is published (GitHub Pages publishes at most 1 GB, about 20,000 trips of today's size); and at a large scale, public trips in a database such as Firebase, with its own screen for approving changes. **To decide** when the list is split by region and country: `tools/trip-db-tools.ts` writes the registry (plan PR 31), and the trip list shows it by region and country (plan PR 25, step 2).
13. **Checking that a trip's positions match its country and city.** A new checker rule (section 10.2), level Ask: a site far outside its trip's country or city is probably a mistake, such as Haifa's museum placed in Spain. For the country, a table with one box per country (its lowest and highest latitude and longitude) catches such mistakes; exact borders would weigh several megabytes, too much for a phone. For the city, its center and a radius, for example 30 km. Keyed by `place.country`. It needs outside data, so its source, license, and credit come first (section 14.1). **To decide:** when, and from which source.
14. **More sources for the positions of restaurants, bars, cafés, and shops.** They are used once their licenses are checked and fit. OpenStreetMap often lacks such places, and AI-made trips (question 4) will need them most. Two sources allow keeping and publishing positions: Overture Maps (CDLA-Permissive-2.0) and Foursquare Open Places (Apache-2.0), both with credit; Google, Apple, Bing, and HERE do not. Their positions are sometimes guessed from the address, so they would be a second source only, for changing places only (section 10.1), taken only when: two independent sources agree within about 30 meters; the source's address is the site's, and OpenStreetMap finds that exact building close by; and the source's confidence is high and the place is not marked closed. A site that fails is left out. **Open:** a tool to read their data (large files by area, not a search service); whether their licenses fit the trip's license, and how they are credited; the exact distances.
15. **The language of public trips.** For now public trips are in English only (section 12.1). **To decide:** trips in other languages (the place's or the user's), how a trip in several languages is stored (a name in another language is a new, separate field, section 10), and how the trip list shows a trip's language.
16. **The maintainer app** (section 12.6): one command, or an app with screens, and what it does beyond checking a trip, giving it its `uid`, and placing its file. Designed in release E.
