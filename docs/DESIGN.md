<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Trip Map — App Design

The app is called **ZiziTripo**: the name the phone shows (section 15, question 1). "Trip Map" stays the project's and the repository's name.

A web app for phones that shows the sites of a trip on a real street map, with custom pins, several legends, site cards, and walking navigation. The app is not tied to any trip: each trip is a separate trip file that is shared on its own.

Status: version 1 (basic map) is built. Everything below describes the version 2 design. All proposals and assumptions were approved by the app owner. Remaining open questions are listed in section 15. The build plan is in section 13. Group trips (section 9) are built in release C, the AI toolkit in release E, and the big-screen layout (section 4.3) last, in release F: phones come first.


---

## 1. Goals

> **Decision: the trip model.** What people share is a **trip**: its sites, legends, and groups, shown on a map. All trips are public, in one Trips repository, and anyone can download any trip. A user changes a trip only locally, on their phone, and can ask for the changes to be added to the public trip; only the app owner approves. Sections 2 to 15 are being revised to this model, section by section.

Trips on the map:

1. Show a trip's sites on a real map with every street named.
2. A trip can group its sites by more than one legend, for example by Category and by Day, and the user can filter the map by any of them.
3. Tap a site to see its details and navigate to it. Do this inside the app where possible; other navigation apps are a choice, not the default.
4. Keep the app independent of any trip. Every trip is a JSON file. The app predefines no sites, legends, groups, or colors.
5. Hold several trips on one phone, and switch between them. Each trip keeps its own local changes. Plan comfortably on a laptop too, and use the trip on the phone (section 4.3). The phone always comes first.

Getting and changing trips:

6. Let anyone find and download any trip from a list of public trips, by country and city, with nothing but the phone's browser. Advanced users can also take trips directly from GitHub.
7. Let a user change a trip locally, on their phone only: add or remove sites, and add or remove legend entries.
8. Keep public trips simple: a public trip is a starting point the user makes their own, not a map kept up to date. Once downloaded, it changes only on the user's phone; for a newer version, the user downloads it again (section 3.1).
9. Let only maintainers, the people the app owner invites, add or change public trips, by pull request to the Trips repository; users send nothing from the app (section 8.5). Every public trip is checked on GitHub, for personal data too once that check is built (section 10.2), and the app owner reviews and approves it before it appears in the trip list.
10. Let an AI agent create a new trip from scratch, or update one, as a JSON file in the exact format the app accepts. The agent learns the format from the AI toolkit, public at one fixed address: a trip guide in plain words, a machine-readable schema, the icon list, and complete examples. The user just asks any AI to plan a trip for the app and answers its questions; the app's "Copy request for AI" gives one line with that address (section 8.6). One checker verifies every trip: in the app, on GitHub for anyone, and automatically on every pull request, where a trip that fails cannot be merged.
11. Let a user move a trip file in and out of the app, to edit it with outside tools such as an AI agent or a JSON editor.

Sharing:

12. Let a small group (for example the people on the same trip) share one trip in the app: every site and change reaches all members automatically, and members can show their location, only in a safe way (section 9). What is shared inside a group stays inside the group, and never reaches the public trip.

Platform and cost:

13. Install the app once, on its own, with no trips inside. After that, every trip is downloaded from within the app (goal 6). Installing needs nothing preinstalled: only the phone's browser, with no account, no app store, and no technical steps (section 3.1).
14. Update the app with no installation steps, and only after the user accepts.
15. Cost nothing to users, and as little as possible to the app owner: no servers of our own and no paid services, only the GitHub plan. Group trips use one hosted service, Firebase, on its free plan (section 9.5).
16. Keep private information out of public trips, and let users send feedback and problem reports without exposing it.

## 2. Main concepts

| Concept | Meaning |
| --- | --- |
| App | The program. One public address, the same for everyone. Installed on its own, with no trips inside (goal 13). |
| App owner | The single person who owns the app and its repositories, approves every change to the app and to every trip, and publishes new versions (section 12). |
| Trip | What people share: a JSON file with a trip's sites, legends, and legend entries, shown on a map. Every trip has a permanent identity, its `uid` (section 10). |
| Trips repository | The one place where all published trips are kept, on GitHub: `trip-db`, a private repository whose trips are published for everyone (section 12.1). Anyone can download any trip from it (goal 6). |
| Trip list | The list of published trips inside the app, by country and city. Built from the Trips repository; the user does not see GitHub. |
| My trips | The trips on one phone: downloaded from the trip list, received from a group, opened from a file, or started on the phone. |
| Local trip | A trip that exists only on one phone: opened from a file or started with "Start a new trip", and not (yet) in the Trips repository. |
| Legend | One way of grouping a trip's sites, for example Category or Day (section 5.3). |
| Legend entry | One item of a legend, with its color, for example "Architecture" in Category, or "Day 2" in Day. A site can be in several legend entries. |
| Local change | A change a user made to a trip on their phone only: a site added, changed, or removed, or a legend entry added or removed. It stays on the phone (goal 7). |
| Maintainer | Someone the app owner invites to the Trips repository (`trip-db`) to add or change public trips, by pull request: an advanced user who knows GitHub and works with an AI agent and its skills (section 2.1), and later with the maintainer app (section 12.6). Not an ordinary app user. The app owner approves every change. |
| Group | A small set of people, for example the four people on the same trip, who share one trip and their location with each other in the app. The shared trip is kept in Firebase and every member's app updates it by itself (section 9). Membership is having the group's key; the app keeps no member list, IDs, or names. |
| Group trip | A trip that a group shares and works on together. What the members share inside the group, such as their apartment, stays inside the group and never reaches the published trip (section 9). |
| User | Anyone who uses the app. Simple and advanced users are described in section 2.1. |

### 2.1 Two kinds of user

| | Simple user | Advanced user |
| --- | --- | --- |
| Who | Anyone with a phone | Someone who uses GitHub: has an account, knows how to make a commit and open a pull request, and works with an AI agent and its skills |
| Needs | Only the phone's browser. No account, no keys. | A GitHub account |
| Downloads trips | From the trip list in the app | From the trip list, or directly from the Trips repository's published files on GitHub Pages |
| Makes local changes, shares in a group | Yes | Yes |
| Sends changes back | No: changes stay on the phone. A trip or a fix can be sent to a maintainer outside the app (section 8.5) | Once invited as a maintainer, as a pull request to the Trips repository (section 12.1) |
| Adds a new trip to the Trips repository | No (section 8.5) | Once invited as a maintainer, as a pull request with the skill `updating-trips` (section 12.1) |
| Suggests app changes | Reports a problem from the app | As a pull request to the App repository |

- Every pull request is approved by the app owner. Nothing reaches the published trips or the app without that approval.
- Nothing in the app requires a simple user to know that GitHub exists (goal 13).
- An advanced user's rights belong to their GitHub account, not to their phone.

## 3. Platform, installation, and updates

| Item | Choice |
| --- | --- |
| App type | Web app, installable to the home screen (no app store) |
| Phones | Android and iPhone |
| Map display | Leaflet. Online: OpenStreetMap tiles. Offline: the trip's own offline map file (section 7.4) |
| Walking routes | FOSSGIS OSRM public server, foot profile |
| Code | TypeScript, compiled to plain JavaScript before publishing (section 13.7) |
| Hosting | GitHub Pages, published by a GitHub workflow only after the app owner approves (section 12.2) |
| Server of our own | None. Group trips use one hosted service, Firebase (section 9.5). Feedback and reports travel through the phone's share menu (section 13.5). |
| Cost | Free |

### 3.1 Installation

The app is a web page that can be added to the phone's home screen (a "progressive web app"). It is not installed from an app store, and it does not need to be: Android and iPhone both support adding a web app to the home screen as a standard feature of the browser, so there is nothing for the stores to block.

- Opening the app link works immediately in the browser.
- "Add to home screen" gives the app its own icon and a full-screen view. Android offers this in one tap. On iPhone it takes two taps through the Share menu, and the app shows a short picture guide the first time.
- **How the phone knows it is an app** (built in plan PR 2): `manifest.webmanifest`, a standard file the page links to, gives the name "ZiziTripo", the icons in `app-icon/` (192 and 512 pixels, and a "maskable" one that Android cuts to its own shape), the app's blue, and a full-screen ("standalone") view; the iPhone reads its own title and 180-pixel icon from the page. Chrome then installs the app with its icon (in its menu: "Install" or "Add to home screen"), instead of a shortcut to a web page. The icon is drawn for Trip Map (section 14.1); its PNG sizes are made from `app-icon/icon.svg` with any image tool and committed: `icon-192.png` and `icon-512.png` (rounded corners, radius 18.75 % of the size, close to Android's own icons), `icon-maskable-512.png` (the full square: Android cuts its own shape), and `apple-touch-icon.png` (180 pixels, the full square: the iPhone rounds it itself). A changed icon remakes all four in the same pull request; the phone tests check that each is a PNG of the size the manifest and the page give. No tool of our own makes them: the icon changes rarely. Install help comes in two parts: on Android, plan PR 5, before the Barcelona group trip; on iPhone, the picture guide and the "Open in Safari" note, plan PR 27, after it.

#### 3.1.1 How the app and trips reach the phone

The app and the trips arrive separately: first the app, then the trips, from inside the app.

| # | What | How |
| --- | --- | --- |
| 1 | **Installing the app** | The app owner sends the app's link, `https://projects-rs.github.io/trip-map/`, through WhatsApp or another messaging app, or shows it as a QR code. Users can forward it. The user opens it and adds the app to the home screen (section 3.1.3). The app arrives with no trips inside. |
| 2 | **Downloading a trip** | After the app is installed, from the trip list inside the app (by region and country, or all at once; docs/GUI.md screen 4). All trips in the list are public, so no link or key is needed. |
| 3 | **Creating a new trip on the phone** | "Start a new trip", then "Add site". Sites are placed by searching for a place or an address, or by a long press on the map (section 8.2). The user does not need to be there: GPS and the current location are not needed. |
| 4 | **Adding a trip made by an AI agent** | The AI agent writes the trip as a file (section 8.6). The user saves it on the phone, then uses "Add local trip" to add it to "My trips". The app checks the file first (section 10.2). |
| 5 | **Getting a newer version of a public trip** | Download it again from the trip list. The app sees the same trip by its `uid`. If the user did not change their copy, it is replaced. If they did, the app asks "You changed this trip. Replace your copy (your changes are lost), keep both (yours becomes My copy), or cancel?" (section 3.4). A public trip is never updated by itself (goal 8). |
| 6 | **Suggesting a trip or a fix for the public trips** | Outside the app: send it to a maintainer, for example "Save trip to phone", then WhatsApp; a maintainer adds it by pull request (section 8.5). |
| 7 | **Sharing a trip with a group** | Members of a group trip share the trip automatically: every change reaches the others through Firebase by itself. New members join with an invite (section 9.3). |

Every way a trip can arrive, leave, or change on the phone is listed in section 3.4.

Every link is an ordinary web address that starts with the app's address. The user never sees GitHub or needs to know about it. What comes after the "#" in a link is read only by the app on the phone, and is never sent over the internet.

#### 3.1.2 Which browser

| Phone | Opens the app | Adds it to the home screen |
| --- | --- | --- |
| Android | Any up-to-date browser: Chrome, Samsung Internet, Edge, Firefox | Chrome, Samsung Internet, Edge (recommended: Chrome) |
| iPhone | Any browser (on iPhone they all use Safari's engine) | Safari; on newer iOS versions also Chrome and Edge, through their Share menu |

Laptops and desktops (section 4.3): the app opens in Chrome, Edge, Firefox, or Safari on a Mac, at the same address. Chrome and Edge can install it as a desktop app ("Install app" in the address bar), and Safari on a Mac with "Add to Dock".

- **Links opened inside WhatsApp**, Telegram, Facebook, or Instagram open in that app's own small browser, which can show the map but cannot add it to the home screen. The app detects this and shows "Open in Chrome" (Android; built in plan PR 5) or "Open in Safari" (iPhone; plan PR 27), with the menu item to tap.
- **One install card, the same on every phone**: the first time the app opens in a browser, not yet installed, a card at the top offers **Install ZiziTripo**, with a close button. What the button does depends on the phone: on Android with Chrome's install offer, Chrome's own install window (one tap, then Install); on Android without it, the ⋮ menu's item to tap; on iPhone, the picture guide (plan PR 27; until then the card is not shown on iPhone). Chrome sends its offer only once, sometimes before the card shows, so the app keeps it whenever the card is going to show. It is not shown while the app is installed: opened from the home screen, or, in a browser tab, when Chrome reports it installed (the manifest's `related_applications`). Once the app is removed, the card offers installing again, also on coming back to an open tab. ✕ hides it for 7 days, then it comes back, so a mistaken tap does not block installing for good; installing forgets ✕ (after the owner's test: install, then remove, left no card). A browser cannot install a web app by itself: the user always taps.
- **Security and permissions:** the app runs inside the browser's security sandbox, like any web page. It cannot read the phone's files, contacts, photos, or other apps. The only permission it asks for is location, the first time the user taps "My location" or starts navigation, and the user can refuse or withdraw it in the phone's settings. Sections 14.3 and 14.4 cover the app's own security rules.

#### 3.1.3 What "installed" means, step by step

Adding the app to the home screen does three things: it saves the app's files in the browser's storage on the phone (so it opens without a connection), it creates an icon on the home screen, and it lets the app open full-screen in its own window, without the browser's address bar. No app store, account, or special permission is involved, and it can be removed like any app.

Android (Chrome):

1. Open the app's link in Chrome.
2. The app shows its install card with an **Install ZiziTripo** button. Tap it, or open Chrome's ⋮ menu → **Add to Home screen** (or **Install app**), as the card says when Chrome makes no offer.
3. Tap **Install**. The icon appears on the home screen. Trips are then added from inside the app (section 3.4).
4. To remove it: long-press the icon → **Uninstall** (or remove).

iPhone (Safari):

1. Open the app's link in Safari.
2. Tap Safari's **Share** button (the square with an arrow) → **Add to Home Screen** → **Add**.
3. Open the app from its new icon. Trips are then added from inside the app (section 3.4). On iPhone, the home-screen app does not share saved data with Safari, so the app is always used from its icon.
4. To remove it: long-press the icon → **Remove App** → **Delete from Home Screen**.

#### 3.1.4 When the browser does not load the app

| Cause | What the user sees or does |
| --- | --- |
| No internet on the first visit | "No connection" (table below) |
| A content blocker or "data saver" blocks parts of the page | The app shows which part failed (map tiles, the trip file) and suggests allowing the app's address |
| A phone managed by an employer blocks the address | The browser shows its own block page; the user needs another phone or the employer's permission |
| A very old browser or phone | "This browser is too old for ZiziTripo. Please update it." |
| The link opened inside WhatsApp | Works for viewing; to add to the home screen, "Open in Chrome / Safari" (section 3.1.2) |

#### 3.1.5 Known platform limits

Adding a web app to the home screen is a standard, long-supported feature of both Android and iPhone. These limits are known, and none of them blocks the app:

| Limit | Phone | How the app deals with it |
| --- | --- | --- |
| "Add to Home Screen" is hidden in the Share menu | iPhone | A picture guide on first use (section 3.1.3) |
| The home-screen app does not share saved data with Safari | iPhone | Trips are downloaded inside the installed app (goal 13), so nothing has to be carried over |
| A website's saved data can be deleted after weeks without use; apps added to the home screen are exempt | iPhone | The app asks to be added to the home screen |
| No work in the background: no tracking or syncing while the app is closed | Both | Not needed: updates are checked when the app opens, and "Share my location" is a single tap |
| Not listed in the app stores | Both | People get the app's address by link or QR code |
| Blocked on some employer-managed phones, like any website | Both | Section 3.1.4 |

#### First use: from the app's link to the first trip

1. The user receives the app's link from the app owner, or from a friend, in WhatsApp or as a QR code, and taps it (section 3.1.1).
2. The phone's browser opens, and the app loads in a few seconds. If the link opened inside WhatsApp, the app shows "Open in Chrome" or "Open in Safari" first (section 3.1.2).
3. The app suggests adding itself to the home screen, with a picture guide on iPhone (section 3.1.3). After that, the user opens it from its icon.
4. The app asks the browser to keep its data permanently (section 3.3).
5. "My trips" is empty, and offers the ways to get a trip (below).
6. The user downloads a trip from the trip list. The app checks it (section 10.2), saves it in "My trips", and opens it.
7. The app offers "Download map for offline use" for the trip's area (section 7.4).
8. A short welcome note explains the basics: tap a pin for details, tap a chip to filter, and use the buttons at the bottom for more.
9. The first time the user taps "My location" or starts navigation, the phone asks for permission to use location. The app does not ask earlier.

The user needs no account and no password at any step. Installing comes first, so on iPhone nothing has to be carried from Safari into the home-screen app.

#### Ways to get a trip

"Add trip", under Trips or under Add (GUI.md, screen 3), offers:

| Choice | What it does | Release |
| --- | --- | --- |
| **Trip list** | The public trips, by country and city, each with its title, place, and a short description. The chosen trip is downloaded into "My trips". The user does not see that the list and the trips come from GitHub. | A |
| **Start a new trip** | A new, empty local trip with a title and a place, ready for "Add site" (section 8.2). | A |
| **Add local trip** | A trip file saved on the phone, for example one made by an AI agent (section 3.4) | A |
| **Paste trip** | A trip's text pasted from anywhere: a message, a note, or an AI chat. It is checked like any other trip (section 10.2) | A |

A trip made with an AI's help arrives the same way, as a file or as pasted text; how the AI makes it is section 8.6, not designed yet.

A group trip arrives through the group itself, after joining with an invite (section 9.3).

#### Receiving a trip from a group

A trip shared inside a group reaches a new member right after joining with an invite: the app reads it from Firebase (section 9.3).

#### What happens on later visits

1. The user opens the app from its home-screen icon.
2. The app opens with the trip that was last used. Other trips are in "My trips".
3. **No trip updates.** A trip from the trip list is the user's own once downloaded: the app never checks for, offers, or merges a newer version (goal 8). For a newer version, the user downloads the trip again from the trip list (section 3.4, row 2).
4. **A trip downloaded again is checked like any new trip** (section 10.2). If it fails, the copy on the phone stays as it was.
5. **App updates, asked first.** If a new version of the app is available, it shows "New version of ZiziTripo available" with what is new, and **Update** and **Not now** (section 3.2).
6. The app and each offline map are updated separately; trips are not updated.

#### When something goes wrong the first time

| Situation | What the user sees |
| --- | --- |
| No internet connection | "No connection. Connect to the internet and open the app again." |
| The trip list cannot be loaded | "The trip list is not available right now. Try again later." "Start a new trip" and "Add local trip" still work. |
| A trip needs a newer app | "This trip needs a newer version of the app", with an Update button. |
| A trip file fails the check | The checker's report, in plain words, and the trip is not added (section 10.2). |

#### When something goes wrong on a later visit

| Situation | What the user sees |
| --- | --- |
| No internet connection | The trips on the phone open, with their offline maps if downloaded (section 7.4). A small "No connection" note is shown. |
| A trip was removed from the trip list | The copy on the phone stays and keeps working, together with the user's local changes. The app shows "This trip is no longer in the trip list. You are viewing your copy from <date>." From then on it behaves as a local trip. |
| A trip downloaded again needs a newer app | The copy on the phone stays and opens. The app shows "This version of the trip needs a newer version of the app", with an Update button. |
| The app's data was wiped | The recovery screen of section 3.3. |

### 3.2 App updates

- The app downloads a new version in the background, but uses it only after the user accepts. When a new version is published at the app's address, the app shows "New version of ZiziTripo available" with a short list of what is new, and **Update** and **Not now**. "Not now" asks again the next time the app is opened.
- Nothing changes during a walk: the question is never shown during navigation.
- A user opening the app for the first time always gets the newest version.
- If a trip needs a newer app than the one on the phone, the app says so and offers the update (section 3.1).
- An update replaces only the app. The user's trips, local sites, and settings stay on the phone, and the app saves an automatic backup on the phone just before updating (section 3.3).
- **"Try new versions first"**. There is no separate test address: new versions are tried in the real app. A phone with this setting on (the app owner's, and the testers') is offered a new version as soon as it is published. Every other phone is offered it only after the app owner marks the version ready, once it has been tried (section 13.2).
- The app's version number is shown in Settings.
- Each trip file records its format version. Newer app versions continue to read older trip files (section 11).
- Publishing a new version is the app owner's task. Claude can prepare a version, but only the app owner publishes it (section 12.4). Users do nothing.

### 3.3 Your data on the phone

Decision: downloaded trips and changed trips must be safe from easy deletion. A web app cannot be fully protected from a user who deliberately wipes its data, but it can be safe from automatic cleanup and from common mistakes, and recoverable after a wipe.

Where the app keeps its data:

| Storage | What it holds | Cleared by "clear browser cache"? |
| --- | --- | --- |
| The app's database in the browser (IndexedDB) | Trips, local changes, groups, settings (what exactly, below) | No |
| The app's private folder (Origin Private File System) | Each trip as a file, and the latest backup | No |
| The app's program files (Cache Storage) | The app itself, so it opens without a connection | No; and if lost, they reload from the app's address |

What is kept, and for how long. Rule: the app keeps only what a feature needs, for only as long as it needs it; anything temporary lives only in memory and is gone when the app closes.

| Data | Kept | Until |
| --- | --- | --- |
| Trips, local sites, local changes | Stored | The user removes them |
| Group key, write token, group ID; manager token (manager's phone only) | Stored | Leaving the group, renewing the key, or handing over |
| Invite labels; the private names list (section 14.2) | Stored, on this phone only | The invite is used or expires; the group is left |
| Latest backup | Stored, locked with the backup password | The next backup |
| Copy kept during a format conversion (section 11.1) | Stored | 30 days after a successful conversion |
| Own GPS position, members' shared locations, names typed when joining or asking to join, search words, routes, error details | **Memory only**; Firebase's offline copy of locations and invites also in memory only | The task ends or the app closes |

Settings has **"Delete everything on this phone"**, with the warnings and the backup offer of protection 6 below.

What can delete the data:

| Action | Trips and local changes |
| --- | --- |
| Clearing the browser's cache ("cached images and files") | Kept |
| The browser cleaning up space by itself | Kept, once persistent storage is granted (below) |
| Clearing "cookies and site data", or "Clear storage" / "Clear data" for the browser in the phone's settings | Deleted |
| Removing the app from the home screen | Deleted |

Protections:

1. **Persistent storage.** When the app is installed, it asks the browser to keep its data permanently ("persistent storage"), so the browser never deletes it on its own to free space. Settings shows whether this was granted.
2. **Never in the cache.** Trips and changes are stored only in the database and the private folder, never in the browser's cache.
3. **Restore link for the trips list.** Every published trip can be downloaded again by its `uid`. Settings offers "Save my restore link": a short link listing the user's trips, which the user can send to themselves, for example in WhatsApp. Tapping it re-downloads every trip on the list.
4. **Copies inside the group.** A group trip is also kept in Firebase. After a wipe, a fresh invite from any member brings the whole trip back (section 9.6).
5. **One-tap backup.** A web app on a phone cannot save a file by itself, so the app asks the user to save a backup:
    - When a trip has changes that are not in a backup yet, the app reminds the user: "You changed Barcelona since your last backup. Save a backup?"
    - One tap saves a backup file, to the phone's files or to the user's own cloud drive.
    - "Open a backup file" brings the trip back from it.
    - The backup stays with the user: it is never sent to the app owner.
    - **Locked with a backup password** (section 14.3, threat row 6). A backup can hold a group's key and the manager token, and backup files end up in Downloads, in chats, or on a computer. So every backup is locked (AES-GCM, with a key made from the password by PBKDF2 with many rounds). The user chooses the password once, in Settings, with "Write it down: without it the backup cannot be opened". The app remembers it on this phone and asks for it on restore. A forgotten password cannot be recovered.
6. **Warnings.** "Remove from this phone" warns about local changes not in a backup and offers a backup first. The app knows whether the user changed each trip on this phone, for these warnings and for a trip downloaded again (section 3.4).
7. **After a wipe.** If the app finds its data gone, it opens with "Your trips are not on this phone any more" and three ways back: "Open my restore link", "Open a backup file", and "Download from the trip list".
8. **Permanent safety.** Public trips are kept in the Trips repository, and can always be downloaded again.

### 3.4 How trips move: getting, saving, and sending

Every way a trip can arrive in the app, leave it, or change on the phone, in one place. **Trips are shared with other people only inside a group**: the app has no way to send a trip or a site to someone else. A trip leaves the phone only to the group, to the public trips as a request, or as a file the user saves on their own phone. Each row points to the section with the details. All of them work on both Android and iPhone; the last column shows where iPhone needs an extra step.

**Into the app**

| # | Way | From | How the user does it | Described in | iPhone difference |
| --- | --- | --- | --- | --- | --- |
| 1 | Download from the trip list | The Trips repository (`trip-db`), its published trips | "Add trip" → "Trip list" → country → city → trip → Download | 3.1 | – |
| 2 | A newer version of a downloaded trip | The trip list | Download it again: an unchanged copy is replaced; a changed one gets the question "Replace, keep both, or cancel?" (below) | 3.1 | – |
| 3 | Add local trip | A trip file in the phone's storage: for example one an AI agent wrote, or one the user saved earlier (row 9) | "Add trip" → "Add local trip" → pick the file | 3.4 | The file must be in Files |
| 4 | Paste trip | Text copied from anywhere: a message, a note, an AI chat | "Add trip" → "Paste trip" | 3.4 | – |
| 5 | Start a new trip | The app itself, possibly empty | "Start a new trip" → name and place | 8.1 | – |
| 6 | Join a group trip | Firebase, after an invite | Scan the QR code, or open the invite link and wait for approval | 9.3 | An invite link: Copy, then "Paste invite" in the app |
| 7 | Restore from a backup | The user's backup file | "Restore" → pick the backup | 3.3 | – |
| 8 | Advanced users: a file from GitHub | `trip-db`'s published files on GitHub Pages | Download the file, then "Add local trip" | 3.1 | – |
| 8a | Plan on a laptop, then use it on the phone | A laptop, as one more device | Start a group on the laptop, and join it from the phone | 4.3, 9.3 | – |

**Out of the app**

| # | Way | To | How | Described in | iPhone difference |
| --- | --- | --- | --- | --- | --- |
| 9 | Save trip to phone | A place the user chooses in the phone's own storage | "Save trip to phone" → the trip only, or with my local sites → warning → choose the place | Below, and 14.2 | Saved through "Save to Files" |
| 10 | Suggest a trip or a fix | A maintainer, who may add it to `trip-db` | Outside the app: "Save trip to phone", then send the file, for example by WhatsApp. Not for a group trip | 8.5 | – |
| 11 | Report this trip | The app owner | "Report this trip": a message through the share menu | 13.5 | – |
| 12 | Group trip sharing | The group's members, through Firebase | Automatic: every change | 9.4, 9.5 | – |
| 13 | Backup file | The user's own keeping | "Make a backup" | 3.3 | – |
| 14 | Maintainers: a pull request to `trip-db` | The app owner, who reviews and merges | Outside the app; the same checks apply | 12.1, 12.6 | – |
| 15 | Give a trip to an AI chat or agent | Any AI the user chooses | Allowed. The AI's answer comes back as a new local trip (rows 3 and 4); the public trip itself never changes this way | 8.6 | – |

**Within the phone**

| # | Way | What happens | Described in | iPhone difference |
| --- | --- | --- | --- | --- |
| 16 | Saved automatically | Every change is kept at once in the app's storage; there is no Save button | 3.3 | Kept safely only once the app is on the home screen |
| 17 | Duplicate a trip | "Make a copy": a new local trip with a new `uid`, independent of the original. Also used by "Use a copy for the group" | GUI.md screen 2, 9.2 | – |
| 18 | Leave a group | The group trip becomes a local trip, marked as a former group trip | 9.6 | – |
| 19 | Old trips keep opening | New needs are met with optional fields, so old trips open unchanged; a breaking change only with a conversion proven on the real trips, otherwise the old format becomes obsolete, with a clear message | 11 | – |
| 20 | Delete a trip | Removed from "My trips", after a confirmation | GUI.md screen 2 | – |
| 21 | A new phone | Local trips through backup and restore; group trips through a fresh invite | 3.3, 9.6 | – |

Rules for trip files (rows 3, 9, and 13):

- **A saved file** follows the format in section 10, so an AI tool or a JSON editor can work on it directly. The user chooses what to include: the trip only, or the trip together with their local sites. Before saving, the app shows the warning "This file holds the whole trip, including your own sites. Anyone who gets the file can read it." (section 14.2).
- **A saved file never includes** the group's key, ID, write token, or manager token, even for a group trip.
- **An added file is checked first** (section 10.2). A file with errors is not added, and the app lists what is wrong.
- **Adding a trip the user already has.** The app knows a trip by its `uid`. When the user adds a trip that is already in "My trips", from the trip list or from a file:
    - **Their copy was never changed** (section 3.3, protection 6): the new one replaces it, with no question.
    - **Their copy was changed:** the app asks "You changed this trip. Replace your copy (your changes are lost), keep both (yours becomes My copy), or cancel?"
    - **Keep both:** the new trip stays the public one, so a later version is recognized again. The user's copy becomes a trip of their own, with a new `uid`, a new `id` (such as `haifa-3-days-my-copy`), and "(my copy)" after its title.
- **A trip from a file stays on this phone only.** It is separate from every other copy, and never changes by itself (goal 8).

## 4. Screen layout

The screens are in their own document, [GUI.md](GUI.md): the frame every screen shares, each screen with its drawing, the flows that start there, and every control with its ID (UI-01 and on). In short:

- The map fills the screen, with the trip's title at the top and "My location" above the tray.
- One **tray** at the bottom holds everything else: a fixed row of five buttons (Trips, Legend, Search, Add, More), and above it a view that changes with the pressed button, at three heights. Closed, the view is one row of the active legend's chips.
- A tapped pin opens the site card in the same tray; the app's own notes (updates, install, errors) are short cards over the map.

What each part shows is described with the part itself: pins and legends in section 5, the site card in section 6, the navigation panel in section 7.1. The screens are a first version, improved in rounds tried on real phones (GUI.md).

### 4.1 Several trips: "My trips" and switching

A phone can hold several trips (goal 5); the app shows one at a time. The app opens with the trip last used, wherever the user is. When the user taps "My location" and every site of the open trip is more than 75 km away, the map stays on the user, the trip stays open, and a note says so, with "Back to the trip" (GUI.md screen 14, flow 46). The app reads the position only on that tap, as always (section 13.8). "My trips", what each trip in it shows, and how it behaves (order, each trip's saved view, the same trip added twice, "Make a copy", removing) are in GUI.md, screen 2.

### 4.2 Controls and what they do

Every control, its ID, and what a tap or a long press does, are in GUI.md, with the screen it belongs to. The architecture description (ARCHITECTURE.md) maps each ID to the code that handles it, and each automated test names the IDs it checks. A new control gets a new ID there first.

### 4.3 Big screens: laptop and tablet

The same app also works on a laptop, a desktop, or a tablet held sideways, so that a trip can be planned comfortably on a big screen and used on the phone. It is not a separate app: the same address, the same trips format, and the same code, with a layout made for a wide window.

**Phones come first**. Every feature is designed, built, tested, and verified on phones first. The big-screen layout is added afterwards (section 13.3, release F), and never changes how the app works on a phone.

| # | Part | On a big screen |
| --- | --- | --- |
| 1 | **When it is used** | Automatically, when the window is wide enough. A narrow window shows the phone layout |
| 2 | **Layout** | The trip on the left (legends, the list of sites, the site card), the map on the right |
| 3 | **Mouse and keyboard** | Click on the map to add a site; drag a site from one legend entry to another; type comfortably; keyboard shortcuts for search and undo; hovering over a pin shows its name |
| 4 | **Files** | Drag a trip file, for example from an AI agent, into the window, or open it from Downloads ("Add local trip") |
| 5 | **Hidden** | In-app navigation, "Share my location", and offline maps: they are for walking around, not for a desk |
| 6 | **Getting the trip to the phone** | The laptop is simply one more device: start a group on the laptop and join it from the phone, and both stay in step automatically (section 9) |
| 7 | **Installing** | Optional: Chrome and Edge "Install app", Safari on a Mac "Add to Dock" (section 3.1.2) |

## 5. Pins and legends

### 5.1 Pin icon and pin color

Decision: the icon comes from the site, and the color comes from the legend.

- Each site has its own location and icon. The icon says what the place is, and it is the same whichever legend is active.
- A pin has no color of its own. It takes the color of the legend entry it is displayed under.
- Each legend entry has a color, chosen by whoever defines the legend. The colors mean what the legend's author wants them to mean. A church can sit in "Architecture", or in a new "Famous buildings" group with its own color.
- Switching the active legend recolors the pins.
- A site that is in no group of the active legend shows a neutral grey pin, under an automatic "Other" chip.

A site in more than one displayed group (decision: pie-chart pin):

- The pin is divided like a pie chart, with one equal segment per displayed group, in each group's color.
- Up to three segments are shown. With four or more displayed groups, the pin shows the first three in legend order, plus a small count for the rest, such as "+2".
- Only groups of the active legend that are switched on are counted. When only one of the site's groups is displayed, the pin shows that group's color alone.
- The site card lists every legend entry the site belongs to, in every legend, each with its color, for example "Architecture" and "Music" from Category, and "Sun 13" from Day. The pin shows only the colors of the legend chosen at the top; the card shows them all.
- The "Add site" form shows a hint, without blocking, when a site is ticked into more than three entries of one legend, because its pin can show only three colors and a "+N" mark: for example "This site is in 4 Category entries. Its pin will show 3 colors and +1." The user can keep it that way.

### 5.2 Closed sites

- A site that is closed right now shows a red X mark on its pin.
- A site that closes within the next 30 minutes shows a yellow X mark, as a "closing soon" warning.
- In both cases the pin keeps its icon and its group color, so the site is still recognizable.
- Sites that are open, always open, or have unknown hours show the normal pin.
- The mark follows the same automatic open / closed status as the site card (section 6).

### 5.3 Legends

All the rules in sections 5.1 to 5.4 are also rules for AI agents that write trips, and are packaged in the trip-author skill (section 8.6).

Principle: a trip's legends and their groups are decided by the trip's author, not by the app. The app has no built-in legends, groups, or colors. It displays whatever a trip defines. "Category" and "Day" in this document are examples only.

| Decided by the app | Decided by each trip's author |
| --- | --- |
| The icon set (section 5.4) | Which legends exist, and their names |
| How pins, chips, and cards look and behave | The groups in each legend, and their names |
| | Each group's color |
| | Which sites belong to which groups |

Designing a trip's own legends and groups is part of designing the trip. It is done outside the app, in the trip file, by the trip's author, usually together with an AI tool (section 8.6). Users can add local legends and groups of their own on top (below).

- A legend is a named list of groups, for example Category (Art, Architecture, …) or Day (Day 1, Day 2, …).
- Each group lists the sites it contains.
- A site can appear in several legends, and in more than one group of the same legend.
- A trip can define any number of legends.
- A legend chip shows its group's color, the group name, and the number of sites in it. The chips are the color key of the map.

#### Adding legends and groups in the app

Decision: users can also add legends and groups in the app, in the same way as they add sites.

- A user can add a new group to one of the trip's legends, with a name and a color, for example "Famous buildings".
- A user can add a new legend of their own, with its groups, for example "Who wants to go", with a group per person.
- These are **local legends and groups**, like local sites (section 8.3). They stay on the user's phone and do not change the trip itself. The user can rename, recolor, or delete them.
- They are included in "Save trip to phone" if the user chooses.
- In a group trip, they are shared with the other members like any other change. Each member decides whether to take a new legend or group (section 9).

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

The icon set belongs to the app, so all trips share it.

Icon style (decision): solid, filled symbols in one uniform style, shown in white on the pin. The symbols come from the Material Design Icons collection by Pictogrammers, which is free and open source. The pictures in the table above are the files in the `icons` folder next to this document. On a pin, the white symbol sits on the pin's group colors: the app publishes each icon without its dark circle (section 13.9.6). The ID column is the value a trip file uses in a site's `icon` field.

The icon set can be extended:

- The icon set is kept as its own file in the app's repository, `icons/icons.json`, with its own version number (section 11.4). It is not built into the app's code. The pictures are in `icons/`, one SVG file per icon, named by the icon's ID.
- Each icon has a fixed ID (for example `market`), a display name, a symbol, and the icon set version in which it was added (`since`). One icon file therefore holds the whole history, and no old icon files need to be kept.
- New icons are added by the app's owner and arrive with an app update.
- An icon's ID is never reused or deleted. A retired or renamed icon keeps working through an alias, so old trips are not broken.
- Each trip file states the icon set version it was written for (`iconSetVersion`).
- Version 1.0 has 31 icons. The icon set has an upper limit of 50 icons.
- Decision: a trip cannot carry private icons of its own, for now. Trips use only the shared icon set. If this is added later, a trip would pick its extra symbols from a built-in symbol library.

## 6. Site card

The rules for what goes on a site card are also rules for AI agents that write trips, and are packaged in the trip-author skill (section 8.6).

A short tap on a pin opens the card. It shows these details:

1. **Icon title:** the name of the site's icon, for example "History / monument".
2. **Address:** or GPS coordinates when the site has no street address.
3. **Description:** free text.
4. **Webpage link:** the line is hidden when the site has no link.
5. **Phone and e-mail:** a public place's number, with a **Call** button that opens the phone's dialer, ready to call; and its e-mail address, with an **E-mail** button that opens the mail app with the address filled in. The app builds these `tel:` and `mailto:` links itself, from the checked values: the number or the address only, never with extras after it (a `?cc=` copy, a `body=` text), so a trip cannot make the mail app copy its author or fill in a message. Each line is hidden when the site has none.
6. **Opening hours:** for any site that has them, not only markets. The card shows the current status ("Open now, closes 19:00", "Closing soon, closes in 25 min", or "Closed, opens Tue 10:00") and the weekly hours. A site that never closes shows "Always open". The line is hidden when the hours are unknown.

Open or closed is worked out automatically from the site's hours and the current time at the trip's location, not the time zone of the phone.

The card also lists the legend entries the site belongs to, in every legend, each with its color (section 5.1).

### 6.1 Interactions

| Action | Result |
| --- | --- |
| Long press on any text | Native phone behavior: select and copy all or part of the text |
| Long press on the link | The phone's own link menu (Copy link, Open, …) |
| Short tap on the address | Opens the navigation panel (section 7.1) |
| Short tap on the link | Opens the page in the phone's default browser |

Decision: copying uses the phone's native behavior. Each field is copied on its own.

## 7. Navigation

### 7.1 Navigation panel

A short tap on the address opens a panel inside the app:

**"Navigate to <site>"**

- **In this app:** route, turn-by-turn directions, and voice on the app's map.
- **In another app:** Google Maps, Apple Maps (iPhone), or any installed navigation app (Android).
- **Cancel**

Both choices have equal prominence. The panel appears every time. There is no "Remember my choice".

### 7.2 In-app navigation

- Walking route from the user's position, with distance and time.
- Follow mode: the map keeps the user centered while walking.
- Turn-by-turn banner ("In 80 m, turn left onto …") and a list of all steps.
- Spoken directions, with an on/off button.
- Re-routing when the user leaves the route.
- Arrival message, after which the site card opens.
- The screen stays on during navigation.

### 7.3 Limits of a web app

A web app runs only while it is on screen. When the phone is locked, or another app is in front, the browser pauses it: it cannot follow the user's position or speak directions in the background. Native navigation apps can.

What happens to navigation:

| Situation | What happens |
| --- | --- |
| The app is on screen | Full navigation: follow mode, turn banner, spoken directions. The screen stays on by itself (the browser's "keep screen awake" feature), so the phone does not lock while walking |
| The user switches to another app, or locks the phone | Navigation pauses: no spoken directions and no position updates. The route, the destination, and the walked part are kept |
| The user comes back to the app, or unlocks the phone with the app on screen | Navigation continues at once: the app shows "Finding your position…" for the few seconds the GPS needs, then shows "Navigation resumed", and, if the user has left the route, works out a new route (this needs a connection; without one, the app shows the direction and distance to the site, section 7.4) |
| The phone closed the app in the background, for example after a long lock (more common on iPhone) | While navigating, the app saves the destination, route, and progress on the phone. When it opens again, it offers "Continue navigation to <site>?", and one tap resumes |
| The user wants guidance with the phone in a pocket | Use "In another app" (section 7.1): Google Maps and Apple Maps keep speaking directions in the background |

Other limits:

- New routes need a connection. The map itself works offline in the trip's area (section 7.4).
- Navigation uses more battery than a native navigation app, mostly because the screen stays on. Section 7.3.1 describes how the app reduces this.

#### 7.3.1 Saving battery during navigation

The app reduces battery use during navigation as far as a web app can, and suggests further savings to the user:

| # | Measure | Saves battery because |
| --- | --- | --- |
| 1 | **Dark map, suggested:** when navigation starts, the app offers "Use the dark map to save battery?" The user can also switch it on or off at any time in the navigation banner | Most phones have OLED screens, where dark pixels use far less power |
| 2 | **"Keep screen on" switch** in the navigation banner, on by default. The app suggests turning it off on long walks. When off, the screen may turn off; on waking, navigation resumes at once (section 7.3), and the next turn is shown large | The screen is the biggest consumer |
| 3 | **Less drawing:** the map is redrawn only when the position changes noticeably, without animations | Less work for the processor |
| 4 | **Offline map in use** (section 7.4) | No mobile data for map images |
| 5 | **Battery hints:** after 30 minutes of navigation, the app suggests "Dim the screen to save battery". When the phone reports low battery, it suggests more: "Use the dark map, turn off Keep screen on, dim the screen, or continue in another app" | Gives the user the choice, without interrupting too often |

Each hint is shown once per walk, as a small banner that closes by itself and never covers the turn directions. A web app cannot change the screen's brightness itself, so dimming is only suggested.

### 7.4 Offline maps (release A)

A trip's map works fully without an internet connection, in an area the user downloaded for it. This is very important for travelers without a data plan.

What works without a connection:

| Part | Without a connection |
| --- | --- |
| Trips, pins, site cards, legends, opening hours, local changes | Works (stored on the phone, section 3.3) |
| Your position (the blue dot) | **Always works**: with or without a connection, inside or outside a downloaded area. GPS does not need the internet. Outside the offline area, without a connection, the dot and the pins are shown on a blank background, with the direction and distance to the chosen site |
| The map, with streets and street names | **Works in the downloaded area**, after "Download map for offline use" |
| Direction and straight-line distance to a site | Works: "850 m, north-east", with the blue dot |
| Walking route line and turn-by-turn | Needs a connection (section 7.2). Offline, the app shows the direction instead, and "In another app" can use Google Maps' own offline areas |
| Searching new places and addresses | Needs a connection. Searching within the trip works |

Offline regions:

- The app owner keeps a catalog of **offline regions**, for example "Barcelona and surroundings". Each is one map file, built from OpenStreetMap data in the PMTiles format (one file holding the map of the region, with an index of where each part is stored, read directly by the app), and published next to the app.
- A region is added when the app owner approves it. A user can ask for one from the app: "No offline map here yet – request it" sends the app owner a message through the share menu.
- Any trip can use a region that covers it, whether published, local, made on the phone, or received in a group.
- OpenStreetMap data may be copied and used offline, with credit (section 14.1). The offline files do not use OpenStreetMap's tile servers, whose rules forbid bulk downloading.
- GitHub Pages allows about 1 GB for the whole site, with files up to 100 MB each, so the catalog holds about 10 to 20 regions. If more are needed, region files can move to larger free storage later.

How the download works:

The app never downloads from OpenStreetMap's own tile servers, whose rules forbid bulk downloading for offline use. It uses OpenStreetMap's data, which may be copied with credit, packed into the project's own files.

1. **OpenStreetMap data.** The raw map of the world (streets, names, buildings), free to use under the Open Database License, with the credit "© OpenStreetMap contributors".
2. **A region file is built.** When the app owner approves a region, the automatic check on GitHub cuts that region out of a ready-made OpenStreetMap extract, as one PMTiles file.
3. **Inside the file.** The map is cut into many small square pieces ("tiles"), for each zoom level, from the whole region down to street level. At the start of the file, an index says where each tile sits in the file and how big it is.
4. **Published next to the app,** on GitHub Pages, at an ordinary web address.
5. **On the phone,** when the user chooses the rectangle:
    - the app first downloads only the index, which is small;
    - from the index, it knows exactly which tiles fall inside the rectangle at every zoom level, and their total size, which is the exact size shown;
    - on **Download**, it asks the web server for only those parts of the file. Web servers can send just bytes X to Y of a file ("range requests").
6. **Stored in the app's private folder** (section 3.3), and read by the map display when there is no connection.

So the phone never downloads the whole region, only the chosen rectangle, and nobody else's servers are loaded. The technical details are in ARCHITECTURE.md.

Choosing the area, as with Google Maps offline:

1. On a trip, **"Download map for offline use"** (UI-33) shows the map with an adjustable rectangle, starting around the trip's sites.
2. The user drags and zooms to change it. Live, below it: "12.4 km² · 38 MB". The size is exact: the app reads the region file's index before downloading.
3. **Download** fetches only the parts inside the rectangle, over Wi-Fi if possible, with a progress bar and **Cancel**. It is stored in the app's private folder (section 3.3), safe from clearing the browser's cache.
4. An area can be at most 150 MB. Above that, the app asks for a smaller rectangle.
5. If no region covers the rectangle, the app says "No offline map here yet" and offers to request it.

At most 2 offline areas on the phone:

- Each downloaded area belongs to one trip, and the trip shows it in "My trips" ("Offline map: 12.4 km², 38 MB").
- When 2 areas are already stored, a third download first asks which one to delete. The list shows each area's trip, size, and date.
- A trip whose area was deleted keeps working online. The freed slot can be used for a new trip, or for a new area of the same trip.
- Settings → **Offline maps** (UI-34) shows the 2 slots, with **Delete** and **Change area** for each.

Using it:

- Without a connection, the app shows the downloaded area at street level with street names. With a connection, it uses whichever is faster.
- A site outside the downloaded area shows "This site is outside the offline map".
- When a region has a newer version, the app offers to update the downloaded area, like any update, and asks first (section 3.1).
- The blue dot and the pins are always shown, even where there is no map behind them, so the user can always see where they are relative to the trip's sites.

To check before building it (build step 5a): a source of OpenStreetMap data in PMTiles form that the automatic check on GitHub can reach and is allowed to use, and its license terms.

## 8. Adding sites and changing trips

### 8.1 Start a new trip

A user can start a trip from scratch, from anywhere: GPS is not needed, and the user does not need to be at the place.

1. "My trips" → **Add trip** → **Start a new trip**.
2. A short form:
    - **Title** (required), for example "Lisbon, spring 2027".
    - **Place:** the user types a city, for example "Lisbon, Portugal", and picks it from the search (section 8.4). This sets where the map opens and the trip's time zone, which opening hours use.
    - **Dates** (optional), shown as the subtitle.
    - **Starting legends** (optional, all suggested and editable): "Day", with one entry per day if a number of days was given ("Day 1", "Day 2", …; never dates, section 10), each with its own color; "Category", empty, with entries added as sites are added; or no legends at all.
3. **Create.** The app makes a new trip with its own permanent `uid` (section 10), adds it to "My trips" as a local trip, and opens the map at the chosen place, with the hint "Long press on the map, or search, to add your first site".
4. From there, the trip works like any other: add sites (section 8.2), add legend entries, share it with a group (section 9), and download an offline area (section 7.4).

### 8.2 Add site

- Choose the place: search for a place or address (section 8.4), long press on the map, or use the current location.
- Fill a short form: name, icon, description, link, opening hours, and the legend entries the site belongs to. A new entry or legend can be added from the same form (section 5.3). The pin's color follows from the groups. The address is filled in from the location.
- Before saving, the whole trip with the new or changed site is checked (section 10.2), as when a trip is added. A problem of level Error keeps the change from being saved; a question waits for the user's answer; the report says what to fix.

### 8.3 Local sites

- A site added in the app is stored on that phone only.
- The map shows the shared sites and the user's local sites together.
- The user can add, change, and remove any site on their phone, including the trip's own sites (goal 7). Changes stay on that phone only. A trip's own site that was changed or removed is marked, and "Undo my change" restores the downloaded version.
- Local sites survive closing the app and app updates.
- Saving: local sites can be saved on the phone as a small JSON file, or together with the trip (section 3.4). This is the backup. Clearing the browser's data, or opening the app in another browser, removes local sites.

### 8.4 Search

Decision: the app can search the user's own trip, and OpenStreetMap for places, streets, and addresses. The main use is choosing the place for a new site.

Two sources:

| | Search my trip | Search OpenStreetMap |
| --- | --- | --- |
| Finds | Sites, groups, and addresses already in the trip, including local sites | Any place, street, or address: "Sagrada Família", "pharmacy", "Carrer de Mallorca 401" |
| Works offline | Yes, on the phone | No, needs a connection |
| Service | None | OpenStreetMap's search service (Nominatim) |

#### Searching when adding a site (main use)

1. The user taps "Add site". The form opens with a field "Search a place or address".
2. The user types, for example "Sagrada Família", and taps Search.
3. The app shows a list of results, each with its name, address, type of place, and distance. Results near the area shown on the map come first.
4. The user taps a result. The map moves to it and shows a temporary pin.
5. The user taps "Use this place". The form is filled in with the name, address, and location, and, where OpenStreetMap has them, the website and opening hours. The app suggests an icon from the type of place.
6. The user checks the details, chooses the legend entries, and saves. The site becomes a local site (section 8.3).

If the place is not found, the user can still long press on the map or use the current location (section 8.2).

#### Searching from the map

- The "Search" button opens a search field over the map.
- Results from the user's own trip come first. A "Search OpenStreetMap" line below them searches more widely.
- Tapping a result moves the map to it. A site from the trip opens its card. A place from OpenStreetMap shows a temporary pin with a small card: name, address, "Add as site", and "Navigate" (section 7.1).

#### Rules for the OpenStreetMap search service

- **No search on every letter.** The user types and taps Search. The free service does not allow search-as-you-type.
- **At most one search per second** for the whole app. Without a server, the app cannot count across phones, so each phone waits at least one second between searches and keeps recent results so that the same search is not sent twice. With light use (a few groups), the total stays far below the limit. The app's own address is sent with each search, so the service can contact the app owner.
- **The app identifies itself** to the service, as its usage policy requires.
- **Credit:** search results show "Search by OpenStreetMap".
- **Larger use:** if the app grows beyond light use, another search provider is needed (section 13.6).

#### Data taken from OpenStreetMap

- Name, address, location, and, when present, website and opening hours.
- Fields filled from OpenStreetMap are marked "from OpenStreetMap" in the form, and the user can change them. Descriptions are written by the user (section 14.1).
- Opening hours in OpenStreetMap's format are converted to the app's format (section 10) when they are simple. Complex hours are shown to the user to enter by hand.
- A site added this way carries the OpenStreetMap credit (section 14.1).

#### Privacy

- The words searched, and the area shown on the map, are sent to OpenStreetMap's search service. Nothing else is sent (section 14.2).
- Searching the user's own trip sends nothing.

### 8.5 Public trips change only through maintainers

The app sends nothing to the public trips (the owner's decision). A user's changes stay on the phone; there is no "Request to add my changes", no "Request to add this trip", and no "My requests". This keeps the app simple: no requests to send, track, or merge, and nothing for the app owner to answer from inside the app.

- **Only maintainers change public trips**: the people the app owner invites to the Trips repository, by pull request, with the automatic checks, and the app owner's review and merge (section 12.1; the maintainer app, section 12.6).
- **A user with a trip or a fix to suggest** sends it to a maintainer outside the app, for example "Save trip to phone", then WhatsApp or e-mail. The maintainer decides, and adds it by pull request.
- **A public trip is a starting point** (goal 8): once downloaded it is the user's own, and it is never updated by itself. For a newer version, the user downloads it again (section 3.1).
- **A problem in a public trip**, such as a closed restaurant, is sent to the app owner with "Report this trip", a message through the share menu (section 13.5).
- **What the group makes stays in the group** (section 9): the app has no way to send a group trip to the public trips, and a member should not send one to a maintainer without the group's agreement (section 15, question 2).

### 8.6 AI-aided trip generation

**Not designed yet** (the owner's decision). Goal: any AI tool or chat can plan a trip for the app with the user, with no technical knowledge, and the trip opens in the app. The trip reaches the app the usual ways, "Add local trip" or "Paste trip" (section 3.1). Everything about it, the trip guide, the trip-author skill, and the example trips included, is designed here from scratch, then built in one step, near the end of the plan: release E, step 15 (section 13.3; open question 4).

The notes below are the earlier ideas, kept only as a temporary placeholder until the design is written. They are not a design, and nothing is built from them. The schema, the rule that positions come from OpenStreetMap, and the coordinates check are not part of it: they are in section 10.1.

#### Earlier notes: the AI toolkit

The App repository contains an AI toolkit: the files that let an AI tool help with trips and with the app.

Requirements:

- **Any AI tool.** Creating and editing trips with AI works with any AI tool, not only Claude.
- **Public, at a fixed address.** Everything an AI tool needs is public and can be reached by one address.
- **A trip guide** that explains the trip format in plain words, with examples and common mistakes. It is written for people and AI tools alike, and states the current format version.
- **Complete example trips.**
- **The trip checker** (section 10.2) and **the format converter** (section 11), usable by people, AI tools, and the automatic checks.
- **The agent does the work, the user only answers.** The toolkit's first instruction to an agent is: ask the user where, when, and what they like (and, if they want, how to group the sites: by day, by type of place, or both); then build the trip, run the checker, fix every error, and give the user the finished file. The user never needs to know the format (section 8.6).
- The app's **"Copy request for AI"** button copies one line with the toolkit's address, for pasting into any AI chat; its **"Copy full instructions"** copies the toolkit's instructions as text, for an AI that cannot open web addresses (section 8.6).
- **A part for people at the top of the toolkit's page**. A person who opens the toolkit's address in a browser, for example before installing the app, sees first, in plain words: the request to copy into an AI chat, with a Copy button, and a link to get the app (section 8.6). The rest of the page stays written for AIs.
- **Every rule for trips, written for agents**. Every rule in this document about trips, pins, and legends must be followed by an AI agent that writes or changes a trip. Among them:
    - each legend entry has a color, and sites have none of their own (section 5.1);
    - a site in more than three entries of one legend gets a "+N" pin, and the agent says so (section 5.1);
    - every icon is an ID from `icons/icons.json` at the trip's `iconSetVersion` (section 5.4);
    - every site listed in a legend entry exists, and IDs are unique (section 10);
    - every site's position looked up, never written from memory (below);
    - every site card's details (section 6): a name; a correct position; the street address when the site has one; a short description written in the agent's own words, never copied from websites or from Google Maps (section 14.1); a link only to an official `https` page; and opening hours only when known from a reliable source, otherwise left out;
    - opening hours in the exact written form, in the trip's time zone (section 10);
    - the trip's `uid` is kept, never changed or invented anew for an existing trip (section 10);
    - the trip has `copyright`, `license`, and `credits`, and the agent keeps the existing ones when it changes a trip (section 10);
    - no personal data in a trip meant for the public trips (section 14.2).
- **A skill for agents.** These rules are packaged as a skill, `skills/trip-author/SKILL.md`, that any agent which supports skills loads before working on a trip (Claude among them), and that other agents can read as plain text. The skill tells the agent to run the checker and fix every error before handing the trip over.
- **One source for the rules.** The rules are written once, in the trip guide and the schema. The skill points to them and summarizes them; it does not keep its own copy, so the guide, the schema, the skill, and the checker never disagree. When a rule in this document changes, the guide, the schema, the skill, and the checker change in the same pull request.
- **Built when the app shows trips well.** The schema is built in step 2, with the checker; the trip guide and the skill come with AI-aided trip generation, in release E (section 13.3).

##### For advanced users and the app makers: the trip skill

The skill (`ai/skill/`, the same as `skills/trip-author/` in the repository) is not needed for the simple way in section 8.6. It is for:

- **The app makers,** who use it while building and testing, for example to make example trips or to check that the rules still work after a change.
- **Advanced users of Claude,** who can upload it once in Claude's settings (a short picture guide comes with it). After that, Claude knows the trip rules without reading the toolkit from the web, and the user can simply ask, for example, "make me a trip for Lisbon, 4 days, art and food". The user adds Claude's file with "Add local trip".

Both ways give the same kind of trip file, checked by the same checker.

##### The toolkit's public address

Everything an AI agent needs to build a trip is public at one address, **`https://projects-rs.github.io/trip-map/ai/`**, served by GitHub Pages from the folder `ai/` of the `trip-map` repository. Gemini, Claude, ChatGPT, and any other AI that can read web pages can use it.

```
trip-map/                 (repository; the build copies the published parts to https://projects-rs.github.io/trip-map/)
├── index.html, css/      the app's page and styles
├── src/                  the app's code in TypeScript, packed by the build (esbuild) into js/main.js (section 13.7)
├── llms.txt              a standard "for AI" pointer file at the site's root, pointing to ai/
├── icons/                the icons, used by the app (section 5.4)
├── ai/                   the AI toolkit
│   ├── index.md          "Read me first": what a trip is, the steps, and links to the rest
│   ├── trip-guide.md     the rules in plain words
│   ├── trip.schema.json  the exact structure of a trip file
│   ├── icons.json        the allowed icon IDs, copied automatically from icons/icons.json
│   ├── example-trip.json a complete, valid trip
│   ├── skill/            SKILL.md, the same rules as a skill, and a zip file for uploading it to Claude
│   └── checker/          the checker as small scripts (section 10.2)
├── check/                the checker page for people (section 10.2)
└── docs/                 DESIGN.md and other documents for people
```

- **Plain files.** The files are served exactly as they are, not wrapped in web pages, which is what AI agents read best. The build copies them unchanged into the published site (section 13.7).
- **Short entry page.** `ai/index.md` is short and links to the details, because agents sometimes read only part of a long page.
- **One source.** The rules are written once, in the trip guide and the schema (section 8.6 above). `ai/icons.json` and the summaries in `index.md` and the skill are generated from them by the automatic checks on every merge, so they never go out of step.
- **Stable addresses.** `ai/` is always the latest version. `ai/v2/` stays fixed for format version 2.0, so instructions given for older trips keep working (section 11.1).
- **Where the address is published:** the README of `trip-map`, `llms.txt`, the app's "Copy request for AI" line, the trip list page, and `AGENTS.md` for AI coding tools.

Making the toolkit easy to find for search engines and AI agents:

- **A real web page.** Besides `ai/index.md` for agents, the toolkit has `ai/index.html`, generated from the same text, with a clear title ("ZiziTripo: how to make a trip file with AI"), a short description, and structured data that tells search engines what the page is.
- **`robots.txt`** at the site's root allows all search engines and AI crawlers (for example Google, Bing, OpenAI's, Anthropic's, Perplexity's) to read the app's public pages and the toolkit.
- **`sitemap.xml`** lists the toolkit's pages and the trip list, so search engines find them.
- **`llms.txt`** at the site's root, the emerging standard file that AI agents look for, points to the toolkit.
- **The GitHub repository** has a clear description, topics such as "trip-planner", "travel", "ai", and "json-schema", and links to the toolkit in its README.
- **Registered with search engines:** the app owner adds the site once to Google Search Console and Bing Webmaster Tools (free), which also shows whether the pages are found.
- Being found depends on the search engines; these steps make it likely, but cannot guarantee it.

The rest of the toolkit's file layout is described in the repository's README and architecture description, so that it stays in step with the files.

How an AI tool gets a trip's readable JSON:

| Situation | How |
| --- | --- |
| A trip from the trip list | Read it directly from the Trips repository |
| A user's own trip, with local changes | "Save trip to phone" in the app, then give the file to the AI tool |
| A new trip | The AI tool writes it from the trip guide and the skill, and runs the checker. The user adds it with "Add local trip". |

#### Earlier notes: creating a trip with an AI chat

Any AI chat (Claude, ChatGPT, Gemini, Copilot, or another) can plan a trip for the app. The user needs no GitHub and no technical knowledge. It is mainly for the person who organizes a trip; the others in the group receive the result (section 9).

**How the AI knows what to make.** The app has a public web page written for AIs, the **AI toolkit** (section 8.6): it explains the trip file's format and the icons, with examples. The user never reads it; the AI reads it by itself, from its address, `projects-rs.github.io/trip-map/ai`. The app checks what the AI makes (section 10.2).

**Three steps**:

1. In the app, tap **"Copy request for AI"**, open your AI chat, and paste. The request says: "Plan a trip for the ZiziTripo app: projects-rs.github.io/trip-map/ai".
2. **Answer the AI's questions:** where, when, and what you like. The toolkit tells the AI to ask them, then to build the trip and check it. The user just chats, as with any AI; the app asks no questions of its own.
3. **Bring the trip into the app:** copy the AI's answer and tap **"Paste trip"**, or save the AI's file and use **"Add local trip"**.

**If the AI cannot open web addresses** (its web access is off, or it has none): "Copy request for AI" also offers **"Copy full instructions"**, which copies the toolkit's instructions as text, so the AI does not need to open anything.

**Without the app yet.** Open `projects-rs.github.io/trip-map/ai` in any browser: the top of the page, written for people, has the request to copy and a link to get the app. Ask the AI to give the trip as a file, and save it, or copy its answer into a note: both are kept outside the browser, so nothing is lost before the app is installed (on iPhone, Safari and the installed app do not share data, section 3). After installing, open it with "Add local trip", or "Paste trip".

The app finds the trip in what was pasted, checks it, adds its `uid`, and adds it as a local trip. If anything is wrong, the app says what, in plain words, with a ready "please fix" text to paste back to the AI.

The plain request works only if the AI can search the web and the search finds the toolkit. Even with a distinctive name (ZiziTripo, section 15, question 1), the "Copy request for AI" line with the address is the reliable way.

Checking what the AI made:

- An AI can get locations, addresses, and opening hours wrong. Every site made by AI is marked "not yet verified" on its card.
- The user can fix a location by dragging the pin or by searching the address (through OpenStreetMap's search, within its usage terms), and mark the site as verified.
- The request asks the AI to write descriptions in its own words and to leave out private information (section 14).

A built-in AI, where the user types into the app itself, is possible later. Someone must pay for every request, which conflicts with goal 15, so it is not part of this version.

## 9. Group trips

### What a group trip is (Firebase only)

A group trip is **one trip that a few people travelling together share on their phones**, for example four friends in Barcelona, December 10–15. Everyone sees the same map, the same sites, and the same legends. When one person adds something, the others see it within a second or two, by themselves.

**Why it is needed.** People on a trip plan together and change plans on the way. Without a group trip, each person has their own copy, and the copies drift apart ("where is that restaurant Noa found?"). A group trip keeps everyone on the same map.

**What the group can do together:**

| # | What | Example |
| --- | --- | --- |
| 1 | **Start from a trip** | A public trip from the trip list, a file from an AI agent, or a trip built in the app, even an empty one (section 9.2) |
| 2 | **Add private places** | The apartment, a friend's home, the car park: seen only by the group, never sent to the public trips |
| 3 | **Change the trip together** | Every site added, changed, or removed reaches the others automatically (section 9.4) |
| 4 | **Show where I am** | One tap shows my current position to the group, as a pin on the map: once, never tracked (section 9.4) |
| 5 | **Navigate** | Everyone navigates to the same sites (section 7) |

**Who and when.** A small group of people who know each other, about 8 at most (a recommendation; the app does not count members), for the length of one trip. After the trip, each member keeps the trip on their phone.

**Basic principles:**

- **One way of sharing: Firebase**. The group's trip is kept in Firebase, a ready-made database run by Google, and every member's app reads and writes it by itself (section 9.5). An earlier design that sent everything through WhatsApp by hand was discarded as too clumsy.
- **Users never see Firebase.** It is set up once by the app's maker (section 9.5). Group creators and members just tap Start, Invite, and Join: no accounts, no sign-in, no settings.
- **No WhatsApp group is needed.** An invite link for someone who is not there in person can be sent any way, because it holds no key; the inviter approves each join (section 9.3).
- **Membership is simply having the group key**. Only apps that hold the key can read the group's data. The app keeps **no member list, no member IDs, and no names**.
- **What the group makes stays in the group**: the app has no way to send any trip to the public trips (section 8.5), also after leaving the group. How a group could offer its trip to a maintainer later is an open question (section 15, question 2).
- **Simple for everyone:** joining is scanning a QR code on another member's phone, or opening an invite link, and tapping Join.
- **A member's device can be a phone or a laptop**. To plan alone on a laptop and use the trip on the phone, start a group on the laptop and join it from the phone: a group of one person on two devices (section 4.3).

Release: group trips are scheduled in release C (section 13.3). Until then, members pass trips as files (section 13.3, release A).

### 9.1 What a group trip stores

On each member's phone, in the app's internal database:

| # | Item | Example | Leaves the phone? |
| --- | --- | --- | --- |
| 1 | The group's name | "Barcelona Dec 2026" | Yes, inside invites, and locked in Firebase |
| 2 | The trip | The Barcelona trip, with every site the group added | Yes, site by site, locked, in Firebase (section 9.5). Each site has its own ID and the time it was last changed; who changed it is not stored |
| 3 | The group's ID | A long random code | Yes, inside invites; it names the group's space in Firebase |
| 4 | The group key, and the write token made from it | (hidden) | Only inside invites. The key never goes to Firebase. The browser keeps it so that it can be used but not read out of the app |
| 5 | The manager token, on the manager's phone only (section 9.5) | (hidden) | Never in invites. Only its fingerprint is in Firebase. It can be moved to another member with "Hand over manager" |
| 6 | The group's offline area | A rectangle: four numbers | Yes, locked in Firebase, so every member can download the same offline map (section 7.4) |

Not stored anywhere: members, member IDs, names, phone numbers, email addresses, or any other contact details.

The internal database:

- It is the app's own storage on the phone, separate from trip files.
- "Save trip to phone" and feedback never read the group key, the write token, or the group's ID from it.
- The app sends no trip to the public trips, so a group trip never reaches them through the app (section 8.5).

### 9.2 Starting a group trip

**A group always starts with a trip**: the trip is either already in "My trips", or is brought in as the first step of starting the group. A group is never created without one. "Start a group" can be tapped on a trip in "My trips", or from More → Group; from there, the first screen is "Choose the trip", with these choices:

| # | Where the trip comes from | How |
| --- | --- | --- |
| 0 | **A trip already in "My trips"** | Picked from the list |
| 1 | **The public trip list** (the Trips repository) | Downloaded from the trip list (section 3.1) |
| 2 | **A file stored on the phone**, for example one an AI agent made | Added as a local trip (section 3.4) |
| 3 | **Pasted text**, from a message, a note, or an AI chat | Pasted ("Paste trip", section 3.4) |
| 4 | **A new trip**, possibly still empty | Created with a name and a place (section 8.1). To plan together from scratch, the group then adds the sites |

A trip brought in this way is also added to "My trips".

**Every trip is checked before it is used**, whatever its source: the app runs the checker (section 10.2) on its format and contents when the trip is added, and again when the group is started. A trip that fails the check cannot start a group; the app says what is wrong, in plain words.

```mermaid
flowchart TD
    A[Tap Start a group] --> B[Choose the trip]
    B --> C[The app checks the trip]
    C --> D[Name the group]
    D --> E[The app makes the group key and uploads the trip, locked]
    E --> F[Your group is ready: invite the others]
```

1. Tap **"Start a group"**, and choose the trip if asked.
2. **When the trip is already in "My trips"**, the app asks first: "Turn *Barcelona* into a group trip? Everything in it will be shared with the group, including the sites you added. Group trips can't be sent as requests to the public trips." with **"Use a copy for the group" (recommended)**, **"Use this trip"**, and **Cancel**. "Use a copy for the group" makes a copy (section 4.1) and starts the group with it, so the user's own trip stays as it is, with its requests still possible.
3. The app checks the trip, and suggests its title as the group's name. The member can change it. Before the group is created, the app shows the warning "Everything in this trip will be shared with the group, including the sites you added", with the personal-data check's findings (section 14.2).
4. The app does the rest by itself: it makes the group key, a long random group ID, and the write token, creates the group's space in the app's Firebase project, and uploads the trip into it, one locked entry per site, in one batch (section 9.5). Nobody signs in.
5. **"Invite now"** (section 9.3).

Rules:

- A trip can have only one group on each phone.
- A public trip that becomes a group trip still gets the trip owner's updates, offered as usual (section 3.1). The group's own sites, such as the apartment, are kept on top of it and are never replaced by an update.
- **The member who starts the group is its manager**. The manager's only extra right is **"Delete the group"**: removing the group and all its content from Firebase. In everything else, all members are equal. Nothing extra is needed to set this up: since the manager's app creates the group, it also makes a **manager token**, a long random secret kept only on the manager's phone, and stores only a fingerprint of it in Firebase (section 9.5).
- If the starter is offline, the upload waits on the phone and is sent as soon as there is internet (section 9.5).

### 9.3 Inviting and joining

Any member can invite, at any time. Both ways work the same: the invite holds only a one-use code, the person joining types their name, and the inviter approves (in person, section 14.3). Because the app keeps no member list or IDs, it does not matter who invites, how many invite at once, or in which order people join.

#### Two ways to invite

| # | Way | When | Valid | Approval | Where the group key goes |
| --- | --- | --- | --- | --- | --- |
| 1 | **In person, with a QR code (recommended)** | The members are together, for example at the airport or at a meeting before the trip | 15 minutes, while the screen is open, and only once | **The inviter approves** with one tap, seeing the person in front of them and the name they typed | **Not in the QR code.** After approval, the inviter's app sends it through Firebase, locked so that only the new member's app can open it |
| 2 | **An invite link, with approval** | Someone who is not there in person | 15 minutes, and only once | **The inviter approves**, after seeing the name the person typed | **Not in the link.** After approval, the inviter's app sends it through Firebase, locked so that only the new member's app can open it |

What a QR code holds: **only a long random, one-use invite code**, the same as an invite link. A photo of the screen therefore gives nothing usable: the code works once, for 15 minutes, and only after the inviter approves.

What an invite link holds: **the same one-use invite code**. No group name, no group ID, no key, and no name of the person invited. The trip itself is never in an invite: the new member's app reads it from Firebase after joining.

#### Inviting in person, with a QR code

1. A member taps "Invite" → **"Show QR code"**. The app draws the QR code on the spot, with the warning "Show this only to the person joining". It is valid for 15 minutes, once, and shown only while that screen is open.
2. The new member opens the app and taps **"Join with QR code"**. The app's own scanner opens the camera. The camera is used only for scanning; no picture is kept.
3. The new member types their first name and family name and taps **Join**. The inviter's screen shows "Tamar Levi wants to join. Approve?"; the inviter checks it is the person in front of them and taps **Approve**. The key is then sent through Firebase, locked for the new member's app, as for a link (below). Both phones need the internet at that moment.
4. If the new member does not have the app yet, the inviter's screen first shows a second QR code, **"Get the app"**, with only the app's address. The new member scans it with the phone's camera, adds the app to the home screen (section 3.1.3), opens it, and then scans the invite QR code from inside the app.

Why in person is safer: the inviter sees who is joining, so a wrong person cannot be approved by mistake. In both ways the group key never appears in a QR code, a chat, a chat backup, or the browser's history.

The QR code is free, with no outside service: making it uses a small open-source library (for example *qrcode-generator*, MIT), and scanning uses the browser's built-in barcode reader where there is one (Android) or a small open-source library (for example *jsQR*, Apache 2.0) on iPhone. Both are included in the app and listed in the notices file (section 14.1). The app asks for camera permission the first time someone scans.

#### Inviting with a link, with approval

Decided: an invite link holds no key, so a link that reaches the wrong person, is forwarded, or is found later in a chat backup cannot let anyone in by itself. The inviter approves each request, after seeing the name the person typed. This follows the way other apps handle invites: links with an expiry and a use limit, approval by the person who invited, and the key handed over only after approval.

```mermaid
flowchart TD
    A[The inviter sends an invite link] --> B[The invited person opens it and types their name]
    B --> C[Their app sends a join request, locked]
    C --> D{The inviter approves?}
    D -->|Approve| E[The new member gets the group key, locked for their app only]
    E --> F[The trip appears on the new member phone]
    D -->|Reject| G[The request is deleted]
    D -->|No answer in 15 minutes| H[The invite expires]
```

1. **The inviter taps "Invite" → "Send invite link".** The app may ask for a label for the inviter's own use, for example "Tamar". The label stays only on the inviter's phone; it is not in the link and is never sent anywhere.
2. **The app makes a one-use invite code**, a long random code, and creates a waiting place for it in Firebase. The link holds only that code. It is valid for 15 minutes, and can be used once.
3. **The inviter sends the link any way:** WhatsApp, email, or a text message. This is safe because the link holds nothing secret: no key, and nothing about the group.
4. **The invited person opens the link** (on iPhone: Copy, then "Paste invite" in the app; on Android, tapping it opens the app). The app asks for their **first name and family name**. Both are required.
5. **Their app sends a join request** through Firebase: the typed name, locked so that only the inviter's app can read it, and a one-time public key made by their app for this request. Their screen shows "Waiting for approval…".
6. **The inviter's app shows the request:** "Your invite **Tamar** was used by **Tamar Levi**. Approve?", with the warning "Tamar Levi will see the whole trip and future changes. Approve only if you know them." (section 14.2) After sending a link, the inviter's app keeps a "Waiting for Tamar…" screen open, so the request appears at once. If the inviter's app was closed, the request is shown as soon as it is opened, within the 15 minutes.
7. **Approve:** the inviter's app locks the group's name, ID, key, and write token so that only the new member's app can open them (with the one-time public key from step 5), and sends them through Firebase. The new member's app unlocks them, joins, and reads the trip.
8. **Reject**, or no answer within 15 minutes: the request is deleted, and the person sees "Your request was not approved" or "This invite has expired". Nothing about them is kept.

Rules:

- **One use:** once someone has sent a request with an invite, the same link cannot be used again. If someone else used it first, the right person's attempt shows "This invite was already used", so the mistake shows up within minutes; the inviter rejects the wrong request, or, if it was approved by mistake, the members start a new group.
- **The typed name** is shown only on the inviter's approval screen. It is locked in Firebase, and deleted with the request as soon as it is approved, rejected, or expired. It does not become a member list.
- **Only the inviter approves.** A request that the inviter does not answer within 15 minutes expires; the person asks for a new invite.
- Someone who declines, or who is rejected: nothing about them is stored, on any phone, and the app sends nothing on their behalf.

#### After joining

1. **The trip:** the new member's app reads the group's data from Firebase straight after Join, and has the whole trip at once, with everything the group added. A public trip keeps its `uid`, so the new member also gets the trip owner's updates later (section 3.1).
2. **The offline map:** if the group chose an offline area, the app offers "Download the group's offline map: Barcelona centre, 12.4 km², 38 MB. Wi-Fi recommended." The map itself is downloaded from the offline region catalog (section 7.4), not from Firebase: it is far larger than the trip.
3. **Nobody else needs to do anything.**

Someone who joins late simply gets an invite like everyone else; the app reads the current trip from Firebase.

### 9.4 Sharing in the group

Decided: **everything is shared automatically.** There is no "Share" button for the trip: every site a member adds, changes, or removes reaches the other members by itself, within about a second when their app is open, or the next time they open it. What is shared reaches only the group's members, and never the public trips or GitHub.

How a change travels:

1. A member adds, changes, or removes a site, or a legend entry. The change is saved in the trip on their phone, with the time (section 10).
2. The app runs the privacy checks (section 10.2), locks the changed site with the group key, and writes it to the group's space in Firebase (section 9.5).
3. Every other member's app receives it, unlocks it, merges it into their copy (rules below), and shows, for example, "1 new site: Café Jansen". Who made the change is not stored.

```mermaid
flowchart TD
    A[A member adds, changes, or removes a site] --> B[The app checks for private information]
    B --> C[The app locks the site and sends it to the server, with the version it started from]
    C --> D{Still at that version on the server?}
    D -->|Yes| E[The server saves it as the next version, in its own order]
    D -->|No| F[The member is asked: keep theirs, keep mine, or see both]
    E --> G[Every member app receives it within about a second]
```

Merging rules:

- **The server keeps the one true copy, and its order** (options A and B). Each site is its own entry in Firebase, by the site's own ID (not a user ID; there are none). Every change (add, change, remove) is sent to the server, which stamps it with **the server's own time**: the server's order is the truth, and the phones' clocks do not count.
- **A version check, so nothing is lost silently** (B). Each site's entry carries a **version number**, raised by one on every change. A phone may save a change only if the site is still at the version it started from: Firebase's security rules check it on the server ("compare and swap"), reading only the version, never the locked site. If another member changed the site meanwhile, the save is refused, and the app asks: **"Tamar changed Café Jansen meanwhile. Keep hers, keep yours, or see both?"** The member's choice is saved as the next version. The same happens to a change made offline, when the phone is back.
- **A removed site**: removing deletes the site's entry on the server, so no note is kept. Firebase tells every phone, at once when its app is open, or when it next opens; a phone that was offline learns it then. A change sent later to that site, from a phone that still had it, is refused by the server's rules (there is no version to start from) and the member is asked: **"Tamar removed Café Jansen meanwhile. Restore it with your change, or let it go?"** A new site is sent as new (version 0), so the server tells it apart from a change to a removed one.
- **New sites added on a phone** get an ID from OpenStreetMap when found by search, so that two members adding the same place get the same ID, or otherwise an ID made from the name and a short random part (section 10).
- **Only the server's clock counts**, so a phone whose clock is wrong cannot make an older change win.
- A new or changed legend entry is offered to each member, who takes it or skips it. If a member skips it, its sites appear under that legend's "Other" chip.
- **What is shared in the group stays in the group.** The app sends no trip to the public trips (section 8.5). The "Group only" mark (`groupOnly`, section 10), for a site such as the group's apartment, stays as an extra safeguard: the checker refuses such a site in a public trip.

#### What happens when several members change things

Every scenario of a group trip, and how the server's order (A) and the version check (B) handle it. **A**: every change goes to the server, which stamps it with its own time and keeps the one true copy. **B**: each site's entry on the server has a version number; a save is accepted only if the site is still at the version the phone started from, and otherwise the member is asked.

| # | Scenario | Example | How A + B handles it | What the members see |
| --- | --- | --- | --- | --- |
| 1 | Two members change **different sites** | Tamar fixes the market's hours; Daniel adds a note to the museum | Each site is its own entry on the server, with its own version: both saves start from the current version, so both are accepted | Both changes, on every phone, within about a second |
| 2 | Two members **add different sites** | Tamar adds a bakery; Daniel adds a gallery | Each new site is sent as new (version 0) and becomes a new entry | Both new sites, on every phone |
| 3 | Two members change **the same site** | Tamar fixes Café Jansen's hours; Daniel, at the same time, edits its description | The first save reaches the server and becomes the next version; the second still starts from the older version, so the server's rule refuses it. Nothing is overwritten | Daniel is asked: **"Tamar changed Café Jansen meanwhile. Keep hers, keep yours, or see both?"** His choice is saved as the next version |
| 4 | One member **removes** a site while another **changes** it | Tamar removes Café Jansen; Daniel edits it | Whichever reaches the server first lands. If the removal did, the site's entry is gone and Daniel's change has no version to start from, so it is refused. If the change did, Tamar's removal starts from an older version and is refused | The second member is asked: **"Tamar removed Café Jansen meanwhile. Restore it with your change, or let it go?"** (or **"Daniel changed it meanwhile. Remove it anyway?"**) |
| 5 | Two members **remove** the same site | Both remove the closed café | The first removal deletes the entry; the second finds nothing to remove, and nothing more happens | The site is gone for everyone; nobody is asked |
| 6 | A member is **offline**, or the phone is off | Daniel edits sites in the metro, without a connection | His changes wait on the phone, each with the version it started from, and are sent when he is back online; each is checked as in rows 1 to 4 | Daniel is asked only about a site someone else changed or removed meanwhile; he receives everything he missed when he opens the app |
| 7 | A phone was offline **for days** while a site was removed | Daniel's phone was off; Tamar removed the café | When Daniel opens the app, Firebase tells his phone which entries are gone, so his copy loses the café too. An old change of his to it is refused as in row 4 | The café is gone on Daniel's phone too; he is asked only if he had changed it |
| 8 | Two members add **the same place by searching** | Both add La Boqueria from the search | Both get the OpenStreetMap ID (`osm-n123456789`): the second add finds the entry already there, so it is treated as a change to it and checked as in row 3 | One La Boqueria; the second member is asked only if the details differ |
| 9 | Two members add **the same place by hand** (a long press, or a typed name) | Both drop a pin on the same café | Two IDs, two entries; the app notices a similar name within about 30 m | The app asks: **"Looks like the same place: Café Jansen. Merge or keep both?"** "Merge" keeps the newer details under one ID and removes the other entry |
| 10 | **Phones' clocks differ** | Daniel's phone is 10 minutes slow | Only the server's clock counts, so a wrong phone clock cannot make an older change win | Nothing |
| 11 | A **new legend entry** arrives | Tamar adds "Tapas night" | It is a change like any other, ordered by the server | Each member takes it or skips it; skipped, its sites appear under "Other" |
| 12 | A member **leaves**, or the group is deleted after the trip | — | Section 9.6 | Each member keeps the trip on their own phone |

What still needs proving when group trips are built (release C): that Firebase reports deletions to a phone that was offline for a long time (row 7). It does by design; a test proves it then.

#### "Share my location"

Decided: "Share my location" is shown only in a group trip, and reaches only the group.

How it works:

1. The user taps "Share my location" in the group trip.
2. The app shows the user's current position on the map, with the text "This shows where you are now", and asks to confirm.
3. The app locks the position (with its time and accuracy, and nothing else) and writes it to the group's space in Firebase. Every member's open app shows a temporary pin within about a second, labeled with the time, for example "Shared location, 14:05". **After 15 minutes**, every app removes the pin by itself, and Firebase deletes the entry soon after (section 9.5). A location is never part of the trip: it is kept in a separate list in the group's space, not with the sites, and never in the trip file on any phone.

How it fits sections 14.2 and 14.3:

- It only happens when the user taps it and confirms. It is never automatic and never repeated.
- It is a single position at one moment, not live tracking.
- The position is never stored in a trip file, in local changes, in "Save trip to phone", or in feedback. A member who receives it can choose "Add as site".
- The real risk is sharing from a private place, such as home: the group sees where it is. The confirmation screen shows the spot before sending, with the warning in section 14.2 ("Before anything leaves the phone"), and notices when the position is near a "Group only" site such as the apartment.

### 9.5 How group trips work with Firebase

Firebase is a ready-made database run by Google. It does the hard parts of sharing by itself: safe updates when several phones write at the same time, passing every change to every open app within a second, keeping changes made offline until the phone is back online, and deleting old data by date. Users need no account and set up nothing: the app signs in to it by itself, anonymously.

#### One-time setup by the app's maker

Done once, before group trips are built, with the app's own Google account (a dedicated address, not a work or personal one), with two-step sign-in. About 30 minutes, with a step-by-step guide; recorded in section 12.5 when done. Users never see any of it; every group trip, by every user, lives inside this one project. Claude never gets access to it.

| # | Step | What it is |
| --- | --- | --- |
| 1 | Create the Firebase project | On Firebase's free plan ("Spark"): no credit card |
| 2 | Add a web app | Gives the app its settings; its key is restricted to the app's address, `projects-rs.github.io` |
| 3 | Turn on anonymous sign-in | Each phone gets a random, hidden number; nobody signs in |
| 4 | Create the database (Firestore) | Where groups are stored |
| 5 | Set the security rules | Who may read and write what (below) |
| 6 | Set automatic deletion | Locations after 15 minutes; a group 30 days after its last change |
| 7 | Turn on App Check | Helps make sure only the real app talks to the project; before opening to the public |

No Google consent screen or brand check is needed, because users never sign in to Google.

#### What Firebase holds

```
groups/{group ID}                  the group: the check for its write token, and when it was last changed
groups/{group ID}/sites/trip       the trip itself: its title, legends, legend entries, offline area
groups/{group ID}/sites/{site ID}  one entry per site: { "data": "TM1.…locked site…", "changed": "…" }
groups/{group ID}/locations/{ID}   a shared location, locked: hidden by the apps after 15 minutes, then deleted
invites/{invite code}              a waiting place for one invite link: the join request (the typed name and a public key, locked)
                                   and the inviter's answer (the group's details, locked for the requester); deleted after 15 minutes
```

- **The group ID** is a long random code, known only to the members' apps; it travels inside invites. Each group lives under its own ID, so groups never mix.
- **Every site is one entry, locked with the group key:** the site as JSON, compressed, locked and sealed (AES-GCM, with a fresh random number for each write), and turned into plain letters and digits (Base64), starting with `TM1.` for the format's version. Google stores it but cannot read it. The `changed` time is also kept unlocked next to it, so that the safe update below can compare versions.
- **A removed site's entry is deleted** on the server; Firebase tells every phone, also one that was offline when it next opens (section 9.4).
- **Never in Firebase:** the group key, names, phone numbers, email addresses, or anything readable about the trip.
- **Each phone keeps its own full copy** of the trip, as an ordinary trip file (section 10), in the app's storage. It is the copy the member uses, also without internet. Firebase is only the meeting point.

#### How changes travel

1. **The first upload.** "Start a group" writes the whole trip in one batch: the trip entry and one locked entry per site, about 35 for Barcelona. If the starter is offline, Firebase's library keeps the upload on the phone and sends it as soon as there is internet; a member who joins meanwhile receives the trip as soon as it arrives.
2. **A member changes a site.** The app saves it in the phone's copy, locks it, and writes that site's entry with a **transaction**: "write mine only if it is newer than what is there". Firebase guarantees that nothing slips in between reading and writing; if someone wrote first, the app repeats the step with their version. So the newer version always wins.
3. **Every open app listens** to the group's entries. Firebase sends each change to them within about a second; the app unlocks it and merges it (section 9.4).
4. **Offline:** Firebase's own library keeps changes on the phone and sends them when the internet is back. A phone that was off or offline receives everything it missed when it opens the app.

#### Security rules (summary)

- A group can be read or written only by an app that knows its long random ID. Listing or searching groups is not allowed, so no one can find other groups.
- **Deleting the group** needs the **manager token**. The manager's app makes it when the group is created: a long random secret, kept only on the manager's phone. Firebase stores only its fingerprint (a one-way hash), so no one who reads the group, not even a member, can learn the token itself. To delete the group, the manager's app presents the token, and the rules check it against the fingerprint. Other members cannot delete the group.
- Writing also needs the group's **write token**, which is made from the group key and travels only in invites. An app without it cannot change a group, even if it learned the ID.
- An invite's waiting place accepts **one** join request, only before it expires; only the app that created it can write the answer.
- Every entry must have the expected shape and size; anything else is refused.
- The rules are reviewed in the security review before group trips are released (section 14.3).

#### Deleting after the trip

| # | What | When |
| --- | --- | --- |
| 0 | Invite waiting places, with any join request and its typed name | Automatically, 15 minutes after the invite was made |
| 1 | Locations | Each app removes the pin 15 minutes after it was shared; Firebase's automatic deletion then removes the entry, usually within a day (it is not instant). Until then the entry stays locked and is no longer shown |
| 2 | The whole group | When the group's **manager** taps **"Delete the group"** (only the manager can) |
| 3 | A safety net | Automatically, 30 days after the group's last change |

After deletion, each member keeps their own copy of the trip on their phone, as a local trip.

#### Free plan limits

As far as known on 2026-11-23, Firebase's free plan allows about 50,000 reads and 20,000 writes a day, and 1 GB of stored data, for the whole app (to be checked before release C, section 13.3). A group of four on a busy trip day uses a few hundred reads and writes, so about 100 busy groups fit on the same day, and the stored data has room for thousands of groups. When the free limits are reached, requests stop for the rest of the day: the app says so, and every member's phone keeps its full copy and its changes, which are sent once sharing works again. A paid plan, with small prices per 100,000 operations, can be chosen later if the app grows.

One group using up the limits for all (section 14.3): the daily limits are shared by every group of the app, and App Check does not stop someone using the real app, or a phone with a bug that writes in a loop. Before the app is opened to the public: the security rules limit how often one group can write (for example one write per site per few seconds, and a daily number of writes per group), the app itself never writes the same entry more than once in a short time, and when Firebase refuses, the app shows "Group sharing has paused" and offers "Save trip to phone".

#### Privacy

- Google stores the group's entries, but every entry is locked with the group key, so Google cannot read the trip or the locations.
- Google sees when phones connect, from which internet address, and the random hidden number of each phone. It sees no names, phone numbers, or email addresses.
- The data is deleted after the trip, as above.

#### Tests before release

| # | Test | Passes if |
| --- | --- | --- |
| 1 | The security rules: an app without the group ID, or without the write token, tries to read or write | Every attempt is refused |
| 2 | Offline: change sites with the internet off, then on | Every change reaches the other phones |
| 3 | The same site changed on four phones at once, many times | Every phone ends with the newest version |
| 4 | Twenty simulated groups on one day | Usage stays well within the free plan |

Most tests run against Firebase's free emulator on a laptop, without touching the real project.

#### Limits

- Firebase is one hosted service that all groups share. If it is down, or the free limits are reached, members can still pass the trip as a file until it is back.
- A member whose app is closed sees a shared location only when opening the app, within its 15 minutes: the app cannot show notifications while it is closed.
- Firebase belongs to Google, which runs it under its own terms; the terms are checked before group trips are built (section 13.3, release C).

### 9.6 Leaving, a new phone, and after the trip

- **Leaving:** a member taps "Leave group". The group, its key, and its ID are removed from that phone; the trip stays as a local trip, marked as a former group trip (section 8.5).
- **"Renew the group key"** (section 14.3, threat row 5; release C, step 13). Leaving relies on the person's own phone, so someone who left, kept an old backup, or lost an unlocked phone may still hold the key, and could go on reading the trip and every shared location without anyone noticing. The manager taps "Renew the group key" after someone leaves or a phone is lost. Each member's app that is still in the group answers with a one-time public key; the manager's app makes a new key, write token, and ID, locks the new key separately for each of those apps, sends it through Firebase, and re-locks the trip under the new ID. The old ID and its data are deleted, and the old key opens nothing new. A member whose app was not open gets a fresh invite.
- **A new phone:** the member gets a fresh invite from any member; the app reads the trip from Firebase.
- **After the trip:** the group's manager taps **"Delete the group"** and confirms, with the warning "This removes the group and all its content for everyone. Each member keeps the trip on their own phone." The app deletes the group's sites, locations, and pending invites from Firebase. The other members' apps notice and show "The group was deleted by its manager. Your copy of the trip is kept."; the trip stays on each phone as a local trip, marked as a former group trip.
- **Keeping the manager token safe:** it is kept in the app's storage, with the protections of section 3.3, and included in the user's backup file if they make one. After a reinstall, restoring the backup brings the manager's right back.
- **"Hand over manager":** the manager can give the role to another member, for example before leaving the group. In person, the manager's app shows a QR code holding only a one-use code; the other member scans it and the manager taps Approve, as for an invite. The new manager's app makes a new token, replaces the fingerprint in Firebase, and the old token stops working.
- **If the manager token is lost** (the phone is lost and there is no backup), nobody can delete the group, since nobody can prove they are the manager. Firebase then deletes it by itself, 30 days after its last change (section 9.5).

How the invite travels, and its limits (checked against section 14.2):

- **In person,** the QR code passes the invite from screen to camera; it is never sent anywhere.
- **An invite link holds no key**, only a one-use code, so it can be sent any way, and a link found later in a chat or a backup is useless. The key is handed over only after the inviter approves, through Firebase, locked for the new member's app.
- **A QR code holds the same one-use code** as a link, never the key, so a photo of the screen is useless (section 14.3).
- **The 15-minute limit** applies to both. Leaving the group does not take the key away. If someone was approved by mistake, or should no longer see the trip, the manager uses "Renew the group key" (above).
- **Sealed:** every entry is locked and sealed (AES-GCM). An entry that was altered, or not made with the group's key, is rejected (section 14.3).

### 9.7 Decided items

Earlier decisions, and how they changed:

1. ~~Phone numbers~~: decided, none are stored.
2. ~~Invites~~: decided, valid for 15 minutes and once. Both ways hold only a one-use code, never the key: in person a QR code, at a distance an invite link sent any way (WhatsApp, email, or a text message). The person types their first name and family name, and the inviter approves before the key is sent through Firebase.
3. ~~Removing a member~~: replaced. There is no vote and no member list; to shut someone out, the manager uses "Renew the group key" (section 9.6).
4. ~~The starter's role~~: changed. The starter is the group's manager, whose only extra right is deleting the group from Firebase; in everything else all members are equal. The manager is recognized by a manager token kept on their phone, with only its fingerprint in Firebase; the role can be handed over in person by QR code.
5. ~~Ending a group~~: decided, each member keeps the trip, or leaves whenever they like. The group's data in Firebase is deleted by its manager, or by Firebase 30 days after its last change.
6. ~~Group size~~: about 8 members, as a recommendation. The app does not count members.
7. ~~Checking that copies match~~: replaced. Every app reads the same data in Firebase, so a match code is no longer needed.
8. ~~Locked maps~~: no longer applies; locked maps were dropped.
9. ~~Release~~: decided, group trips are built in release C (section 13.3; moved before the AI toolkit).
10. ~~Signed changes~~: replaced. There are no member keys or signatures; the group key, its seal (AES-GCM), and the write token show that data came from the group.
11. ~~New group key~~: replaced. A new key comes with a new group.
12. ~~Member IDs and names~~: decided, none.
13. ~~WhatsApp group~~: replaced. No WhatsApp group is needed. Invite links can be sent any way; "Share my location" goes only through Firebase.
14. ~~What a change carries~~: decided, one locked site at a time, merged by each site's ID and last-changed time.
15. ~~One way of sharing~~: decided, Firebase only. The two-stage plan (WhatsApp first, then a hybrid) and the shared Google Sheet were discarded.
16. ~~Requests from a group trip~~: decided, none: the app sends no trip to the public trips at all (section 8.5).
17. ~~Starting a group~~: decided, always with a trip, chosen or brought in as the first step, and checked.

## 10. Trip file format

One JSON file per trip.

```json
{
  "formatVersion": "3.0",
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

**Fixed in every format version** (from the review of plan PR 7). The app's code relies on this shape, for example to name the site or entry a problem is about (section 10.2), so these rules hold for every 3.x version, and change only with a new major format, by section 11.1:

1. `sites` and `legends` are top-level lists of the trip, never inside another field.
2. The names `sites`, `legends`, `entries`, `name`, and `id` never change.
3. A legend's entries may mean anything: days, routes, favourites, cities, kinds. A new way of grouping sites is a new **legend**, never a new kind of list.
4. Entries exist only inside legends (`legends[].entries[]`), and an entry lists its sites by their `id` in its `sites` list.
5. Lists stay lists `[ ]`, never groups keyed by ID (`"sites": { "sagrada": … }`): the order of an entry's sites is its display order, and a place in the file is written with numbers (`/sites/3`).
6. `name` is always plain text. A name in another language comes as a new, separate field, never by turning `name` into a group.
7. Every site, legend, and entry has an `id`, unique in its list, never changed once given: entries refer to sites by it, and group trips merge by it (section 9.4).
8. Within a major version, fields are only added, and optional; never renamed, removed, or changed in type (section 11.1).
9. A file nests at most 12 levels (the limits below).

For format 3.0, the schema enforces rules 4, 5, and 6, and that every site, legend, and entry has an `id`; the checker, that IDs are unique (section 10.2, rule I6). The others are kept by review of every format change.

Rules:

- `formatVersion`, `iconSetVersion`, and `revision` follow section 11. The format is **3.0** (plan PR 6); its exact rules, kept forever, are the schema `schema/trip-3.0.json`, and the app's types are in `src/format/trip.ts`.
- `uid` is the trip's permanent identity: a random code (a UUID) made once, when the trip is first created, and never changed, even when the trip is renamed, moved, or published. Two trips never share a `uid`; in the Trips repository the maintainer's tool makes it, and the check refuses one already published or one that changed (section 12.1).
- `id` values are unique, lowercase, with no spaces. The trip's own `id` is a readable short name; it is not used to recognize the trip, because two people can choose the same name, and two public trips in different folders may share it (section 12.1).
- `icon` must be an icon ID from the icon set version named in `iconSetVersion` (section 5.4).
- A legend is a list of **entries** ("Day 1", "Architecture"); each entry has a `color` and the IDs of its sites. Sites have no color of their own.
- Every site listed in a legend entry must exist in `sites`.
- `address` empty: the card shows `lat, lng`.
- `url` empty: the card shows no link line.
- `phone` is optional: **a public place's phone number** (a restaurant, a museum, a ticket office), written with digits, spaces, dashes, brackets, and a leading `+` for the country (`"+34 900 000 000"`). The card shows it with a **Call** button, which opens the phone's dialer with the number (step 4, plan PR 12): the user taps Call, the app calls no one itself. A "Home / accommodation" site may have one too: it marks where the user stays, such as a hotel, whose number is public.
- `email` is optional, the same way: **a public place's e-mail address** (a restaurant's bookings, a museum's information). The card shows it with an **E-mail** button, which opens the phone's mail app with the address filled in, on a "Home / accommodation" site too. It holds plain address characters only (letters, digits, `.`, `_`, `+`, `-`, then `@` and a domain), so it can carry no extras such as `?cc=me@evil.com` (from the security review of plan PR 6).
- `hours` is optional for every site. A day left out means closed that day. Two periods in one day are written `"09:00-13:00, 16:00-20:00"`. A period that ends earlier than it starts runs past midnight: `"19:00-02:00"` on Friday means open until 02:00 on Saturday morning. `closedDates` lists single closed days. `"hours": "always"` marks a site that is always open, such as a viewpoint or a promenade, and the card shows "Always open". Without `hours`, the hours are unknown and the card shows no hours line.
- `place` says where the trip is: `country`, the ISO 3166 two-letter code (`"ES"`; the app shows the country's name in the user's language), `city` (optional), and `timezone`, the trip's IANA time zone (`"Europe/Madrid"`), in which open or closed is worked out. The trip list is sorted by country and city (section 3.1).
- **No dates of travel**: the format has no field for when a trip happens, because the dates of a trip tell others when a home is empty (section 14.2). A trip keeps only `created`, when it was first made, and `changed`, when its content last changed, both optional and in UTC (`"2026-12-02T18:30:00Z"`). A Day legend names its entries "Day 1", "Day 2", not dates; the checker asks about dates written in a trip's texts (rule P7).
- **Limits** (so a file cannot freeze the phone): at most 500 sites, 20 legends, and 50 entries in a legend; a name or title up to 100 characters, an address up to 200, a description or a link up to 2,000; a file up to 0.5 MB (about ten times a real trip, and more than the biggest honest one, about 470 KB), nested at most 12 levels deep (a trip needs 6, so 6 levels are left for later versions; plan PR 7, after a test file nested 100,000 levels deep filled the memory), and with no list longer than 500 items, the longest the format allows (the security review of plan PR 7 found that checking a far longer list item by item could freeze the phone).
- **Copyright, license, and credits**. They are kept inside the trip file, because a JSON file cannot carry a comment line like the notice at the top of a code file (section 14.1).
    - `copyright` is the notice exactly as it is shown, for example `"© 2026 The Trip Map authors"`. For trips in the Trips repository today it is always "The Trip Map authors".
    - `license` is the license's standard short code (SPDX). Today it is always `"CC-BY-4.0"`. A trip built mostly from OpenStreetMap data may need `"ODbL-1.0"` (section 14.1).
    - `credits` lists who made the trip, including people whose suggestions a maintainer added, if they chose to be named. Anyone can stay anonymous.
    - All three are optional in a local trip. The checker refuses a trip for the Trips repository without `copyright` and `license`.
    - A maintainer fills them in for a public trip, with each person named as they chose, or "anonymous". An AI agent that writes a trip fills them in too (section 8.6).
    - The app shows them on the trip's info screen.
- `verified` is optional. `false` marks a site whose details were made by AI and not yet checked; the card shows "not yet verified" (section 8.6). Left out, the site counts as checked.
- `source` is optional. `"osm"` marks a site whose details came from OpenStreetMap; the card shows the OpenStreetMap credit (sections 8.4, 14.1).
- The order of sites inside a group is the display order. In a Day group it is the visiting order.
- **Fields for group trips** (section 9.4). All are optional, and none of them names a person:
    - `changed` on a site: when the site was last added or changed, in UTC, for example `"2026-12-11T14:05:00Z"`. Used to keep the newest version when copies are merged.
    - A **removed site** is simply gone from `sites`: in a group trip, the group's server handles removals (section 9.4), and a file never keeps notes of what was removed.
    - `groupOnly: true` on a site: seen only by the group, such as the apartment. The checker refuses it in a trip for the Trips repository.
    - `offlineArea` on the trip: the group's offline area, as a rectangle, `{ "south": 41.37, "west": 2.14, "north": 41.42, "east": 2.20 }` (section 7.4).
    - **Site IDs for sites added on a phone or by an AI agent**: a site found through OpenStreetMap's search gets an ID built from its OpenStreetMap number, for example `osm-n123456789`, so that two members who add the same place get the same ID and a merge keeps one site. Any other new site gets an ID made from its name and a short random part, for example `cafe-jansen-7k2m`, so that two different places with the same name never share an ID. An AI agent uses the OpenStreetMap number when it knows it.

### 10.1 Trip files written outside the app

A trip file can be written outside the app, by a person or an AI tool. What helps, and what checks it:

- **A machine-readable description of the format** (a schema), so that editors and AI tools can check a file while writing it.
- **The icon set** as a file, with each icon's ID, name, and the version it was added in (section 5.4).
- **An entry point for AI coding tools** in each repository, stating what the repository is, where things are, and the working rules: changes arrive only as change requests, the checks must pass, and only the owner merges and publishes (sections 12.2, 12.3).
- **A description of how the app is built,** for anyone changing it. This document says what the app does. That one says how.
- **Positions looked up, never from memory.** An agent never writes a site's latitude and longitude from memory: it looks each one up in OpenStreetMap, writes it with at least 5 decimals (about 1 m, so a pin shows no drift on the map; more are fine; the owner's decision), and lists for the owner the sites it could not confirm, to be checked on the ground. Two kinds of site are found differently (the owner's decision): a **lasting place** (a museum, a landmark, a church, a monument, a station, a park) is found by its name and kind, and its position may also come from Wikidata, whose data is free of conditions (CC0), when it has at least 5 decimals and lies within 50 meters of the same place in OpenStreetMap; for a large place, an entrance is taken, so navigation leads to a door. A **changing place** (a restaurant, a bar, a café, a shop, a club) opens, closes, and moves, and is often missing from OpenStreetMap: it is found only in OpenStreetMap, by its name or its street address, and left out when neither gives the place itself. `tools/check-coordinates.ts` looks up every site of a trip in OpenStreetMap's search service, at most one request a second as its rules ask (section 8.4), by its name in the trip's city; when that is not found or too far and the site has an address, by its address too, taking only the exact building, with its house number, never a street alone (the owner's decision); it reports each site more than 50 meters from what it finds (the owner's decision), not found at all, or written with fewer than 5 decimals; the skill tells the agent to run it together with the checker. The tool identifies itself to the service, keeps the answers it already got so a place is not asked twice, and runs when an agent or a person starts it, and in `trip-db`'s check on a pull request, only for the trips the pull request adds or changes, as notes for the owner that never fail the check (section 12.1). A trip whose positions come from OpenStreetMap carries its credit, "© OpenStreetMap contributors", in `credits` (section 10); when a trip is built mostly from OpenStreetMap's data, its `license` is settled by section 14.1. Reason: the AI-written Haifa test trip had sites 100 to 200 meters off, written from memory, and the checker sees only a position's form, not whether it is true (section 10.2, rule I4). Built in plan PR 31.

### 10.2 Checking a trip file

One set of rules is used everywhere, so that a file accepted in one place is accepted in all.

What is checked:

- The file is valid JSON and has a format version the app can read.
- Required fields are present and of the right kind.
- IDs are unique.
- Every icon ID belongs to the icon set version the trip names in `iconSetVersion`.
- Every site listed in a legend entry exists.
- Every group has a valid color.
- Coordinates, opening hours, time zone, and links are well formed.
- Every link passes the link check (section 14.3.2).
- No private information appears in the text fields or links of a group or public trip (the privacy rules below, also called the personal-data check); `trip-db`'s automatic check runs the same rules.

The report lists each problem with its location in the file and a plain explanation, for example: entry "Day 1" lists site "sagarda", which does not exist.

#### The checker's rules

The tables below list every rule the checker applies, grouped by kind. Each rule has a **level**:

- **Error**: the trip is not accepted until the problem is fixed.
- **Ask**: the user is asked to confirm before the trip is used.
- **Note**: the problem is shown, but does not stop the trip.

Some levels depend on what the trip is for: "public" is a trip for the Trips repository, and "group" a trip shared with a group (see "Contexts" below). Every rule has its own test (plan PR 7).

**Contexts** (from the review of plan PR 7). The checker is told what a trip is checked for, and each rule applies only where it is right:

| Context | When | Rules that apply only here |
| --- | --- | --- |
| `own` | A trip kept on this phone only ("Add local trip", "Paste trip", a trip from the trip list) | — |
| `group` | A group trip, and every change to it that another member sends (release C) | The privacy rules except P6 (a group trip may keep group-only sites, such as the apartment) |
| `public` | A trip for the Trips repository: checked on GitHub, on every pull request and when it is published (section 12.1) | I10, I11, the privacy rules |

The user's own trip stays on the phone, so the privacy rules never run for `own`. In the code the context is `CheckContext` in `src/format/check-trip.ts`. The messages name the site or entry and say how to fix it.

**Integrity: the file and its references**

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| I1 | The file is valid JSON, an object, at most 0.5 MB | Error | A cut-off file; a list instead of an object | This file is not a trip: it is not valid JSON. |
| I2 | `formatVersion` is readable: 3.x opens; an older major opens only through a proven conversion, otherwise it is obsolete (section 11.1); a newer major does not open | Error | `"formatVersion": "4.0"` | This trip needs a newer version of the app. |
| I3 | Every required field is present, with the right type (the schema) | Error | A site with no `lat`; `"revision": "7"` | Site "Sagrada Família" has no latitude (`lat`). |
| I4 | Values in range and well formed: coordinates, IDs, colors `#RRGGBB`, dates, hours `09:00-18:00`, the time zone, the country code, a public place's `phone` and `email` | Error | `"lat": 141.4`; `"mon": "9-18"`; `"country": "Spain"` | Site "Café X": opening hours on Monday should look like 09:00-18:00. |
| I5 | The limits of section 10 | Error | 600 sites; a 5,000-character description | This trip has 600 sites; the most is 500. |
| I6 | Every ID is unique: sites, legends, entries in a legend | Error | Two sites with `"id": "cafe"` | Two sites have the same ID "cafe". |
| I7 | Every site an entry lists exists | Error | Entry "Day 1" lists "sagarda" | Entry "Day 1" lists site "sagarda", which does not exist. |
| I8 | No site listed twice in the same entry; nothing refers to itself | Error | "sagrada" twice in "Day 1" | Entry "Day 1" lists site "sagrada" twice. |
| I9 | Every icon is in the icon set the trip names (`icons/icons.json`, each icon with the version it was added in) | Error | `"icon": "castle-x"` | Site "Castle" uses icon "castle-x", which is not in icon set 1.0. |
| I10 | A public trip has a `copyright` that is not empty, and a `license` that is `CC-BY-4.0` or `ODbL-1.0` (section 10) | Error (public) | No `license`; `"copyright": ""`; `"license": "whatever"` | A public trip's license must be CC-BY-4.0 or ODbL-1.0, not "whatever". |
| I11 | No group-only site in a public trip | Error (public) | `"groupOnly": true` | Site "Apartment" is for the group only and cannot be public. |
| I12 | A site in no legend entry; an empty entry; a field the format does not know | Note | `"adress"` (misspelled) | Site "Café X" has a field "adress" that the app does not use. Did you mean "address"? |
| I13 | Links: every link passes the link check | — | — | **Decided in one place, section 14.3.2**: the link rules R1 to R6, harmful-site lists, and dead links, with where each runs (on the phone, on GitHub) and when it is built |

**Privacy: draft** (all the rules about private information in a trip; the app's privacy policy is section 14.2)

> **Draft, not built: postponed** (the owner's decision). This whole part, the privacy rules P1 to P7 included, is a draft. It is rethought after navigation works (release B), then built in release C, step 11 (plan PR 8), before any trip is shared. Until then the app makes no group or public trip, so nothing needs it.

Principle: no trip that others see holds private information. Private information in a trip is:

- the place of someone's own home. A "Home / accommodation" site marks where the user stays, such as a hotel or a rented apartment: not private, so it keeps its exact position, phone, and e-mail in every trip. The checker cannot tell which site is someone's own home; the review before sharing or sending catches it (section 14.2);
- phone numbers, e-mail addresses, and names of private people;
- booking and confirmation codes, ticket numbers, door, key-box, and safe codes, and Wi-Fi passwords;
- payment card numbers, bank details, and passport or identity numbers;
- **the dates of a trip:** when someone travels tells others when their home is empty. The format has no dates of travel (section 10);
- links that carry personal tokens, such as a link to a personal booking page.

**When they run.** Only for `group` and `public` trips, never for the user's own trip, which stays on the phone. On the phone, before a trip is shared with the group (release C), together with the review of section 14.2. On GitHub, `trip-db`'s check on a pull request (`tools/trip-db-tools.ts`, plan PR 31) runs them, once they are built, for the trips the pull request adds or changes; GitHub runs P3 to P7 only, because the user's phone, e-mail, and names list never leave the phone.

The privacy and security rules read **every text in the file**, in every field, including fields the format does not know (from the security review of plan PR 6). Unknown fields stay allowed, so a trip in a newer format (3.1) still opens (section 11.1, rule I12), but nothing hides in them: `"doorCode": "4321"` is asked about like a door code written in a description.

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| P1 | The user's own phone number, typed in the review before sharing or sending (section 14.2), used for this check only and never kept. Two numbers that both start with a country code (`+` or `00`) are compared whole, so +971 54… is not +972 54…; otherwise by the last 9 digits, so a leading 0, spaces, and dashes do not matter | Error, the same number; Ask, one digit different or missing | "2025550143" when the user typed "+1 202-555-0143" | Site "Apartment" holds your phone number. Remove it. |
| P2 | The user's own e-mail address, typed and used like P1. Compared without regard to capitals | Error, the same address; Ask, the same name before the `@` with another domain, or that name alone | "Dana.Levi@Example.com" when the user typed "dana.levi@example.com"; "dana.levi@example.org" | Site "Café X" holds your e-mail address. Remove it. |
| P3 | A card number (13 to 19 digits that pass the card check digit), a bank account (an IBAN that passes its check digits), or a passport or identity number (a number next to the word "passport" or "ID") | Error | A 16-digit card number | Site "Hotel" has what looks like a card number. Remove it. |
| P4 | Booking codes, door or key-box codes, Wi-Fi passwords: "code", "PIN", "password", or "wifi" (also in Hebrew, such as "קוד כניסה") next to a number or word. Not "postal code" or "zip code" | Ask | "Door code 4471" | Site "Apartment" may hold a private code. Remove it, or keep it? |
| P5 | Links with personal tokens (`token=`, `booking=`, `ref=`, a long random path) | Ask | `…/reservation?token=8f2…` | Site "Hotel": this link may open your personal booking. |
| P6 | Names of private people: a name on this phone's private names list (the user's own name when joining a group, the names of people asking to join, invite labels; kept on this phone only), or two capitalized words after "ask for", "contact", "host", or "call" | Ask (public) | "Ask for Daniel Cohen" | Site "Café X" may name a private person. |
| P7 | Dates or weekdays of travel in a trip's texts (title, entries, descriptions, links): a month or weekday name next to a number, or a date in numbers. Not a weekday or month before a time ("Mon 9:00"), which gives opening hours, and not the place's own dates (`hours`, `closedDates`) or `created` and `changed` | Ask | "Fri Dec 11"; "Dec 10–15"; "11/12" | "Fri 11" may tell others when you travel. Use "Day 1", or remove the date? |

- **Error** keeps Send off until the text is edited, each finding highlighted. **Ask** shows each finding with "Remove" or "Keep, it's public information".
- **Its limit:** free text can never be checked perfectly. The rules catch the common mistakes; the person reading every text in the review catches the rest (section 14.2).

**Security** (section 14.3). The rules for **links** are all in section 14.3.2 (rule I13 above); these are the rules for every other text.

| # | Rule | Level | Example caught | Message |
| --- | --- | --- | --- | --- |
| S1 | No markup or script in text: `<script`, `<img`, `on…=`, `javascript:` in names, addresses, or descriptions | Error | `"name": "<img src=x onerror=…>"` | Site name contains code-like text, which is not allowed. |
| S2 | No hidden characters: zero-width spaces, right-to-left overrides, control characters. Allowed, because ordinary text needs them: tab and new line, the zero-width joiner (emoji such as 👨‍👩‍👧) and non-joiner (Persian), and the plain left-to-right and right-to-left marks of Hebrew and Arabic | Error | A name that reads differently than it is | Site "Café X" contains hidden characters. |

Even if a rule missed something, the app shows every text as plain text, never as code (section 14.3): the checker is the first wall, and plain text the second.

**How the checker is built** (plan PR 7)

The checker is one file, `src/format/check-trip.ts`, with a few helper files next to it in `src/format/`.

- **Where it runs.** It is plain TypeScript: it shows nothing on the screen, stores nothing, and never uses the network. So the same code runs on the phone and on a computer (Node): in the tests today, and in `trip-db`'s check on GitHub later.
- **What goes in, and what comes out.** It receives the trip file's text, and returns:
    - the trip, when no problem has the level Error; otherwise no trip;
    - the list of problems. Each problem names the rule it breaks, its level, where it is in the file (such as `/sites/3/lat`), and a message in plain words.
- **Who checks which rule.**
    - The rules written in the schema (I3, I4, I5, I8, and link rule R1) are checked by the schema itself. The build turns the schema into plain JavaScript with Ajv (section 13.9.5), and each problem the schema finds is reworded to name its site or entry.
    - Every other rule is our own code.
- **When it stops early.** A file that is not JSON, is in a format version the app cannot read, is nested deeper than 12 levels, or holds a list longer than 500 items, is never a trip: it gets that one problem, and nothing else is checked. The list's limit is read from the schema by the build, and checked before the schema runs, so the schema never walks a list far over its limit.
- **On the phone, in a background thread** (built in plan PR 28). The checker runs in a Web Worker, a second thread of the app given by the phone's browser, so the screen never freezes while it works; the screen shows "Checking the trip…". If no answer comes within **10 seconds**, the app ends the worker, adds nothing, and says: "This file could not be checked: it may be broken. Try another file." The slowest honest trip takes about a tenth of a second on a phone, so 10 seconds stops only a broken or crafted file. It covers every check on the phone: "Add local trip", "Paste trip", the kept trip checked again when the app opens, and later downloads and group changes. In Node (the tests, `trip-db`'s check) the checker runs directly. The security policy already allows a worker from the app's own site.
- **One source for the format.** The format's version is written only once, as `FORMAT_VERSION` in `src/format/trip.ts`. The build picks the schema file by that version, and reads from the same schema the list of known fields for rule I12, so the two never drift apart.
- **What comes later.** The privacy rules (P1 to P7) are a draft, not built: postponed until navigation works, then rethought and built in release C, step 11 (plan PR 8), before sharing (release C), with the user's phone and e-mail from the review of section 14.2. The app's "Add local trip" and "Download a trip", which use the checker, came in plan PR 28.

Where the check runs (no server is needed, and no trip file is ever uploaded or stored):

| Place | Who uses it | How |
| --- | --- | --- |
| **In the app** | Everyone | Automatically, whenever a trip is added (trip list, group, "Add local trip", "Paste trip") and before any request is sent; whenever the user adds, changes, or removes a site, the whole trip with the change, before it is saved (section 8.2), because a pasted link or text may be harmful and some rules (I6, I7, I12, the limits) need the whole trip; after each **update of the app**, the trip kept on the phone, because a new version may have new rules: a question or an error shows the same report as for a new trip, and the trip opens only after the user's choice; Close keeps the trip, so the question comes again at the next start; the app knows it was updated by the version it keeps next to the trip, the one that accepted it; a trip kept with no version, or whose text is no longer JSON, is checked the same way; at every other start there is no check: everything the app keeps passed the full check before it was kept, so the app only decodes the saved text (JSON) into the trip the map draws (a trip changed outside the app: section 14.2); its notes were seen when it was added, so they are never shown again (plan PR 34); and whenever an **update arrives**: a new version of a trip from the trip list (part A3), checked whole before it replaces the user's copy, and every change another member sends through the group server (release C), checked in the `group` context before it is applied, because another phone may be faulty or a sender harmful. A change that fails is not applied, and the user is told. A trip that fails is not added; the app shows the report in plain words and, for a trip made by AI, a ready "please fix" text to paste back to the AI |
| **Checker scripts**, `https://projects-rs.github.io/trip-map/ai/checker/` | AI agents that can run code (ChatGPT and Claude, for example), and advanced users | `check-trip.py` (Python) and `check-trip.mjs` (JavaScript). The agent downloads one and runs it on its own file: nothing is sent anywhere |
| **Checker page**, `https://projects-rs.github.io/trip-map/check/` | People | Paste or open a trip file; the check runs inside the person's own browser. Nothing is uploaded |
| **The schema** | JSON editors and AI agents | To check a file while writing it (section 10.1) |
| **Automatic check on GitHub** | The Trips repository | Every pull request that adds or changes a trip is checked before it can be merged (goal 10) |

All of them use the same rules, generated from the schema and the trip guide, so a trip accepted in one place is accepted in all.

How AI agents are directed to the check: the toolkit's entry page (`ai/index.md`) and the skill both end with this step:

> **Final step: check the trip before you give it to the user.**
>
> 1. **If you can run code:** download `https://projects-rs.github.io/trip-map/ai/checker/check-trip.py` (Python) or `check-trip.mjs` (JavaScript), and run it on your file, for example `python check-trip.py trip.json`. Fix every error it lists and run it again, until it prints **"OK: the trip is valid"**.
> 2. **If you cannot run code:** go through the checklist below yourself, line by line. Then tell the user: "Add this file in ZiziTripo with **Add local trip**. The app will check it, and if anything is wrong, it gives you a text to paste back to me." People can also paste it into `https://projects-rs.github.io/trip-map/check/`.
>
> Checklist: every legend entry has a color · every site in an entry exists in `sites` · every `icon` is in `icons.json` · hours written like `09:00-18:00` · `timezone` set · no `uid` (the app adds it) · descriptions in your own words · no names, phone numbers, emails, or exact home addresses.

The checklist is generated from the same rules as the checker, so the two never disagree.

Possible later, only if many agents without code tools need it: an upload address where any agent sends a trip and gets the report back. It would need a small server (for example a free "serverless" function), and would store nothing. It is not part of this version.

## 11. Versioning

Four separate numbers are used. Each answers a different question.

| Number | Where | Answers | Changes when |
| --- | --- | --- | --- |
| Format version | `formatVersion` in each trip file | Can this app read this file? | The file format changes |
| Icon set version | In the app's icon set file, and as `iconSetVersion` in each trip file | Does this app know all the icons this trip uses? | Icons are added or changed |
| Trip revision | `revision` in each trip file | Has this trip's content changed? | A change to the trip's content is published |
| App version | Shown in the app's Settings | Which app release is this? | Every app release |

### 11.1 Format version

Written as `major.minor`, for example `"2.0"`.

- **Major** (2.0 → 3.0): a breaking change. An app that does not know the new format would show the trip wrongly or fail. Examples: a field is renamed or removed, the legend structure changes, a field's meaning changes.
- **Minor** (2.0 → 2.1): an addition that older apps can safely ignore. Example: a new optional field.

New icons do not change the format version. They change the icon set version (section 11.4).

The test for deciding: would an app that does not know about this change show the trip wrongly? If yes, the change is major. If no, it is minor.

How the app behaves:

| Trip file compared with the app | Behavior |
| --- | --- |
| Same major, same or older minor | Opens normally |
| Same major, newer minor | Opens. Unknown fields are ignored. |
| Older major | Opens only if its conversion was proven on the real trips; otherwise the trip is obsolete, and the app says how to get it back (below, "When the format changes"). |
| Newer major | Does not open. Shows "This trip needs a newer version of the app", with an Update button. |

Process:

- The format changes only when an app feature needs it. The change is decided as part of designing that feature.
- Every change is recorded in the format history below.
- The trip guide (section 8.6) states the current format version. An AI tool always writes the current format.

#### When the format changes (replacing the earlier automatic conversion)

**Old trips must never be damaged.** Converting people's trip files automatically cannot be proven safe in advance: only a real format change, tried on the real trips, shows whether a conversion works. So the rule is to **avoid breaking changes**, and to accept that a trip may become obsolete rather than risk converting it wrongly.

1. **Additions, not breaking changes.** A new need is met with a new **optional field** (a minor version, 3.0 → 3.1). Older trips simply lack it, and keep opening as they are, with nothing converted. This is how `phone` and `email` were added.
2. **A breaking change only when there is no other way.** If one is ever needed (a field renamed, moved, or given a new meaning), its conversion is written **at that time** and **tested on the real trips**: every public trip in `trip-db`, and real samples of local and group trips, each compared before and after.
3. **Public trips are converted on GitHub, not on phones.** The conversion runs once in `trip-db`, as a pull request the owner reviews: every trip's before and after can be seen, and nothing changes until the merge. Phones then download the new version from the trip list.
4. **Trips that live only on a phone** (local and group trips):
    - **If the conversion was proven** on the real trips, the app converts them when they are opened. The original is kept until the converted trip passes the checker and is saved, so a failure changes nothing.
    - **If it cannot be made reliable, the old format becomes obsolete.** The app does not open such a trip, and says: "This trip was made for an older version of ZiziTripo and can't be opened any more. Download it again from the trip list, or open a backup file." Nothing is converted badly, and nothing is lost silently: the file stays on the phone, untouched.
5. **A newer format than the app knows** (a newer major) still does not open: "This trip needs a newer version of the app", with an Update button.

Format 3.0 is the first format in use, so no conversion exists yet. When one is written, it is one small step from the old major to the new (`src/format/convert/3-to-4.ts`), kept with the old version's schema (`schema/trip-3.0.json`) and its tests: real old files and the exact files they must become.

Format history:

| Version | Date | Change | Why major or minor |
| --- | --- | --- | --- |
| 1.0 | 2026-11-14 | First format: sites carry `category` and `day`; legends hold colors | First version |
| 3.0 | 2026-12-03 | Each legend's `groups` renamed to `entries`; `timezone` moved into the new `place` (`country`, `city`, `timezone`); optional `created` and `changed`, and no dates of travel; the limits; the schema `schema/trip-3.0.json` (plan PR 6) | Major: a field renamed and one moved. No conversion step: no file existed in users' hands |
| 2.0 | 2026-11-14 | Sites own an `icon`; legends are lists of groups, each with a `color`, that refer to site IDs; `id`, `iconSetVersion`, `revision`, `timezone`, `start`, `address`, `url`, `hours` added | Major: the legend structure changed |

### 11.2 Trip revision

- A whole number that starts at 1 and goes up by one with every change to the trip's content.
- The app compares it with the revision it last saw, to detect "this trip was updated" and show what changed.
- When the trip owner approves a proposal, the newest file is fetched, the approved sites are added, and the revision is raised by one.
- It describes the trip's content only. It is unrelated to the format version.

### 11.3 App version

- Written as `major.minor.patch`, for example `2.1.0`.
- Major: a redesign, or a new format major. Minor: a new feature. Patch: a fix.
- Written in one place: `version` in `package.json`. The build copies it into the published app (`version.json`), where Settings shows it and updates compare it, and into the app's code (`src/app-version.ts`, only that field), where the app compares it at start-up with the version that accepted the kept trip, to know it was updated (section 10.2).
- A pull request that changes the app raises the version: a patch for a fix, the minor for a feature, the major for a redesign. An automatic check fails the pull request if it changes the app without raising the version. A pull request that changes only documents, tests, workflows, or the build and test tools that never reach the phone keeps the version.
- **Raised by a command, never typed**: `npm run version:patch` or `npm run version:minor`, once per pull request, one step from `main`'s version; the skill `raising-version` gives the rules for the choice. The check also fails a pull request whose version rose by more than one step, and the build stops on an invalid number (section 13.9.4). Only the choice between patch and minor is left to the review.
- Each published version is a release: a Git tag `v<version>` and a GitHub Release with the built app attached (section 13.7).
- Each app release states the highest format version it reads and the icon set version it carries.

### 11.4 Icon set version

Written as `major.minor`, for example `"1.0"`.

- **Minor** (1.0 → 1.1): icons are added. Existing trips are not affected.
- **Major** (1.0 → 2.0): an icon's meaning changes, or the set is reorganized. This should be rare, because icon IDs are never reused or deleted.

A trip's `iconSetVersion` is the icon set version the trip was written for. The trip may use any icon that existed in that version.

Example: an old trip written for icon set 1.2 and a new trip written for icon set 2.6 are both opened in an app that carries icon set 2.6.

- The old trip shows correctly. Every icon from 1.2 still exists in 2.6, directly or through an alias. The old trip does not need to be changed.
- The new trip can use every icon up to 2.6.
- If the old trip is later edited to use an icon added after 1.2, its `iconSetVersion` is raised at that time. The checking tool reports an icon that is newer than the version the trip names.

| Trip's icon set version compared with the app's | Behavior |
| --- | --- |
| Same or older | Opens normally. Retired icons are shown through their aliases. |
| Newer minor | Opens. An icon the app does not know shows a default pin, and the app suggests an update. |
| Newer major | Opens with default pins for unknown icons, and the app asks for an update. |

Icon set history:

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-11-15 | First set: 31 icons |

The checking tool (section 10.2) checks a trip's icons against the icon set version the trip names.

## 12. Repositories, roles, and access

### 12.1 Repositories

Decision: three repositories in the `projects-rs` organization on GitHub: the App repository, public; `trip-db`, private, with its trips published for everyone; and a private test repository. Locked maps and the separate Public maps repository were dropped (section 9).

| # | Repository | Name | Contains | Who approves changes |
| --- | --- | --- | --- | --- |
| 1 | App | `trip-map` | The app, the icon set, the checker page, the AI toolkit (section 8.6), this document | The app owner only |
| 2 | Trips | `trip-db`, **private**, its trips published | All public trips, one file per trip, and the trip list the app reads, written from them each time `trip-db` is published (below). Content under CC BY 4.0 (section 14.1). | The app owner only |
| 3 | Test | `trip-map-test`, **private**, never published | Test trips and test data for the automated tests | The app owner; Claude |

- **Settings.** All three use the same settings:
    - Both squash merging and merge commits are allowed, so whoever merges can keep a large pull request's separate commits (section 13.6).
    - A rule on the main branch requires a pull request and lets only the app owner merge (section 12.5).
    - `trip-db` is left out of GitHub's long-term archive ("Preserve this repository" off), so a trip removed for privacy is not kept in an archived copy (section 14.2).
- Claude's GitHub app is installed on these three repositories only.
- **`trip-db` is private** (the owner's decision). Only the app owner and the people the owner invites can see it and propose trips, so a stranger's pull request never reaches its check. Its trips and trip list stay public on its website (GitHub Pages; the organization's paid GitHub Team plan allows this for a private repository), so anyone can still download any trip. Other people add trips only as maintainers, invited by the owner (section 12.6).
- **Only the App repository and `trip-db` are published.** A browser keeps data per website, and every repository an organization publishes shares one website (`projects-rs.github.io`). So:
    - Nothing else in `projects-rs` turns on GitHub Pages. The test repository is private and never published (section 13.2).
    - **`trip-db` will check every link** before publishing and every week, from release E (section 14.3.2, layers 1 and 2). The keys for the harmful-site services are GitHub secrets set by the app owner.
    - **`trip-db` holds only trips.** Its check refuses any file other than trip files (`.json`) in `trips/`, its `README.md`, and its two workflows (the programs GitHub runs to check and to publish). A pull request that changes a workflow checks every trip, and both workflows must use the same version of the tools. Only the trips and the trip list go on the website.

How `trip-db` is organized:

- **Folders by place.** Each trip is one file, in a folder for its region and a folder for its country, for example `trips/asia/israel/haifa-3-days.json` or `trips/europe/spain/barcelona-6-days.json`. There is no city folder, because a trip may cover an area rather than one city; the city is written inside the trip (the owner's decision).
- **Country names from one list** (the owner's decisions):
    - Folders use the country's full English name, never a short code such as `il`, which is easy to misread.
    - One country can have several names, such as Turkey and Türkiye, so names are never typed by hand. They come from one fixed list, `tools/countries.ts`, copied from the United Nations' list of world regions.
    - The list gives each country its English name and one of five regions: Africa, Americas, Asia, Europe, Oceania. Antarctica, in none of them, is a region of its own.
    - A folder name is that name in lowercase, without accents, with every other sign turned into a dash: `asia/israel`, `americas/united-states-of-america`, `asia/turkiye`.
    - Taiwan (Asia) and Kosovo (Europe, as `XK`, the code in common use, since ISO has none) are missing from the UN's list, so they are added by hand. Any other missing country is added by hand with its first trip.
    - Inside the trip file, the country stays its two-letter code, such as `IL` (section 10).
- **One country per trip** (the owner's decision). A journey across several countries is split into one trip per country. A territory with its own code in the UN's list, such as Puerto Rico (`PR`), Hong Kong (`HK`), or Greenland (`GL`), uses that code, so its trips have their own folder.
- **English, for now.** A public trip's text is written in English (the owner's decision; section 15, question 16).
- **File names.** A trip's file is named by its `id`, a short readable name such as `haifa-3-days`. The `id` never changes, even when the title does, so the file keeps its name and its history. Two trips in different folders may share an `id` (the owner's decision); in one folder two files cannot share a name anyway.
- **The `uid` identifies a trip.** It is a long random number inside the file that never changes; the app recognizes a trip by it (section 3.1). A changed trip keeps its `uid`, and the check confirms it against the published trip list (the owner's decision). Its revision goes up by one, which the owner checks at review.
- **Test trips** are in `trips/test-trips/`. They appear in the app's trip list under "Test trips", at least until there are real trips (the owner's decision). Trips broken on purpose are not kept in `trip-db`: they test the checker, so they are in its unit tests (`tests/check-trip.node.spec.ts`), each expecting exactly the problem of its rule (the owner's decision). To try one on the phone, paste its text with "Paste trip".
- **The trip list** (`registry.json`) is the file the app reads to show its list of public trips. For each trip it holds the title, region, country (name and code), city, the file's location, its `id` and `uid`, and when it was created and last changed, never the dates of a journey (section 10). A test trip's region is "Test trips" (section 3.1). Nobody edits this list. It replaces the list kept by hand since plan PR 28. Each time `trip-db` is published after a merge, `tools/trip-db-tools.ts` (plan PR 31) updates it in three steps (the owner's decision):
    1. It takes the list now on the website.
    2. It reads only the trips added or changed since the last publish that worked, and adds or replaces their lines. Each publish also puts up the `trip-db` commit it was built from (`published-commit.txt`), so a failed publish is caught up by the next one.
    3. It removes the line of a trip whose file is gone, deleted or moved.

  The other trips are not read again. The list is built from all the trips only when there is no list yet (the first publish), when the commit of the last publish is unknown, when publishing is started by hand, when a workflow changed (it may bring a newer version of the tools), or when the list on the website cannot be read. So no trip is ever missing, and publishing never stops.
- **Publishing does not check the trips again** (the owner's decision). Every trip was already checked and approved in its pull request, and that is enough. So publishing reads each trip as it is, only to write its line in the list. A badly named file cannot be merged, because the check on its pull request fails, as long as that check is required (the owner's setting).
- **The check on every pull request.** Before the owner can merge new or changed trips, a check runs. It reads and judges only the trips the pull request adds or changes; the others were checked when they were merged (the owner's decision). It checks:
    - the app's own rules for public trips (the privacy rules join once they are built);
    - that each trip is in the right folder and has the right file name;
    - that each trip has a `uid`, that no other trip uses it, and that a changed trip keeps its `uid` (the owner's decisions). For the other trips it reads their `uid`s from the trip list on `trip-db`'s website; before the first publish there is none, so only the pull request's trips are compared with each other.

  Any of these problems stops the merge. The check also shows, without ever stopping the merge:
    - each site whose position differs from OpenStreetMap (`tools/check-coordinates.ts`);
    - the checker's notes (level Note, such as a misspelled field), apart from the problems (the owner's decision);
    - the trip list as it will look after the merge.
- **Which version of the tools.** The check uses `trip-map`'s tools at one fixed version, named by its full commit ID, never by a branch, which could change under it. Moving to a newer version takes a `trip-db` pull request, which checks every trip again, so a new rule is tried on all of them first. The commit must be on `trip-map`'s main, or both workflows stop: GitHub also serves a commit that exists only in someone's copy (fork) of `trip-map` (security review of the `trip-db` workflows).
- **Safety of the check.**
    - The check can only read. Only the publish job, after a merge, can publish, so only it can change the website and its trip list.
    - The trip list it downloads is read with a size limit, and must hold a list of trips. It is the list our own publish job wrote, so its lines are trusted.
    - It keeps OpenStreetMap's answers between runs, so a place is not asked twice.
    - It refuses a pull request that holds a link anywhere in `trip-db`, so a link cannot bring a file from GitHub's machine onto the site (security review of plan PR 31).
    - Publishing does not rely on the check: it copies only the `.json` files in `trips/`, and stops at a link or any other file. So a web page can never reach the app's address, even if a pull request weakened the check (security review of the `trip-db` workflows).
    - A file name is checked through the trip's `id`, whose form the checker fixes: lowercase letters and digits joined by single hyphens. The folders are built by the skill `updating-trips` from the country list (the owner's decision).
- **Maintainers use the skill** (the owner's decisions). A maintainer (glossary) adds or changes a trip with an AI agent following the skill `updating-trips`. The agent:
    1. checks the trip's place: its city is in its country (found in OpenStreetMap), its time zone belongs to that country, a site far from the city is a note for the owner, and a disputed place is the owner's to decide;
    2. puts the file in its folder, creating the folder if needed;
    3. runs the same checks as the pull request, which then runs them again.

  Tools that do the place checks and the placing the same way every time come with the maintainer app, in release E (section 12.6).
- The trips are published with GitHub Pages at `https://projects-rs.github.io/trip-db/`, where the app downloads them from.

### 12.2 Who can change the app

Decision: the app has a single owner, who alone publishes a new version and controls every setting. Changes are approved and merged by the owner or by **approved members** (until then only the owner approved and merged):

- **Approved members** are people the owner adds to `CODEOWNERS` in any of the three repositories (`trip-map`, `trip-map-test`, `trip-db`), as reviewers and approvers of pull requests. They get Write access, never admin rights.
- **Settings are the owner's only:** the GitHub account, the organization `projects-rs`, and every repository's settings (rulesets, Pages, environments, access, secrets) are changed only by the owner. Neither approved members nor AI agents change them.

| Role | Who | Can do |
| --- | --- | --- |
| Owner | The app's owner | Approve and merge changes, publish a new version, choose the approved members |
| Approved member | People the owner lists in `CODEOWNERS`, per repository | Review, approve and merge changes. Cannot publish or change settings |
| Anyone else | Any person, including advanced users and trip maintainers | Propose a change as a change request: to the app, anyone; to `trip-db`, only people the owner invites (section 12.1). Cannot merge. |
| AI agent (Claude) | Works for the owner | Prepares a change and opens a change request. Does not merge (section 12.4). |

Rules for the app's repository:

- Nothing is changed directly. Every change arrives as a change request (a GitHub pull request).
- A change request is merged only when **both**: every automatic check has passed (the type check, the build, and the phone tests), **and** the owner or an approved member has approved it (section 12.3).
- Automatic checks must pass before merging: the app's tests, and the check of the example trip and the icon set.
- **Merging publishes, but not to everyone** (built in plan PR 4, until then a merge reaches everyone, section 13.9.9). A merged change is published at once as the newest version, but only phones with "Try new versions first" are offered it. Every other phone gets it only when the owner marks it ready for everyone, after trying it on real phones (section 13.2). A merged change therefore cannot reach all users by accident.
- **How publishing works** (section 13.7): after each merge into main, a GitHub workflow builds the app, runs the phone tests on that exact build, publishes it, and marks the release: a tag such as `v0.1.0` and a GitHub Release with the built app attached. The approval happened on the pull request, so the workflow does not wait. The owner's later step is "ready for everyone".
- **The owner's bypass:** while there are no approved members, the owner merges pull requests that appear under the owner's own name (Claude's included) with the ruleset's bypass, which skips the checks and the approval. Once there is at least one approved member, the bypass is removed, so the rule above holds for everyone.

### 12.3 Access control

Access is controlled in two places: GitHub's own settings on each repository, and the automatic checks. There is no server of our own.

| Who | App repository | Trips repository (`trip-db`) |
| --- | --- | --- |
| App owner | Approve, merge, publish | Merges maintainers' pull requests, and hides or removes a trip that breaks the rules |
| Approved member (listed in `CODEOWNERS`) | Approve and merge; cannot publish | Approve and merge maintainers' pull requests |
| Maintainer (advanced user) | Propose (pull request) | Propose (pull request), once the owner invites them; the automatic checks must pass |
| Simple user | Report a problem from the app | Download trips; "Report this trip" (section 8.5) |
| Claude | Prepare changes and propose (pull request). Review. | Run the checks, prepare example trips, and propose |

Settings on GitHub:

- **Merging needs the app owner's approval**, in the App repository and in `trip-db`:
    - A `CODEOWNERS` file names who may approve every file: the app owner (`* @sheferreuven`), and the approved members the owner adds to the same line.
    - The `Protect-main` ruleset requires a pull request, **one approval**, **review from a code owner**, and **approval of the most recent push**, so nothing can be changed after the approval. Later, the required checks are added to it. Direct changes, deletions, and force-pushes are blocked. "Restrict updates" is not used.
    - Others may get Write access: they push their own branches and open pull requests, but nothing is merged without the approval of the app owner or an approved member.
    - **The app owner's own pull requests**, including Claude's, which GitHub shows under the app owner's account because Claude works through the app owner's GitHub connection: GitHub does not let anyone approve their own pull request, so the app owner is on the ruleset's bypass list, "For pull requests only", and merges them with "bypass rules" after reviewing them the same way.
- **Test repository:** private; deletions and force-pushes are blocked. Nothing in it is ever published. Like the other two, it has a `CODEOWNERS` file and the same `Protect-main` approval rules, so its changes are approved by the owner or an approved member.
- **Trips repository:** private (section 12.1), with the same approval rules. Only the people the owner invites send pull requests. The automatic checks must pass: the trip checker today; the personal-data check once it is built (section 10.2); and a `uid` for every trip, which a changed trip keeps (section 12.1); the owner checks that the revision goes up by one. The owner then reviews and merges every pull request; nothing is merged automatically.
- **Access keys and tokens** are limited to the one repository they are for, and to the permissions they need.
- **The owner's GitHub account** uses two-step sign-in, with recovery codes kept safe.

### 12.4 Claude as a working tool

- Claude is connected through the Claude GitHub App, installed on the organization with access to the selected repositories only (today `trip-map`, `trip-map-test`, and `trip-db`). Its commits carry a "Co-Authored-By: Claude" line, and its pull requests say they were made with Claude, so its work is always recognizable.
- Claude can prepare changes on a branch, open pull requests, review pull requests, run the trip checks and the adaptation tool, and answer questions about the code.
- Claude cannot merge into the App repository's main branch or publish. The branch rule in section 12.3 lets only the owner or an approved member merge, and only the publish workflow, after a merge into main, publishes (section 12.2).
- Claude has no access to account, organization or repository settings, and no keys or tokens.
- Emergency stop: uninstalling the Claude GitHub App in the organization's settings removes all of Claude's access at once.
- Claude is not a maintainer. It works for the owner, and the owner decides.

### 12.5 GitHub setup as built

The setup steps, with every setting and its reason, are in the separate "Trip Map: GitHub setup plan (new account)" document.

| Part | As built |
| --- | --- |
| Owner's account | A personal GitHub account on the owner's private email, used only on the owner's private laptop and phone, with nothing connecting it to work. Two-step sign-in with an authenticator app; recovery codes printed. |
| Organization | `projects-rs`, on the GitHub Team plan, owned by that account. Membership private, two-step sign-in required, members cannot create, delete or change the visibility of repositories, only GitHub's own and our own Actions may run. |
| App repository | `projects-rs/trip-map`, public, MIT. Ruleset `Protect main` (section 12.3). Squash merging and merge commits allowed (Settings → General → Pull Requests → "Allow merge commits"). Published at `https://projects-rs.github.io/trip-map/`. Set by the owner: Settings → Pages → Source: "GitHub Actions"; Settings → Environments → `github-pages` → "Deployment branches": `main` only, and no "Required reviewers" (publishing follows the merge); ruleset `Protect-main` → "Require status checks to pass": "Type check, build, and phone tests" (section 13.7). |
| Test repository | `projects-rs/trip-map-test`. Ruleset `Protect test`. **To change**: made private, and GitHub Pages turned off for it, so the test address is no longer published. |
| Claude | Claude GitHub App on `projects-rs`, only the selected repositories (`trip-map`, `trip-map-test`, and `trip-db`). Claude never gets access to the Firebase project. |
| Trips repository | `projects-rs/trip-db`, private, its trips published for everyone, CC BY 4.0 (section 12.1): created by the owner with the same settings as `trip-map`, "Preserve this repository" off, and added to the Claude GitHub App. |
| Not yet created | The app's Firebase project, for group trips (build step 11): with the app's own Google account, two-step sign-in, on the free plan; the steps are in section 9.5, "One-time setup by the app owner". |
| Optional later | "Require signed commits" on `trip-map`, kept only if squash merging still works with it. "Require status checks" once the Check workflow exists (build step 2). |

### 12.6 The maintainer app (to be designed in release E)

Maintainers are the people the owner invites to the private `trip-db` (section 12.1); they add and change public trips, and only through a pull request the owner merges. The maintainer app is their tool for it. It is not designed yet: its design is written in release E, with AI-aided trip generation (section 13.3, step 15; section 15, question 17). What it must do is known:

1. **Check a trip** before its pull request: the app's checker, its place (its city in its country, its time zone), and its positions against OpenStreetMap (`tools/check-coordinates.ts`).
2. **Give a new trip its `uid`**, a random code from the computer's secure random source, never typed by a person; a changed trip keeps its `uid`.
3. **Put the file in its folder**, named by its `id` (section 12.1).

Until then, test trips are made as today: an AI agent following the skill `updating-trips`, and the two existing checks (`tools/check-coordinates.ts`, `tools/trip-db-tools.ts`).

## 13. Implementation plan

This section describes how the app is built and tested, in small steps that can each be tried on a phone.

### 13.1 Roles while building

| Who | Does |
| --- | --- |
| Claude | Writes the code, the automated tests, the trip guide, and the documentation. Converts the Barcelona data to the trip format. Fixes reported problems. Opens a change request for every step. **Takes part in reviews:** explains each change in plain words, including the code (the app owner is not a JavaScript expert), answers questions on change requests, and reviews change requests written by others. Never merges. |
| App owner | Makes the decisions, does the setup steps that need the owner's identity (accounts, repositories, keys; the Firebase project before release C), tests each step on a real phone, reviews and approves, merges, and publishes. Can also write code or documents (below). |
| Contributors | Advanced users, and the app owner too, can write code, tests, or documents themselves, and send them as change requests. The same rules apply to every change request, whoever wrote it: the automated tests must pass, Claude can review it, and only the app owner merges (section 12.3). |
| Testers | The trip group. With "Try new versions first" on, they get each new version before everyone else, try it in the real app, and report what they find. At least one Android phone and one iPhone. |

What sets the pace is not writing code but decisions, setup, and testing on real phones.

### 13.2 How each step works

There is no published test version. New code is tried by automated tests on GitHub first, then in the real app by the app owner and the testers, before anyone else gets it.

1. Claude builds the step and opens a change request in the App repository.
2. The automated tests run on GitHub (section 13.4), including the **phone tests**: the app runs in simulated phone browsers (Chrome as on Android, Safari's engine as on iPhone), with touch, a phone-sized screen, and a fake GPS position. Screenshots of every screen are attached to the change request. All tests must pass.
3. The app owner reviews the change and the screenshots, and merges.
4. The merge publishes the version (section 12.2): GitHub builds it, runs the phone tests again on that exact build, publishes it, and marks the release (a tag and a GitHub Release). From plan PR 4, only phones with "Try new versions first" are offered it (section 3.2); the app saves an automatic backup before updating.
5. The app owner, and testers where useful, try it on their phones, using the step's "Try on the phone" list with the Haifa and Caesarea test trips (step 0b), including real walks where the step needs them.
6. Problems are reported to Claude, with a screenshot where possible, and fixed in a new change request.
7. When it works, the app owner marks the version ready, and every other phone is offered it.

A step is done when its automated tests pass, it works in the real app on a real phone (for now one tester on one phone, Android or iPhone; the owner raises this as the team grows, section 13.9.9), and this document is updated where the step changed a decision.

### 13.3 Steps

The releases in build order. Each is detailed below, with its steps and pull requests.

| Order | Release | What it brings | Steps | When |
| --- | --- | --- | --- | --- |
| 1 | A1 | The map, a trip, legends, site cards, navigation in another app | 0 to 4 | Before the March 2027 trip |
| 2 | A2 | Offline maps, **several trips** ("My trips"), your own sites, feedback | 5a, 5, 7 | Before the March 2027 trip |
| 3 | B | Navigation inside Trip Map | 8 to 10 | Before the March 2027 trip, if field-tested in time |
| 4 | A3 | The shared trip list, app updates | 6 | After the trip |
| 5 | C | **Group trips** | 11 to 13 | After A3 |
| 6 | D | Requests to the public trip list, reports, contributed trips | 14 to 16 | After C |
| 7 | E | AI-aided trip generation (not designed yet) | 17 | After D |
| 8 | F | Laptops and tablets | 18 | After E |

#### Release A: trip-ready version, in three parts

The **Pull requests** column splits each step into small pull requests, numbered in build order across the whole release, so that each one can be reviewed on its own: one purpose each and not too many lines of code. Two steps can share one pull request where their parts belong together. Releases C to F are split when they start.

Release A is split into three parts, each usable and testable on the phone on its own. Parts A1 and A2 and release B are targeted for a trip in March 2027 (the owner's decision: the app was not ready for the Barcelona trip of December 10, 2026); part A3 comes after it. Rough effort with Claude building, if the app owner can test every day or two: about a week for A1, a few days for A2, and about a week for release B.

#### Part A1: map and the trip (target: before the March 2027 trip)

Enough to use on the trip: the Barcelona trip added from a trip file saved on the phone ("Add local trip"), with pins, legends, site cards, opening hours, and navigation in Google Maps or Apple Maps.

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 0. Setup | • A GitHub account with two-step sign-in, the organization, and the App and test repositories (section 12.5)<br>• The Trips repository, `trip-db` (section 12.1)<br>• Before step 1: the test repository made private, and its GitHub Pages turned off (section 12.5)<br>• Claude connected to the App and test repositories, and to `trip-db`<br>• The notices file (section 14.1), added with the first code | • The test repository is private and not published | — (done) |
| 0b. Test trips | • Two test trips in `trip-db`, made before any app code, so that every step is tried on the same known trips:<br>&nbsp;&nbsp;– `trips/test-trips/haifa-3-days.json`: 3 days, 28 sites; legends Day and Kind (Museums, Nature, Fun, Restaurants, Transportation)<br>&nbsp;&nbsp;– `trips/test-trips/caesarea-2-days.json`: 2 days, 8 sites; legends Day and Kind (Historical, Natural, Sports, Industrial)<br>• Places the app owner visits, so walks and opening hours can be tried for real<br>• They include split pins, overlapping pins, and sites with no Day<br>• All sites are marked "not yet verified" until checked on the ground<br>• The automated tests use copies kept in the test repository (section 13.4)<br>• Trips broken on purpose are not in `trip-db`: they are in the checker's unit tests, and are tried on the phone by pasting their text (section 12.1) | • Each step from step 1 on is tried with both trips on the phone | — (done) |
| 1. App, map, and updates | • A full-screen map with street names<br>• "My location"<br>• The app's icon and name for the home screen<br>• The browser security policy (section 14.3), from the start, so that every later step reaches the phones safely<br>• App updates: moved to part A3 (note 1) | • The map loads and moves smoothly<br>• The blue dot appears after allowing location<br>• The app can be added to the home screen | 1. Foundation files, and the map with "My location"<br>2. The home-screen icon and the security policy<br>3. Safer pull requests and reviews (note 2)<br>4. App updates: moved to part A3 (note 1)<br>5. Install help on Android (note 3) |
| 2. Trip files and the checker | • The trip format 3.0 and its schema (section 10)<br>• The trip checker (section 10.2)<br>• "Add local trip": open a trip file, see the checker's report, simple pins, the trip kept on the phone<br>• "Download a trip" from `trip-db`, such as the Haifa and Caesarea test trips (note 4)<br>• "Paste trip": a trip's text pasted from anywhere, checked and opened like a file<br>• `tools/check-coordinates.ts`, which checks every site's position against OpenStreetMap (section 10.1) | • "Add local trip" opens a test trip<br>• A file with a deliberate mistake shows a clear report | 6. The trip format 3.0 and its schema<br>7. The checker and its tests<br>28. "Add local trip" and "Download a trip" from `trip-db`: the report, simple pins, keeping the trip (notes 4, 5)<br>32. GUI design: every screen, its flows, and its controls, documents and drawings only, in `docs/GUI.md` (note 6)<br>33. GUI basics: the tray, the shared frame every later feature uses (note 6)<br>34. The report's choices for a question (level Ask): "Remove the link" next to "Open anyway", and the kept trip checked again after each app update through the same report, so a new rule's question is never skipped (security review of plan PR 28, finding 2)<br>35. "Paste trip": a box on "Add trip" for a trip's text from anywhere, a message, a note, or an AI chat, checked and opened like a file (GUI.md flow 13)<br>31. Tools for `trip-db`, in `trip-map`: `tools/trip-db-tools.ts`, which checks trips and writes the registry; `tools/check-coordinates.ts`, which checks positions against OpenStreetMap; the country table; the skill `updating-trips` (sections 10.1 and 12.1)<br>36. `trip-db`: its check on pull requests and its publish job, which writes the registry; the trips moved to region and country folders; Tel Aviv in 4 days and Madrid in 5 days, at least 50 sites each, every position from OpenStreetMap (section 12.1)<br>25. The trip list by place, region → country → trips, or all trips in one list (GUI.md screen 4); moved here from step 6 (the owner's decision). Last in the step |
| 3. Pins and legends | • The icon set file<br>• Pin colors from the legend entry<br>• Pie-chart pins, for a site in several entries<br>• The "Other" chip<br>• The Legend view: the legend switch, each entry on or off, Show all and Hide all (UI-02, UI-18, UI-13; GUI.md, screen 6)<br>• Filtering by chips | • Switching legends recolors the pins<br>• A site in two legend entries shows a split pin<br>• Turning a chip off hides its sites | 10. The icon set, pin colors, and split pins<br>11. The Legend view, chips, and "Other" |
| 3b. Cleanup and project documents | • Fixes left from earlier reviews<br>• The app's name, ZiziTripo, on the phone: the home screen, the trip's title, and a start screen (section 15, question 1)<br>• CI documentation: every workflow, what starts it, which checks it runs, and how a merge becomes a release, with a drawing per workflow, in its own document<br>• DESIGN.md split into one file per chapter in a folder, DESIGN.md kept as the table of contents, every link updated | The name ZiziTripo under the icon, in the title, and on the start screen | Fixes from reviews (#47 and a second pull request); the name (#48, #49); the split and the CI documentation together, one pull request, documents only. Before step 4 (the owner's decision) |
| 4. Site card and opening hours | • The site card: text shown only as plain text, links limited to https, and a public place's phone and e-mail with Call and E-mail buttons<br>• Opening hours, with open, closing-soon, and closed marks<br>• Copying, with the phone's own copy menu<br>• The navigation panel, with "In another app" (Google Maps, Apple Maps); the "In this app" choice comes in release B | • The status text and pin marks are right at different times of day<br>• Copying works<br>• Navigation opens in Google Maps or Apple Maps | 12. The site card and opening hours<br>13. Copying and the navigation panel |

Notes to part A1:

1. Moved to part A3, after the March 2027 trip: app updates with the "New version available" notice, "Try new versions first", and the automatic backup before updating (section 3.2).
2. Added from the security walk-through of plan PR 2: GitHub's dependency review, deps.dev before a new library, the security-review agent, the sensitive-files check, and the pull request template.
3. Moved out of plan PR 2: an "Install ZiziTripo" button where Chrome allows it, a guide to the ⋮ menu's install item otherwise, and "Open in Chrome" in in-app browsers such as WhatsApp's (sections 3.1.2, 3.1.3). The iPhone part is plan PR 27, in step 2 (note 7).
4. `trip-db` is published at the app's own address, so the security policy already allows downloading from it; this is a simple first form of the trip list of step 6.
5. Split from plan PR 7, so that each pull request can be reviewed on its own. It also runs the checker in a background thread, with a 10-second limit (section 10.2), and the build packs that thread's code as a second file, `site/js/check-worker.js`. "Download a trip" is in the same pull request: both put a trip on the phone, through the same checker, report, and pins. Its screen follows the first mockups of section 4, since replaced by GUI.md (section 5 there says what changes), with only what it needs: the trip's title at the top left (UI-01, which opens "Add trip" until "My trips" exists), the menu button (UI-10) with one item, "Add trip", and the "Add trip" card (UI-32) with "Trip list" and "Add local trip"; "Start a new trip" and "Create a trip with AI" are shown grey. With no trip on the phone, the card opens by itself. A new trip replaces the open one (section 15, question 12).
6. Added from the review of plan PR 28 (the owner's decision), before step 3. **Plan PR 32, GUI design,** documents only: every screen, card, menu, and button by its UI number; what each shows in each state (no trip, one trip, a group trip), what opens and closes it, and the phone's Back button on each; the common rules that keep the screens coherent (where each kind of control sits, which layer is above which, nothing hides a pin); a drawing of every screen and a phone screenshot of it, approved before any code. It answers section 15, question 12. The UI parts each step adds are in GUI.md, section 5 (built in stages), and each screen's flows and controls name their step there, instead of a "GUI" column in this section's tables (the owner's decision: one place, not two). Written in `docs/GUI.md`: first every flow that needs the screen, then the screens those flows need, then the frame they share. **Plan PR 33, GUI basics:** the shared frame, built once: the tray of GUI.md section 2, with its button row (buttons grey until their pull request), its three heights and handle, the steps inside a view, the Back button, and the layers.
7. Install help on iPhone, plan PR 27, moved from step 2 to step 7 (part A2, note 2), the owner's decision.

#### Part A2: offline maps, my trips, and local sites (target: before the March 2027 trip)

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 5a. Offline maps | • The offline region catalog, with a Barcelona region built by the automatic check<br>• Choosing the area, shown in km² and MB; at most 2 areas on the phone<br>• "Download map for offline use", and the offline map display<br>• Settings → Offline maps<br>• The direction and distance to a site without a connection (section 7.4) | • In airplane mode, the Barcelona trip shows streets and street names everywhere in its area, all pins and cards, and the blue dot | 14. The region catalog, and choosing the area<br>15. Download and offline display; Settings → Offline maps<br>16. Direction and distance offline (shared with step 7) |
| 5. My trips and local sites | • Several trips, switching between them, and each trip's saved view<br>• Protecting the user's data (section 3.3): persistent storage, a restore link, a one-tap backup locked with the backup password, and recovery after the phone is wiped<br>• "Add site", with search (section 8.4)<br>• Local sites, and local legends and legend entries<br>• "Save trip to phone", with its warning (section 14.2)<br>• "Make a copy"<br>• A trip already on the phone, from the trip list or a file: replaced when unchanged, otherwise "Replace, keep both, or cancel?", where "keep both" makes the user's copy their own (section 3.4)<br>• The harmful-site check on the phone (note 1)<br>• "Far from the trip": a note when "My location" finds every site of the open trip more than 75 km away (section 4.1) | • Searching "Sagrada Família" in Add site fills in its name, address, and location<br>• Searching the user's own trip finds its sites | 17. Several trips and saved views<br>18. Data protections and the backup<br>19. Add site and search<br>20. Local sites and legends<br>21. "Save trip to phone", "Make a copy", and the "Add local trip" choices<br>30. The harmful-site check on the phone (note 1) |
| 7. Feedback and field test | • Settings → About, with the notices list and the privacy notice (section 14.2)<br>• "Send feedback", first form: a prepared message through the phone's share menu, with its warning (sections 13.5, 14.2)<br>• A walk-through of the whole app<br>• Install help on iPhone (note 2) | • "Send feedback" reaches the app owner<br>• The app owner walks a route in their own city with the app, on both phone types | 16. Settings → About, and "Send feedback" (shared with step 5a)<br>27. Install help on iPhone: the picture guide, and "Open in Safari" in in-app browsers (sections 3.1.2, 3.1.3; note 2) |

Notes to part A2:

1. Layer 3 of section 14.3.2, which checks every link a user adds against Google Safe Browsing; built before release C, after open question 9 (section 15) is settled.
2. Install help on iPhone, plan PR 27, moved from step 2 (the owner's decision): it is built when an iPhone user can help test it, and before the March 2027 trip, since people on it may use iPhones. Its frame, the app's notes (GUI.md, screen 14), is already built. Until then an iPhone user installs the app by themselves, with Safari's Share → "Add to Home Screen".

Not in release A: in-app turn-by-turn navigation (release B), error reports, AI-aided trip generation and the maintainer app, and group trips.

Fallback: part A1 is the minimum for the trip; part A2 and release B are additions. If release B is not field-tested a week before the trip, the trip uses navigation through "In another app" (Google Maps, Apple Maps), and release B continues after the trip. If part A2 is not ready, local sites and offline maps wait until after the trip. If part A1 is not field-tested a week before the trip, the trip uses version 1 and the trip already published for it.

On the trip, each member adds their own sites locally (part A2), on their own phone. Sites from several members come together in one shared trip with group trips (release C).

#### Release B: in-app navigation

Target: field-tested before the March 2027 trip (see the fallback above).

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 8. Route | • A walking route on the app's map, with distance and time, from the "In this app" choice | • A route is drawn from the blue dot to a site | 22. The route on the map |
| 9. Turn by turn | • Follow mode<br>• The turn-by-turn banner, and the list of steps<br>• Re-routing<br>• The arrival message<br>• Keeping the screen on | • On a real walk, the banner gives the right turns<br>• Leaving the route triggers a new one | 23. Follow mode, the banner, and the list of steps<br>24. Re-routing, arrival, screen kept on (shared with step 10) |
| 10. Voice | • Spoken directions, with an on/off button | • Directions are spoken on both phone types, with the screen on | 24. Spoken directions (shared with step 9) |

#### Part A3: the trip list (after the trip)

Not needed for the March 2027 trip, which is added from a file saved on the phone. **App updates come here too** (plan PR 4): until the March 2027 trip nobody else uses the app, and during it only a few known users do, so a merge reaching everyone at once is an accepted risk until then (section 13.9.9). Install help is built before the trip: on Android in plan PR 5, on iPhone in plan PR 27 (step 7).

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 6. The trip list | • Download<br>• "Start a new trip", empty<br>• App updates (note 1) | • Each tester downloads the Barcelona trip from the trip list, also in the home-screen app on iPhone<br>• It then opens without a connection | 4. App updates, "Try new versions first", and the backup before updating (note 1)<br>26. "Start a new trip" |

Notes to part A3:

1. Moved here from step 1.

#### Release C: group trips

Decision, confirmed by the app owner: group trips (section 9) are built right after releases A and B, as release C. Reports (release D), AI-aided trip generation with the maintainer app (release E), and the big-screen layout (release F) come after them. Requests from the app are not planned: public trips change only through maintainers (section 8.5; the owner's decision). Release C starts only after releases A and B are published.

Checks before release C starts: Claude checks by web search, and the app owner confirms, (1) Firebase's current free-plan limits and what happens when they are reached (section 9.5), and (2) Firebase's terms of service and data-processing terms, including where the data is stored. The results are written into section 9.5.

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 11. Firebase, starting, and joining | • The privacy checks (section 10.2), rethought first, before any trip is shared<br>• The app maker's one-time Firebase setup (section 9.5), and anonymous sign-in<br>• "Start a group", with "Choose the trip" and the check<br>• The group key, ID, write token, and manager token<br>• "Use a copy for the group", and the first upload<br>• Invites: QR codes and one-use links, both holding only a one-use code, with the typed name and the inviter's approval<br>• The group key sent through Firebase, locked for the new member<br>• Joining, declining, and rejecting<br>• The security rules | • A group of four is started<br>• Members join by QR code and by an invite link sent by e-mail, each approved by the inviter, and see the trip at once<br>• A photo of the QR code, used by another phone, is refused<br>• A second use of the same link is refused<br>• An app without the write token cannot change the group<br>• A person who declines leaves no trace | 8. The privacy checks (section 10.2), rethought first<br>The rest planned when the release starts |
| 12. Sharing in the group | • Every change shared automatically through Firebase<br>• Transactions, live updates, and offline queueing<br>• Merging, and "Looks like the same place?"<br>• Taking or skipping new legend entries<br>• "Share my location", for 15 minutes<br>• The privacy checks | • Four phones, two of them offline for a while, end with the same trip<br>• Two phones changing the same site at once keep the newer version<br>• A location appears on the others' open apps within seconds, and is gone after 15 minutes | Planned when the release starts |
| 13. Leaving and after the trip | • "Leave group"<br>• "Renew the group key"<br>• A new phone, with a fresh invite<br>• "Delete the group", by the manager only<br>• "Hand over manager", by QR code; the manager token in the backup<br>• Automatic deletion<br>• Each phone keeps its full copy when Firebase cannot be reached | • A member who leaves keeps the trip as a local trip, which cannot be sent in a request<br>• After deletion, nothing of the group is left in Firebase<br>• After the manager hands over, only the new manager can delete the group<br>• After "Renew the group key", a phone with the old key can read and write nothing new | Planned when the release starts |

#### Release D: reports

| Step | Build | Try on the phone | Pull requests |
| --- | --- | --- | --- |
| 14. Reports | • Error reports, with consent, sent through the share menu (section 13.5)<br>• "Report this trip", a message to the app owner through the share menu (section 8.5) | • An error report reaches the app owner<br>• A report of a trip reaches the app owner | Planned when the release starts |

#### Release E: AI-aided trip generation

| Step | Build | Check | Pull requests |
| --- | --- | --- | --- |
| 15. AI-aided trip generation | • First its design, from scratch (section 8.6)<br>• Then all of it in this one step: the trip guide, the trip-author skill, and the example trips (plan PR 9), and whatever the design adds<br>• The maintainer app (section 12.6), designed with it, with the place checks as tools (the city in the trip's country, the time zone one of the country's, a site far from the city as a note, the file placed in its folder) that `trip-db`'s check also runs (moved from step 2, plan PR 37)<br>• The format converter (section 11) | • Decided with the design | Planned when the design is written |

#### Release F: big screens

Decided: built only after the phone versions of the earlier releases work and are verified on real phones (section 4.3).

| Step | Build | Try it | Pull requests |
| --- | --- | --- | --- |
| 16. Big screens | • The two-pane layout for wide windows<br>• Mouse and keyboard<br>• Dragging files into the window<br>• Hiding navigation, location, and offline maps<br>• Installing on a laptop | • On a laptop, plan a trip, start a group, and join it from a phone: every change appears on both<br>• On the phone, nothing has changed | Planned when the release starts |

Rough effort for releases C to F together: about four to five weeks, mostly set by testing on real phones, plus the app owner's one-time Firebase setup before release C. These are planning estimates, not promises.

### 13.4 Testing

**Rule: tests can never change or harm the app's code or any real data**:

- Tests use only fake data: test trips, test groups, planted values (section 13.5.1). They never open, read, or change a user's real trips, keys, or locations.
- Tests run in a clean browser profile, on GitHub or on Claude's machine, never on the real app's address and never on a user's phone.
- Tests only read the App repository; they never write to it, merge, or publish.
- Tests never write to `trip-db`: the checker's tests use test trips kept with the tests.
- Firebase tests run only against the Firebase emulator, a local copy on the test machine, never against the real Firebase project.
- There is no published test version: new versions are tried in the real app by phones with "Try new versions first", after an automatic backup (sections 3.2 and 13.2).
- A phone test also fails if the page throws an error during it, even when the screen looks right, so a hidden error is never missed.

How the rule is enforced:

- **A skill, `writing-tests`**, kept in the App repository (`.claude/skills/writing-tests/SKILL.md`), which Claude loads before writing or changing any test. It holds this rule, the description block of section 13.4.1, the "interface tests, not obvious unit tests" rule, the bad-input tests, and examples.
- **Automatic checks** on every pull request, as required checks:
    - The test workflows run with read-only permission to the repository (`permissions: contents: read`) and without any publishing key or Firebase key, so a test could not write, merge, or publish even by mistake.
    - A scan of the test files fails if one contains the real app's address, the real Firebase project's name, or `trip-db`'s address for writing.
    - The Firebase tests fail at once if they are not connected to the emulator.

Automated tests run on every change request and must pass before merging:

- **Interface tests, not obvious unit tests**. Tests check the interfaces (the APIs): the public functions of each module and, above all, the calls between modules, such as "storage → merging → Firebase" or "trip file → converter → checker". Tests that only repeat what the code plainly does (for example "setting a field sets the field") are not written: they multiply, are hard to maintain, and do not help reviewers. A small internal function gets its own test only when it is easy to get subtly wrong: opening hours (time zones, daylight saving time, hours past midnight, closed dates), pie-chart segments, the icon set version rules, and locking and unlocking group data (section 9.5).
- **Bad-input tests**. Every function, class, or object that receives data from outside its own module (a trip file, a user's text, a link, a GPS position, a message, a library's callback, a file a build tool reads) is also tested with wrong, unusual, and forbidden inputs: wrong type; missing, empty, `null`, or `undefined`; too long or too large; out of range (negative, zero, `NaN`, `Infinity`, a position outside the map); HTML or script in text; unusual text (right-to-left, emoji, zero-width and control characters); duplicates; and calls in the wrong order or twice (stopping before starting, starting twice). These tests call the code directly, in Node with Playwright's test runner and no page, and run once, not once per phone. A build script that runs as soon as it is loaded, such as stage 7, is run instead on small fake files in a temporary folder, deleted after. The expected result is a clear refusal or a safe default: never a crash, a hang, or outside text shown as HTML. Each pull request adds them for the code it adds; when the input is an attack, the description block also fills **Threat** and **Hazard** (section 13.4.1). Reason: code is usually tested only with the inputs its author expected, and the inputs nobody expected are where bugs and attacks come from.
- **Browser tests** that walk through the main screens at phone size first, and, from release F, also at laptop size, in both Chrome's engine and Safari's engine: open a trip, switch legends, filter, open a card, add a site, save the trip to the phone.
- **Trip checks:** the example trips and the icon set file are checked with every change.
- **Phone tests** (section 13.2): every flow runs in simulated Android and iPhone browsers on GitHub, with touch, a phone-sized screen, and a fake GPS position, using Playwright; screenshots of every screen are attached to the change request.
- **Storage test** (section 3.3): after every flow, everything left in the phone's storage is listed and compared with the table of what is kept; planted names and locations (section 13.5.1) must not appear where they should not.
- **Security tests** (section 14.3): harmful content in every field, broken and oversized links and messages, and the browser security policy. Also, from the threat table (section 14.3): a phone with an old key reads nothing after "Renew the group key" (threat row 5); a backup does not open without its password and holds no readable key (threat row 6); `trip-db`'s check refuses any file that is not a trip file (section 12.1); each link rule R1 to R6, and Google's test address for Safe Browsing, is caught (section 14.3.2); the app never loads anything from an address inside a trip (L9).
- **Firebase tests**, from release C, against Firebase's free emulator on a laptop: the security rules (no reading without the group ID, no writing without the write token, no deleting without the manager token), offline changes, and simultaneous changes (section 9.5).
- **Conversion tests**, if a format ever has a conversion step: real old files, each of which must become exactly the expected new file (section 11.1).
- **A security review before each release** (section 14.3).

#### 13.4.1 How each test is described

Every test starts with a description block. A test without one fails the automatic check, so none slips in.

| Field | For | What it says |
| --- | --- | --- |
| **What** | All tests | What it checks, in one or two sentences |
| **How** | All tests | How it checks it: the input, the action, and the expected result |
| **Interface** | All tests | Which module and which API it tests, or which cross-module call ("A → B") |
| **Specifics** | When needed | Anything unusual: fake time, fake GPS, a sample file, iPhone-only behavior |
| **Flow** | Connectivity and Firebase tests | The steps in order: who does what, when the connection is cut and restored, and what each phone should see |
| **Usability** | Firebase tests | What the user would notice if this broke, for example "a member's new site never appears for the others" |
| **Threat** | Security tests | Which attack or gap it checks, and whether it is a known kind (for example cross-site scripting) |
| **Hazard** | Security tests | What could happen if the protection is bypassed |

Example, a Firebase security test:

```js
/**
 * What: A phone without the write token cannot change a group's sites.
 * How: In the Firebase emulator, start a group, then try to write a site
 *      from a second app that knows the group ID but not the write token.
 *      Expect the write to be refused.
 * Interface: Firebase security rules <- groupSync.writeSite()  (module: group)
 * Flow: 1. Phone A starts a group.  2. Phone B is given only the group ID.
 *       3. B calls writeSite().  4. Firebase refuses.  5. A's trip is unchanged.
 * Threat: Unauthorized write; someone who saw a group ID (for example in a log)
 *         tries to change the trip. Known kind: broken access control.
 * Hazard: An outsider could delete or replace the group's sites, or add a fake
 *         address that sends members to the wrong place.
 */
test("write without write token is refused", async () => {
  // ... test code ...
});
```

Testing on real phones is required for each release, because GPS, voice, home-screen install, the camera for QR codes, the share menu, group trips through Firebase while going offline and online, and iPhone's storage rules only behave truly on a device:

- Each release has a short checklist, run on at least one Android phone and one iPhone.
- Each release is used first by phones with "Try new versions first", and offered to everyone only after the checklist passes.

Usability:

- Give the app to someone who was not involved, without explanation, and watch where they hesitate.
- Check large tap targets, text that is readable in bright sunlight, and one-handed use while walking.
- Check the app with the phone's larger text setting.

### 13.5 Feedback and error reports

- **"Send feedback", under More.** The user writes a message. The app adds technical details: the app version, the phone type, and the browser. The user sees everything that will be sent, with the warning "Your message goes to the app's maker. Don't include personal details." (section 14.2), before sending it.
    - The message opens in the phone's share menu, ready to send to the app owner by WhatsApp or email. The app owner's feedback address is shown in the app: a dedicated email address for the app, not the owner's personal one.
    - Advanced users can also report a problem directly as an issue in the App repository.
- **Error reports, with consent.** When something fails, the app records the error on the phone and offers to send it, through the same share menu. Without a server, sending is never fully automatic: the user sees the report and taps Send.
- **Privacy.** Feedback and error reports never include the user's location, their local sites, or the content of their trips.
- **Trip problems are not app problems.** A report such as "this restaurant has closed" is sent with "Report this trip" (section 8.5). The feedback screen points users to the right place.

#### 13.5.1 Testing these channels

Feedback and error reports are the only channels where the app itself prepares something that leaves the phone, so both are tested before first use and security-tested.

**Before first use (part A2, step 7, and release D, step 14):**

- **Arrives intact:** on both phone types, feedback is sent by WhatsApp and by email, and reaches the app's address with the text unchanged, including Hebrew, emoji, and a very long message.
- **Shown = sent:** the text the user sees before sending is exactly what arrives, nothing more.
- **Technical details:** the app version, phone type, and browser are right.
- **Error report:** a deliberate error makes the app offer a report. The report arrives, and it is sent only after the user taps Send.

**Security tests:**

| # | Test | Threat | Hazard if it fails |
| --- | --- | --- | --- |
| 1 | **Hidden-data test with planted values.** The test phone is filled with fake secret values (a group key, write token, manager token, group ID, invite code, a location, and site names). Errors are then forced in every module. The test checks that none of these values appears in any report. | Data leak through error messages: error text often carries whatever the code was handling, such as a URL with an invite code or a site's name. Known kind: sensitive data in logs. | A group key in an email lets its reader open the whole group trip. A location reveals where someone is. |
| 2 | **Allowlist, not cleanup.** Reports are built only from a fixed list of allowed fields: the message, version, phone type, browser, error type, and the module and line of the error. A test checks that nothing outside that list can enter a report. | Leaks from new code that a cleanup filter did not anticipate | As above, and new features would leak by default |
| 3 | **Size and repetition.** A huge message, or the same error repeating in a loop, does not freeze the app, does not open the share menu again and again, and does not create a flood of reports. | Accidental denial of service | The app becomes unusable mid-trip, or the owner's inbox floods |
| 4 | **Plain text only.** The app never attaches files or trip data to feedback. | Leaks through attachments | A trip or backup file sent by mistake |

Planted values work like marked bills: the test hides known fake secrets on the phone, then searches every report for them. If one appears, something leaked, whatever the route was.

**On the receiving side (app owner, not a test):**

- Reports are treated as untrusted messages from strangers: attached files are not opened, and links are checked before clicking.
- The app's email account has two-step sign-in.
- Issues opened in the public App repository are visible to everyone, so the "Report a problem" link warns: "This page is public. Don't include personal details."

### 13.6 Documentation

Every part of the project is documented, so that the app owner, testers, contributors, and AI tools can understand it without asking.

| Document | Where | Explains |
| --- | --- | --- |
| README | App repository, first page | What the app is, who it is for, how to open it, how to make a trip, how to contribute, the license, and links to the other documents |
| This design document | App repository | What the app does, and why |
| Architecture description | App repository | How the app is built, and how its parts work together (section 10.1) |
| Dependencies and notices | App repository, and Settings → About in the app | Everything the app relies on, as listed below, with each license and credit (section 14.1) |
| Trip guide | App repository | How to write a trip file (section 8.6) |
| Contribution guide | App repository and Trips repository | How to propose a change or contribute a trip, and the rules that apply (section 12) |
| Help in the app | Inside the app | Short, plain explanations on the screens where they are needed, such as the welcome note and the iPhone install guide (section 3.1) |
| Comments in the code | Every code file | See below |

Comments in the code:

- Every code file starts with the license notice (section 14.1; every document and drawing too), and a short comment that says what the file is for.
- A function has a short description, in the standard `/** … */` documentation comment form (TSDoc) that editors and AI tools can read, when it tells the reader something its name and types do not: why it exists, the rule it follows, a side effect, a unit, or a case it treats specially. A description that only repeats the name is left out. The types themselves are part of the TypeScript code (section 13.7). The build does not check descriptions; the review asks for one where it is missing (a description written only to pass a check says nothing).
- Where the code follows a rule from this document, the comment names the section, for example "Pie-chart pins, DESIGN.md section 5.1".
- Comments explain why, not only what, wherever a choice is not obvious.

Design documents:

- The design may be split into several documents as the project grows, each linked from this document's table of contents.
- Every drawing, flow chart, or diagram is in a text format, such as Mermaid or SVG, so it is reviewed and changed like code. A drawing is used where it makes a complex flow or design simpler than words.
- **No dates in the text.** A decision is written as it stands, without the date it was made, discussed, or changed; the version history (section 16) records when each change was made. A date stays only where it is itself information, such as a trip's date, an example on a screen, or when a fact was last checked.
- **No broken links**. A test checks, on every build, that every link and image in every committed `.md` file points to a file that exists, and a link to a heading to a heading that exists (`tests/document-links.node.spec.ts`); a renamed file or heading would otherwise break links silently. Links to websites are not checked, since that needs the internet. An example link meant only to show the format is written as code, in backticks.

Reviews (the process is in `docs/reviews/README.md`):

- **The review guide.** Before review, every pull request gets a review guide, prepared with the skill `preparing-review-guide`, to lead the reviewer through the change:
    - at the top, the open decisions and the settings only the owner can change;
    - a change index: every changed file and function, each linked to where it is explained;
    - what to read, and in which order;
    - a code map, line-by-line notes for the important files, the behavior, the decisions, the rules check, the tests, and questions for the review.

  The guide is a local file, `review-guides/pr-<number>-review-guide.md`, never committed. The author builds it as soon as the pull request is pushed, tells the reviewer it exists, and updates it after every new push.
- **Marked copies of Markdown documents**. For every Markdown file (`.md`) the pull request changes, the author also makes a marked copy, next to the guide and never committed (`tools/mark-review.ts`). In the copy, **new and changed lines are highlighted in yellow**, and **removed or replaced lines are put back where they were, struck through in red**, so a long document is reviewed as it reads. The reviewer can unmark each part once it is reviewed, so what is still marked is what is left. Only `.md` files get marked copies; code is reviewed with the guide. The real documents are never marked, and a test fails if one ever holds a mark.
- The basics are explained once, in `docs/reviews/background.md` (TypeScript next to C++, the browser and the phone, events, classes, HTML and CSS, performance, the build, the tests, Leaflet), and linked as each reviewer needs.
- The guide is temporary: decisions taken during review go into this document, `docs/ARCHITECTURE.md`, or `background.md` by their own commits during the review, never copied from the guide; before merging, open points become issues, a short summary of the guide (at most about 60 lines) is posted as a comment on the pull request, and the local file is deleted.
- **Sensitive pull requests: security, privacy, and rights**. A pull request that matches a row below is sensitive. The reviewer is alerted before reading any code: the review guide and the pull request description start with a ⚠️ alert naming each hazard (security, privacy, or rights), what in the change raises it, why, and how and when it is handled: in this pull request before its merge, moved to another one by its name, later at a named time, or waiting for the owner, so no point looks dropped (what to check in each kind of file is in `docs/reviews/background.md`, "Reviewing sensitive files"); and in the guide's change index, every file that raises a real hazard is marked with it: something the change can do by itself that sends or exposes a user's data, writes to or publishes from the repository, lets outside text run as code, or breaks a license if something is missing, and that the pull request does not already handle; each with a suggested fix in red. A known, low risk that comes with how something works, and only needs to be written down, is marked in orange as "documentation needed" instead, so the reviewer is not alarmed for nothing (skill `preparing-review-guide`). The table below decides which pull requests get the alert and the independent review; the marks per file name only the real hazards. A read-only check on GitHub fails a pull request that changes a sensitive path of the table below without the ⚠️ alert at the top of its description (`.github/workflows/pr-description.yml` with `tools/check-sensitive.ts`, built in plan PR 3; it reruns when the description is edited, and runs `main`'s copy of the tool, so a pull request cannot change the check that judges it); it matches paths only, while a hazard that depends on what the code does is flagged by the author. Dependabot's pull requests cannot write an alert: when Dependabot opened one and wrote every commit in it, the check names its sensitive paths and leaves it to the dependency review (section 14.3; owner's decision); one commit by anyone else, and the alert is needed again. A pull request template (`.github/pull_request_template.md`) holds the sections `AGENTS.md` asks for, and the alert hidden in a comment: the author un-hides and writes it, or the check fails. A green check says only that an alert is there; what it says is the reviewer's to judge. Such a pull request is also reviewed, before the human review, by a separate agent session that did not write it, with the skill `reviewing-security`, started as the agent `security-reviewer` (`.claude/agents/security-reviewer.md`), which begins with none of the author's context: it reads only section 14 (rights, privacy, security), the rules of `AGENTS.md`, and the change, and writes its findings to a local file that the author answers before the human review. Reason: the author of a change is the one most likely to miss its holes, and a reviewer who is not warned reads a workflow, a new library, or code that handles a location as quickly as a document.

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


Pull requests and commits (the working rules are in `AGENTS.md`, and the setup and step-by-step workflow for contributors in `CONTRIBUTING.md`, which a pull request that changes the setup keeps in sync):

- Each pull request comes from its own branch, named by who pushes it: `dev/<first.last>/<descriptive_info>` for a person (`dev/reuven.shefer/first_basic_app`), `dev/<agent>/<descriptive_info>` for an agent working alone (`dev/claude/legend_panel`); lowercase, words joined by `_`. A person working with an agent on their own computer commits and pushes, so the branch carries the person's name; the commits name the agent as co-author. Nothing is committed to `main` directly.
- Each pull request holds one feature or theme, defined in advance in section 13.3 and meeting a concrete need of the app, and is described in a design document that it keeps in sync with the code.
- **The code and the documents always agree**. Every change, to code or to a document, is cross-checked against all the others: the code, this design, `docs/ARCHITECTURE.md`, `AGENTS.md`, the skills, `CONTRIBUTING.md`, `README.md`, and any plan or specification added later. Every name, rule, file, and number the change touches is searched for in all of them, and each place that no longer agrees is updated in the same pull request. When two disagree and the right one is not clear, the owner decides. The pull request description lists the files that were cross-checked. Reason: a rule written in several places drifts apart unless every change checks them all, and an AI tool follows whichever copy it reads first.
- At most 300 to 500 lines of code per pull request. When a change needs more, the author asks the owner first, and the owner chooses: commits, each one concrete piece (an idea, a class, or a module) with working code, whose squashing the merger decides; several pull requests; or a longer pull request this time.
- Every pull request and commit has a message that states its content clearly. Every pull request's description lists the main changes, each touched file and why, the files cross-checked for agreement, the design sections behind it, how it was tested, and anything it leaves open.

#### Everything the app relies on

This list is kept up to date in the dependencies document. An item marked "to be chosen" is decided in the step that first needs it.

| Kind | Item | Used for | Cost | License or terms |
| --- | --- | --- | --- | --- |
| Library | Leaflet | Showing the map, pins, and routes | Free | BSD-2, open source |
| Icons | Material Design Icons (Pictogrammers) | The icon set | Free | Apache 2.0 (a few icons under their own licenses) |
| Map data | OpenStreetMap | Streets, names, and the data behind routes | Free | ODbL, credit required |
| Online service | OpenStreetMap tile server | Map images | Free | Tile usage policy: light use only |
| Online service | FOSSGIS routing server (OSRM) | Walking routes | Free | Usage terms: one request per second, no heavy use |
| Online service | OpenStreetMap search service (Nominatim) | Searching places, streets, and addresses (section 8.4) | Free | Usage policy: at most one request per second for the whole app, no search-as-you-type, credit required. Fallback: another search provider. |
| Online service | GitHub and GitHub Pages | Storing the code and trips, hosting the app | Free | GitHub terms of service |
| Library | Firebase's JavaScript library | Talking to Firebase for group trips (section 9.5) | Free | Apache 2.0 |
| Library | A QR code maker, for example *qrcode-generator* | Showing invite QR codes (section 9.3) | Free | MIT |
| Library | A QR code reader, for example *jsQR* | Scanning invite QR codes on iPhone (section 9.3) | Free | Apache 2.0 |
| Other apps | WhatsApp, or another messaging app | Sending invite links; feedback and reports (sections 9, 13.5) | Free | Used through the phone's share menu. The app never sends anything by itself. |
| Group trips | Firebase (Google), on its free plan | Keeping each group trip and passing changes between members' phones (section 9.5) | Free, within the free plan's limits | Set up once by the app's maker; users never see it. Everything stored is locked with each group's key. |
| Other apps | Google Maps, Apple Maps, and other navigation apps | "Navigate in another app" (section 7.1) | Free | Opened by a link only. No data is copied from them. |
| Browser features | Location, speech, keeping the screen on, encryption, offline storage, the share menu | GPS position, spoken directions, navigation, group trips, saved trips, sending messages | Built in | Standard web features of the phone's browser |
| Development tool | Automated browser testing tool, for example Playwright | Browser tests (section 13.4) | Free | Apache 2.0 |
| Development tool | Firebase's emulator | Testing group trips and the security rules on a laptop (section 13.4) | Free | Apache 2.0 |
| Development tool | JSON Schema checker: Ajv | • **Used for:** checking, in the tests, that the schema and section 10's example trip agree (plan PR 6); and, since plan PR 7, building the trip checker from the schema (section 10.2), which the phone runs from plan PR 28<br>• **Never run on the phone as it is:** Ajv normally builds code from the schema while the app runs (`new Function`), which the app's safety rules and security policy forbid (section 14.3)<br>• **So it runs only in the build**: `tools/compile-schema.ts` turns the schema into plain JavaScript on every build, `src/format/trip-shape.cjs`, never committed (section 13.9.5), and esbuild packs it into the app<br>• **What the phone receives:** only that finished checker, and Ajv's two small helpers, `ucs2length`, and `equal` from `fast-deep-equal` (MIT, by Ajv's author); never Ajv's compiler. Their licenses are published with the app from plan PR 28<br>• **Tried:** compiled and packed, it is 45 KB (4.7 KB compressed); it holds no code built at run time, no `innerHTML`, no network calls, and no outside addresses; it passes the example trip, and catches latitude 141<br>• **The other rules** of section 10.2 are our own code | Free | MIT |
| Development tool | Claude | Writing code, tests, and documents | Paid subscription | Anthropic's terms |

Rules:

- Nothing is added to this list without a reason, and every item has a known license or terms of use.
- Each online service has a known fallback, so that the app is not stuck if a free service changes its terms. For example, another map image provider, or running a routing server of one's own.

### 13.7 Code, build, and publishing

- **TypeScript.** The app is written in TypeScript (`src/`), JavaScript with types written as part of the language, close to C++: `let timer: number | undefined`, `private mode: Mode`, `function f(id: string): HTMLElement`. The compiler checks every type before anything runs, with strict settings (the compiler's "-Wall -Werror"), including every call into Leaflet, through Leaflet's published type descriptions. Chosen over plain JavaScript with types in comments (JSDoc), whose comments that act as casts were found hard to read in the review of the first pull request. Type casts and `any`, which would let code bypass the compiler's checks, are forbidden, and ESLint, the standard checker for TypeScript, finds them as part of the build.
- **The build.** `npm run build` type checks `src/`, packs it with its libraries (esbuild, each library from its official npm package at an exact version) into `site/js/`, and assembles the folder `site/`: the page, the styles, the packed code, and each library's license. `site/` is exactly what the phone downloads. It is never stored in the repository; the build makes it again each time. Its stages are in section 13.9.
- **Leaflet through one gateway**. Only `src/leaflet.ts` imports Leaflet, from its npm package, and exports it; the build (esbuild) packs it into the app's own file. Every other file writes `import { L } from "./leaflet.ts"`, and the compiler refuses a global `L` anywhere. Every Leaflet call the app makes is listed with its place in the [Leaflet 1.9.4 API reference](https://leafletjs.com/reference.html) in `docs/ARCHITECTURE.md`, "Leaflet API". **Planned after the Barcelona trip:** move to Leaflet 2.0; only `src/leaflet.ts` and the calls whose API changed need updating.
- **Libraries** come from their official npm packages, at the exact versions in `package.json` and `package-lock.json`, and are packed by the build into the app's own files, never edited, and never loaded from another website while the app runs.
- **Prefer a proven library to new code**. When a well-known, official, free (permissive license), and well-tested library does exactly the job, it is used instead of writing that code ourselves: it has fewer bugs than new code, and less of our own code is left to review. The agent offers it to the owner with what it does, its size, its license, and what deps.dev shows (section 14.3), and the owner decides. A library the phone runs is weighed against its size and battery use (section 13.8); a test or build tool never reaches the phone. The first case: Ajv checks the trip schema in the tests (section 13.6).
- **A library the phone runs follows the app's limits** (from the security review of plan PR 6). It may not reach other websites, download code or data, or send data without the owner's approval: the security policy (section 14.3) enforces this in the browser whatever the library tries, and a new address needs a reviewed change to `index.html`. The policy does not cover two more limits, so the agent checks them before offering a library: it must not show outside text as HTML (Leaflet's popups write their text with `innerHTML`, so the app gives them elements built with `textContent`), and it must not need code built at run time, which the policy blocks on the phone (such a library is used only in a form compiled by the build, as Ajv's standalone code, section 13.6). The agent searches the library's files for these and tells the owner (skill `adding-libraries`). Test and build tools run on the laptop and on GitHub, outside the policy; exact versions, checksums, install scripts turned off, and review cover them.
- **A bundler: esbuild**. esbuild, a tool like a linker, follows the app's imports from `src/main.ts` and writes one JavaScript file and one CSS file into `site/js/`, with Leaflet, its styles, and its images inside, and a source map that leads back to our original files. Our own code is not minified, so the published file stays readable. It replaces copying each library's files and checking its version by our own code (`tools/libraries.ts`, removed), which grew with every library; with esbuild, a new library is `npm install` and an `import`. The phone downloads the same amount (about 49 KB compressed, against 46 KB before); after an app update it downloads Leaflet again with it, about 42 KB, accepted rather than a second build entry. The skill `adding-libraries` gives the steps; `NOTICES.md` lists them.
- **Versions: one source, and updates by pull request**. A library's version is written only in `package.json`, and `package-lock.json` holds the exact files with their checksums; `npm ci` installs exactly those, and stops if one differs. Nothing else repeats a version, so a Dependabot update changes these two files only. The version is the latest stable release: Leaflet 1.9.4 (May 2023); Leaflet 2.0 is still in beta (2.0.0-beta.5, November 2026). GitHub's Dependabot proposes newer stable versions of the packages and of the GitHub actions once a week, as pull requests that go through the tests and the owner's review; it never proposes betas or versions younger than 14 days, and never merges. **No automatic update changes an API**: Dependabot never proposes a major version of any package, and for a library the phone runs (Leaflet and `@types/leaflet`) only patches, the bug and security fixes. A minor adds to a library's API and a major breaks it, so either comes only as a planned pull request with its own design, such as the move to Leaflet 2.0. Because such versions are never proposed automatically, the agent looks for them (`npm outdated`) whenever it works with a library, and offers one to the owner when it may be worth its API changes: better performance or battery use, or a security fix. The offer says what the version brings, what it breaks and which of our files would change, and recommends move, plan, or wait; the owner decides (skill `adding-libraries`). A version the owner refused or postponed is noted, with the date, in the pull request description, and offered again no sooner than one week later, unless a security fix makes it urgent. The tools never reach the phone, and a break in one only fails the build, so their minor updates are still proposed.
- **One source of truth for every shared value** (from the review of plan PR 7). A value used in more than one place, such as a version, an error code, a limit, a fixed message, or a list of allowed values, is defined once and imported everywhere else; a message that names it is built from it. A value that must also live outside the code (a schema, a JSON list) is read from there, or passed on by a build step. So the trip format's version is written only in `src/format/trip.ts` (`FORMAT_VERSION`): the build picks the schema file by it and writes the known fields with the compiled schema (section 13.9.5). Tests may write expected values themselves. The rule is in `AGENTS.md`, "Structure".
- **Function size is a balance** (the owner). Aim for roughly 20 to 30 lines, depending on the job: a function that does two clear jobs is split, and a function of only a few lines, used once, stays in its caller, so the reader does not jump to follow one path. The hard limit stays 50 lines (section 13.7). It is judged in review, not by the build. The rule is in `AGENTS.md`, "Structure".
- **Publishing on merge (option A).** A GitHub workflow (`.github/workflows/publish.yml`) runs after each merge into main. Its `build` job builds the site and runs the phone tests on that exact build; its `publish` job, the only part of the pipeline that can publish, deploys it to GitHub Pages; its `release` job, the only part that can write to the repository, marks the release. There is no extra approval: the merge itself required passing checks and a CODEOWNERS approval (section 12.2), and phones get the new version only through "Try new versions first" until the owner marks it ready (section 13.2). Chosen over committing the compiled files into the repository (option B): the repository holds only what people write.
- **Releases**. Each publish of a new app version is marked by a Git tag `v<version>` and a GitHub Release, with the release notes taken from the merged pull request and the built `site/` attached as a zip: a permanent copy of exactly what the phones received, since GitHub Pages keeps only the latest. Going back to an earlier release means publishing that tag again (the publish workflow's "Run workflow" button, choosing the tag). A merge that does not change the app (documents only) publishes nothing new and makes no release.
- **Code style, checked by the build**. `npm run build` runs, before the compiler (section 13.9.2), ESLint (`eslint.config.js`: typescript-eslint's recommended checks plus size, naming, type, and safety rules), Prettier's check (lines at most 120 characters), and `tools/check-headers.ts` (the license notice in every file we write, section 14.1), and stops on any break, on a laptop and on every pull request. The rules and their limits are listed in `AGENTS.md`, "Code style"; a rule is broken only with the owner's approval, marked in the code. Chosen as the JavaScript counterpart of Python's PEP 8 with `black` and `flake8`: written rules, an automatic formatter, and a checker.
- **Brackets in tests** (the owner's rule): in a test joined by `&&` or `||`, each comparison has its own brackets, `(a === b) || (c !== d)`, so the order reads at a glance; never around the whole expression after `return` or `typeof`. It follows Google's TypeScript style guide ("Grouping parentheses: recommended": not every reader knows the order of operators by heart). Prettier removes such brackets, so each such line is marked `// prettier-ignore`; a test that opens a longer block, or an `else if`, is named first. Checked in review; the details are in `AGENTS.md`, "Code style".
- **Source maps** are published with the code, so that the browser's developer tools show the TypeScript, not the compiled code, when debugging on a phone.

### 13.8 Performance

The phone has two budgets: time and battery. The app's code runs in short steps between the browser's screen redraws, about 16 ms each at 60 redraws a second; past about 100 ms a tap feels slow (explained in `docs/reviews/background.md`, section 7). The battery is spent mostly by the screen, GPS, and work done while nobody looks.

- **Event handlers are short.** A tap, a GPS position, or a map move finishes in a few milliseconds. Heavy work moves out of the handler (`setTimeout`, `requestAnimationFrame`, or a Web Worker), as a Linux interrupt handler defers to a bottom half.
- **No repeated work on frequent events.** The app reacts to the end of a map move (`moveend`), not to every step of it, and never to every finger movement, with one exception (the owner's decision): the tray follows the finger while it drags the tray's handle, as in Google Maps, because a sheet that jumps only when the finger lifts feels broken. The cost is kept small: the finger's event only keeps its place; the sheet moves at most once per screen frame (`requestAnimationFrame`), with `transform` only, so the page is not laid out again; and only while a finger holds the handle (docs/GUI.md, UI-12).
- **Battery:** no polling; GPS runs only while the user asked for it ("My location", navigation); work stops while the app is hidden (`visibilitychange`). Navigation adds its own measures (section 7.3.1).
- **No heavy logging** in handlers that run often.
- **Every optimization is a design decision:** a new optimization, or a rule that trades speed or battery for something else, is written here with its reason, and as a rule in `AGENTS.md`, in the same pull request.
- **Readable code, unless speed or memory need otherwise**. Code is written plainly: one step per line, plain loops instead of chains of `filter`, `map`, and `flatMap` (a loop's condition may join a few short, simple tests), and a condition with several parts split into named values or separate `if`s. A short, well-known shortcut that does one thing is fine; several packed into one line are not. Regular expressions stay compact, with one comment saying what they find. Where the plain form would be slower or use more memory, the faster form is kept, with a short comment saying what it does and why. Reason: the code is reviewed line by line by people who are not JavaScript experts, and most of it runs rarely, so plain code costs nothing measurable; where it would cost, the phone's budgets above come first. Two lessons of plan PR 3's review: collect first, then print and decide once; and stop at the first matching rule when that answers the question, collecting every match only when a later one adds information. The rules are in `AGENTS.md`, "How the code is written", "Readable code".
- **Split only when it helps the reader** (the owner). A piece of code becomes its own function only when it is used in more than one place, or when its function would break a size limit (section 13.7); a step used once stays in place, with a one-line comment. A file is split only when its parts are used by different files, or when it would pass 500 lines, and a function that only hands its work to another one is merged into it. It applies to new code; existing code follows it only when the owner asks (the owner). Reason: many short functions across many files make a reader jump to follow one path, which is harder to review and to debug than a longer function read top to bottom. The first case: the checker's security rules moved from `check-safety.ts` into a section of `check-trip.ts`, the only file that used them. The rule is in `AGENTS.md`, "Structure".

### 13.9 The site build

The site build turns the repository into `site/`, the exact folder the phone downloads. It runs on a person's computer (`npm run build`, or `npm test`, which also runs the phone tests), on GitHub for every pull request and every new commit on it, and on GitHub after each merge into `main`, before publishing. It runs the same way everywhere: the stages and their order are written once, in `package.json`. Before it, `npm ci` puts the exact files listed in `package-lock.json`, at the versions of `package.json`, into `node_modules/`. Each stage stops the build on the first failure, so a site is never published half-built or unchecked.

| When | Where | Started by | Then |
| --- | --- | --- | --- |
| A person wants to build or try the app | Their computer | The person: `npm run build` or `npm test` | `npm run serve` shows the site at `http://localhost:8000/` |
| A pull request is opened, or a commit is pushed to it | GitHub, `tests.yml` | GitHub | The result shows on the pull request; a red check blocks the merge |
| A pull request is merged into `main` | GitHub, `publish.yml` | GitHub | The tested site is published to GitHub Pages; a new version becomes a release (section 13.7) |
| An earlier release must be put back, for example when the newest has a bad bug | GitHub, `publish.yml` | The owner: Actions → Publish → Run workflow, choosing the release's tag | That tag's own build runs and is published, until the next merge publishes `main` again |

```mermaid
flowchart LR
  subgraph B["npm run build"]
    S1[1 Clean] --> S2[2 Check our source code] --> S3[3 Check the libraries] --> S4[4 Check the app's version]
    S4 --> S5[5 Type check and pack] --> S6[6 Assemble] --> S7[7 Check the site's references]
  end
  S7 --> S8[8 Simulated phone tests] --> P[Merge and publish] --> S9[9 Real-phone tests, by testers]
```

| # | Stage | What it does | Works on | Outside tool | Our files | How it is started |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [Clean](#1391-clean) | Deletes `site/` | `site/` | | `tools/clean-site.ts` | `npm run build` |
| 2 | [Check our source code](#1392-check-our-source-code) | Style and safety rules; the license notice | The repository | ESLint, Prettier | `tools/check-headers.ts`, `eslint.config.js`, `.prettierrc.json` | `npm run build` |
| 3 | [Check the libraries](#1393-check-the-libraries) | Every package in `package-lock.json` comes from npm's registry, with a checksum | The repository (`package-lock.json`) | | `tools/check-lockfile.ts` | `npm run build` |
| 4 | [Check the app's version](#1394-check-the-apps-version) | `version` in `package.json` is a valid number | The repository (`package.json`, the git history) | | `tools/check-version.ts`, `tools/package-fields.ts` | `npm run build` |
| 5 | [Compile](#1395-compile) | Type check, then pack the app and its libraries into `site/js/` | The repository → `site/js/` | `tsc`, esbuild | `tsconfig.json`; the `bundle` line in `package.json` | `npm run build` |
| 6 | [Assemble](#1396-assemble) | A plain copy of the page, our styles, and each library's license into `site/`; writes `site/version.json` | The repository → `site/` | | `tools/assemble-site.ts` | `npm run build` |
| 7 | [Check the site's references](#1397-check-the-sites-references) | Every file the site's files refer to exists in `site/` | `site/` only | | `tools/check-references.ts` | `npm run build` |
| 8 | [Simulated phone tests](#1398-simulated-phone-tests) | The app in a simulated Android phone and iPhone | `site/`, served by `tools/serve-site.ts` | Playwright | `tests/`, `playwright.config.ts`, `tools/serve-site.ts` | GitHub: `npx playwright test`; a computer: `npm test` |
| 9 | [Real-phone tests, by testers](#1399-real-phone-tests-by-testers) | A tester tries the new version on a real phone | The published site | | | People, after each merge that publishes a new version |

Stages 1 to 7 are `npm run build`, and `npm test` runs 1 to 8. Stages 2 to 4 check every input before anything is built; stages 7 and 8 check the result. Every command runs from the repository's root folder, the one holding `package.json`, so `site/` is always that folder's `site/`. `tools/`, `tests/`, and the outside tools run only where the build runs (a computer, or GitHub); none of them reaches the phone, which gets only `site/`.

#### 13.9.1 Clean

Deletes `site/`, so every build starts from nothing and no file of an earlier build (the packed code of an earlier version, a file no longer used) can stay and be published. It touches nothing else. It is our own small tool, using Node's `rmSync`, rather than a shell command, which differs between Windows and Linux, or an outside package. On GitHub `site/` does not exist yet, since each run starts on a fresh machine; the stage matters on a person's computer. Users never see it: they download from GitHub Pages, which changes only in the `publish` job, all at once.

#### 13.9.2 Check our source code

Checks that our own code follows the rules in `AGENTS.md`, "Code style", before anything is built. It only reads, and stops on any broken rule, naming the file, line, and rule.

| Check | Run by | On |
| --- | --- | --- |
| Code rules: no casts or `any`, sizes, names, safety | ESLint, with `eslint.config.js` | Every `.ts` file |
| Layout: lines at most 120 characters, as `npm run format` makes them | Prettier, with `.prettierrc.json` | `.ts` files, `eslint.config.js`, `css/`, `index.html` |
| The license notice: the license line, then the copyright line | `tools/check-headers.ts` | Every file we write, as git lists it: code, pages, styles, settings, drawings, documents (section 14.1) |

It covers `tools/` and `tests/` too: they never reach the site, but they are our code.

#### 13.9.3 Check the libraries

Checks that every package npm installs is the one approved. The approval is `package-lock.json`: every package's exact version and the SHA-512 checksum of its files, committed and changed only with `package.json` (section 14.3). `npm ci`, before the build, installs exactly those files and stops if one differs, so the version check needs no code of ours. This stage, `tools/check-lockfile.ts`, checks the lock file itself: every package comes from `https://registry.npmjs.org/`, over https, with a checksum, so a pull request cannot point a package at another copy in a long file reviewers rarely read.

A new library needs no change here: `npm install <package>@<version> --save-dev --save-exact` adds it to both files (skill `adding-libraries`).

#### 13.9.4 Check the app's version

Checks that `version` in `package.json`, the app's own version (section 11.3), is a valid number: three whole numbers separated by dots, such as `0.1.0`. It stops on a missing version, `0.1`, `v0.1.0`, or `0.1.0-beta`, because the phone's update check compares the number and the release tag is made from it. It is part of `tools/check-version.ts`, which owns everything about the app's version; on pull requests the same tool also checks that the version was raised by exactly one step from `main`.

This is the safety net. The version is never typed: it is raised with `npm run version:patch` or `npm run version:minor`, which use npm's own `npm version` without making a tag (the `release` job tags after the merge). The skill `raising-version` gives agents the rules for the choice:

1. Only documents, tests, workflows, or tools that never reach the phone changed: the version stays. "The app" is what can change the phone's files: `src/`, `index.html`, `css/`, `icons/`, `manifest.webmanifest`, `app-icon/`, `tsconfig.json`, `tools/assemble-site.ts`, and, in `package.json`, the version of each package packed into the app or building it (Leaflet, esbuild) and the `bundle` command. Updating Playwright, ESLint, Prettier, TypeScript, or type descriptions (`@types/…`) leaves the phone's files as they were, so the version stays (otherwise every Dependabot update of a tool would fail its check, or make a release with nothing new).
2. The app changed: **major** for a redesign or trip files that old versions cannot read (ask the owner first); **minor** when the user can see or do something new; **patch** for anything else (a fix, an update of a library packed into the app, a build change).
3. Once per pull request, counted from `main`'s version.
4. When unsure between two, the higher, said in the pull request's description.

No tool can tell a fix from a feature, so the review checks that choice. A wrong choice still gives a valid, higher number, so phones are still offered the version.

#### 13.9.5 Compile

Three steps. First Ajv compiles the trip schema, with the fields it knows and the longest list it allows, `schema/trip-3.0.json`, into plain JavaScript, `src/format/trip-shape.cjs` (`tools/compile-schema.ts`), for the trip checker (section 10.2): the schema's rules become ordinary code here, on the laptop or on GitHub, so the phone never needs Ajv's compiler, which builds code at run time and is forbidden by the security policy (section 14.3). The file is rebuilt on every build and never committed. Then the TypeScript compiler, `tsc`, checks every file in `src/` with the strict settings in `tsconfig.json` (section 13.7), and Leaflet's type descriptions (`@types/leaflet`) for every call into Leaflet; it writes nothing, and stops on any type error. Then esbuild (`npm run bundle`) follows the imports from `src/main.ts` and writes `site/js/main.js` and `site/js/main.css`, with Leaflet, its styles, and its images (`site/js/images/`) inside, and a source map for each, keeping our code unminified and each library's license comments. A failed type check stops the build before esbuild runs, so `site/js/` never holds code that did not pass.

#### 13.9.6 Assemble

A plain copy, with no checks of its own, of files named one by one, never a folder: `index.html`, `css/app.css`, the manifest (`manifest.webmanifest`), and the app's five icon files, named one by one so nothing else put in `app-icon/` is published, into `site/`, and the license of each library packed into the app into `site/licenses/<package>.txt`, as its license requires (Leaflet's BSD-2-Clause). The list of licenses is in `tools/assemble-site.ts`, one line per library. Every other copied file is byte for byte its source. The icons are the one change on the way: each icon named in `icons/icons.json` is copied into `site/icons/` without its dark background circle, so a pin's group colors show behind the white symbol (section 5.4), with a note in the file saying Trip Map changed it, as its license asks. The build stops if an icon has no such circle, or if its id is not lowercase letters and digits joined by `-`. Their license goes with them: the Pictogrammers note in `site/licenses/icons.txt`, and the full Apache-2.0 text in `site/licenses/icons-apache-2.0.txt`. It then writes `site/version.json` with the app's version.

#### 13.9.7 Check the site's references

Checks the finished `site/` like an installed package: every file it refers to must be in it. It follows the references written in the site's own files, so it grows with the app and needs no list to keep up to date:

| In | It follows |
| --- | --- |
| HTML (`index.html`) | `<script src>`, `<link href>` (styles, the manifest, the icons), `<img src>`, `<source src>` |
| The manifest (`manifest.webmanifest`) | The icons it lists, read as JSON |
| JavaScript (`js/main.js`, our code with the libraries packed in) | `import … from "./…"`, `export … from "./…"`, `import "./…"`, `import("./…")`, and its source map |
| CSS (ours, and `js/main.css` with the libraries' styles) | `url(…)`, `@import`, and its source map |

It also follows the references inside each file it finds, so the whole chain from `index.html` is covered, and leaves out addresses on other websites, inline data (`data:`), and places in a page (`#…`). A missing file stops the build, named with the file that refers to it ("js/main.css refers to ./images/layers.png, which is not in site/"); so does an address from the root (`/js/main.js`, which breaks under GitHub Pages' `/trip-map/`), one that leaves `site/`, or one with a broken %-code. Every SVG it reaches must hold none of the known ways to run code: `<script>` or `<foreignObject>` (also with a prefix, `<svg:script>`), an `on…=` event handler, a `javascript:` address (also with spaces between its letters), or any `&#` character code: an SVG opened by itself runs them, outside the page's security policy (section 14.3). It is a filter for mistakes and known tricks, not a full SVG reader: the protection is publishing only named files from trusted sources (section 14.1). Addresses the code builds while running (`fetch("version.json")`, Leaflet's own icons) cannot be seen here; stage 8 covers them. The trip icons in `site/icons/` are named only while the app runs, so the tool reads every file of that folder too, and an SVG among them that could run code stops the build (security review of plan PR 10). When the app starts referring to files in a new way (an import map, a new kind of tag), the tool is extended, and the skill `adding-libraries` says so for libraries.

#### 13.9.8 Simulated phone tests

The phone tests (section 13.4) run the built app in a simulated Android phone (Chrome's engine) and iPhone (Safari's engine), with touch, a phone-sized screen, fake GPS positions, and blank map images: never a real server. They test through the app's real interfaces, the way a user uses it: the button, the location module, the browser's location service, Leaflet, and the tile server. GitHub runs them on every pull request, on the branch merged with the current `main`, and again in the `publish` workflow on the exact build it publishes. Both run inside Playwright's official image (`mcr.microsoft.com/playwright`), which already holds the two browsers and their system libraries (installing them on every run took from 46 seconds to over 10 minutes, depending on an Ubuntu mirror). The image's version equals `playwright`'s in `package.json`, and changes with it in the same pull request; if they differ, the tests stop at once with "browser not found". Besides its own checks, every test fails if the page throws an error, and if the page asks for a file of our own site and does not get it, naming the file; this covers the addresses stage 7 cannot see.

#### 13.9.9 Real-phone tests, by testers

After each merge that publishes a new version, a tester tries it on a real phone, which finds what a simulation cannot: real GPS, touch, network, and browsers. They use the "What to try on the phone" list in the merged pull request's description, with the Haifa and Caesarea test trips (step 0b), including real walks where the change needs them.

- **Who:** for now one tester, on one phone, Android or iPhone. The owner raises this as the team grows.
- **Reports:** one comment on the merged pull request, saying which phone was used and that it works, and a GitHub issue for each problem found, with a screenshot where possible, fixed in a new pull request.
- **Until plan PR 4**, which builds the updates and "Try new versions first" (moved after the March 2027 trip), a merge reaches everyone who opens the app; that is acceptable while nobody else uses it, and during the trip, when only four known users do. **During the trip, merge carefully:** try each version on the owner's phone first, and merge nothing during a walk. From plan PR 4, testers are offered the version first, and the owner marks it ready for everyone after the tester's report (section 3.2).

## 14. Licensing, rights, and privacy

This section is a design guide, not legal advice. Before the app and the Trips repository are opened to people outside the trip group, the app owner should have it checked by someone qualified.

### 14.1 Respecting other people's rights

Principle: the app uses only components and data whose licenses allow it, follows every condition of those licenses, and gives visible credit.

| Component | Used for | License or terms | What the app must do |
| --- | --- | --- | --- |
| OpenStreetMap data | The street map | Open Database License (ODbL) | Show "© OpenStreetMap contributors" on the map, with a link to OpenStreetMap's copyright page |
| OpenStreetMap tile server | Map images | OpenStreetMap tile usage policy | Light use only. No bulk downloading or pre-loading of areas for offline use; only the browser's normal caching. Heavy use may be blocked without notice. If the app grows beyond light use, switch to another tile provider. |
| FOSSGIS routing server | Walking routes | FOSSGIS usage terms | At most one request per second, no heavy use, credit with a link to report map errors. The app limits how often it asks for a new route, including when re-routing. |
| OpenStreetMap search service (Nominatim) | Searching places and addresses | Nominatim usage policy | At most one request per second for the whole app, no search-as-you-type, identify the app, show credit. Results kept on the phone to avoid repeated searches. |
| Leaflet | Map display code | BSD-2 | Keep its license notice |
| Ajv (its helper code, packed with the compiled trip schema) | Checking a trip's shape on the phone, in the checker's background thread (section 10.2) | MIT | Keep its license notice: the build publishes it with the app, and NOTICES.md lists it |
| fast-deep-equal | Comparing two values in that check | MIT | Keep its license notice: the build publishes it with the app, and NOTICES.md lists it |
| PMTiles and its Leaflet reader (Protomaps) | Reading the offline trip files (section 7.4) | BSD-3 | Keep their license notices |
| The source of the offline map data | Building each trip's offline map file | To be checked in build step 5a: OpenStreetMap data (ODbL) prepared in PMTiles form | Credit "© OpenStreetMap contributors" and the provider, on the map and in Settings → About |
| Material Design Icons (Pictogrammers) | The icon set | Icons under Apache 2.0, a few under their own licenses | Keep the license text and notice. Check the license of each icon in the set before each release. |
| The app's own icon (`app-icon/`) | The home screen | MIT, like the app: drawn for Trip Map, from no other picture or logo | Nothing more: it carries the license notice in `icon.svg` |
| The start screen's globe (`app-icon/start-screen.svg`) | The start screen | MIT, like the app: drawn for the app; its land is made-up shapes, not a real map | Nothing more: it carries the license notice |

Rules:

- **A notices file.** The App repository has a dependencies and notices file (section 13.6) listing every outside component, its source, its license, and its license text. The app shows the same list under Settings → About.
- **New components only with a compatible license.** A new outside component is added only if its license is permissive and compatible with the app's own license. An automatic check on every change request lists the licenses of all components and stops the merge if an unknown or incompatible license appears.
- **Pictures and fonts only from trusted sources**. Nobody can tell who owns a picture by looking at it, so a new picture or font comes only from a source on this list, named by its author in the pull request: **drawn for Trip Map** (MIT, like the app; for example the app's icon); **Material Design Icons** by Pictogrammers (Apache 2.0; the icon set); **Google Fonts** (SIL Open Font License), if a font is ever needed. The reviewer checks only that the source named is on the list. Anything else, never "found on the internet" or taken from a screenshot, needs the owner's explicit decision and its license recorded here and in the notices file first.
- **No copied code.** Code is written for this project, or taken from a component under its license. Claude is instructed not to copy code from other projects.
- **The app's own license.** Decision: the app is published under the **MIT license**. The license file is added before the App repository becomes public.
- **A license notice in every file.** Every file we write starts with a short notice: the license name, in the standard short form `SPDX-License-Identifier: MIT`, then the copyright line, "Copyright (c) <year> The Trip Map authors", with the year the file was first written. Each is written in its format's comment (`//`, `#`, `/* */`, `<!-- -->`); it may follow `<!doctype html>` or `<?xml …?>`, and in a skill it follows the `---` header block, which must come first. This covers every file we write: code (`.ts`, `.mts`, `.js`, `.mjs`, `.cjs`), pages (`.html`), styles (`.css`), settings (`.yml`, `.yaml`), drawings (`.svg`), and documents (`.md`). Not covered: short lists with no file ending (`AUTHORS`, `CODEOWNERS`, `.gitignore`); JSON, which allows no comments (`package.json` says `"license": "MIT"`); `package-lock.json`, written by npm; and the `LICENSE` files themselves. The automated checks (`tools/check-headers.ts`, which lists the files with git) stop a merge if a file has no notice. Files from outside components keep their own notices and are never marked as ours: the libraries (from `node_modules/`, packed by the build into `site/js/`, their licenses in `site/licenses/`) and the icon set in `icons/` (section 13.6).
- **Who the authors are**. "The Trip Map authors" are the people listed in the `AUTHORS` file at the root of the App repository; each keeps the copyright in their own contributions. A contributor adds their name in their first pull request. Code written with an AI tool is credited to the person who directed and reviewed it; the tool is named in the commit (`Co-Authored-By`), not in `AUTHORS`. The name stays the same as people join, so no notice ever needs changing.
- **Contributions to the app.** Anyone who sends a change request agrees that it is published under the app's license. This is stated in the repository's contribution guide.
- **The name.** Before the app is announced publicly, check that "ZiziTripo" is not a registered trademark of someone else.

Data in trips:

- **Write in your own words.** Descriptions are written by the trip's author. They are not copied from websites, guidebooks, or review sites.
- **Never copy from Google Maps.** Its place data, descriptions, reviews, opening hours, and photos may not be copied into trips.
- **OpenStreetMap data.** Facts such as addresses and opening hours may be taken from OpenStreetMap. A trip that does so must credit "© OpenStreetMap contributors", and a public trip built substantially from OpenStreetMap data may have to be shared under the ODbL. The trip guide explains this.
- **No photos** are part of the trip format, so no image rights arise.
- **Public trip content.** When publishing, the maintainer confirms that they have the right to share the trip's content, and that it is published under the **CC BY 4.0** license: anyone may reuse it, with credit to its makers. The notice is kept in the trip file itself, in its `copyright`, `license`, and `credits` fields (section 10).

### 14.2 Privacy: keeping private information safe

#### Before anything leaves the phone

Rule: before the app sends, shares, or saves anything outside its own storage, it shows **who will see it, and what**, and asks to confirm. The same screen is used every time, and the stronger the exposure, the clearer the warning.

| # | Operation | Who will see it | What could be private | The warning |
| --- | --- | --- | --- | --- |
| 1 | **Share my location** (section 9.4) | The group, for 15 minutes | Where the user is, for example their home | "Your group will see where you are now, for 15 minutes. Don't share from home or another private place." With the spot on the map |
| 2 | **Start a group** with a trip (section 9.2) | Everyone the user invites | Their own added sites and notes, such as their home or a booking | "Everything in this trip will be shared with the group, including the sites you added", with the personal-data check's findings |
| 3 | **Send an invite link** (section 9.3) | Whoever receives the link | Nothing secret, but the wrong person could ask to join | "Send it only to the person you're inviting. You'll approve them before they can join." |
| 4 | **Approve a join request** (section 9.3) | The new member | The whole trip, from now on | "**Tamar Levi** will see the whole trip and future changes. Approve only if you know them." |
| 5 | **Save trip to phone**, as a file (section 3.4) | Anyone who later gets the file | Everything in the trip | "This file holds the whole trip, including your own sites. Anyone who gets the file can read it." |
| 6 | **Send feedback** (section 13.5) | The app's maker | Whatever the user writes or attaches | "Your message goes to the app's maker. Don't include personal details." |

How the screen looks:

- **A title that says who will see it:** "Your group will see…", "Anyone with this file…".
- **What exactly**: all of the trip's text, with the privacy rules' findings highlighted (section 10.2).
- **Your phone and e-mail** (row 2): two optional fields, which the phone may fill in itself, so the checker can find the user's own number and address in the trip (rules P1 and P2). Used for this check only, never kept, never sent.
- **"Confirm" and "Cancel"**, with Cancel as the default.
- **Near a private place:** for "Share my location", if the position is within about 100 m of a site marked "Group only" (such as the apartment) or named "home", the warning adds "You seem to be near *Apartment*." The app cannot know where anyone lives, but it can notice this.

#### What the app keeps on the phone

- **When the install card was closed** (plan PR 5; a time): the first thing the app keeps on the phone, in the browser's local storage, so the install card is not shown again for 7 days. A time, nothing personal, never sent anywhere. Installing the app removes it; so does clearing the browser's data. While the card shows, it stops Chrome's own install banner, so there is one place to install; once the card is closed, Chrome may show its banner again.
- **The open trip** (plan PR 28; the trip file's text): kept in the browser's local storage under one key, so the trip opens again next time without a connection. One trip only, replaced by the next one added, until "My trips" (plan PR 17) moves trips to the app's database (IndexedDB, section 3.3), each by its `uid`. It never leaves the phone. It is checked again after each update of the app, and at every other start only read and shown (section 10.2). Clearing the browser's data removes it.
- **The legend choice** (plan PR 11): for the open trip, the active legend and the ids of its hidden groups, so the trip opens again the same way. Ids only, nothing personal, never sent anywhere. It counts only for the trip it was made for; another trip opens with its first legend and every group shown. Since another site could write it (below), the app reads it field by field and drops anything else; a list of more than 1000 hidden ids is refused whole, since a legend has at most 51 groups and searching a planted list could freeze the start-up.
- **Where it is kept:** everything the app keeps on the phone is stored under the app's origin, `projects-rs.github.io`, which every Pages site of the organization shares (section 15, question 6): any of them could read it. Harmless for the install flag; the open trip has the same exposure, and so does every item added to this list later, until the app has its own domain. Such a site could also write the kept trip, and the version that accepted it; the app would show that trip unchecked until the next update, since it trusts what it kept (section 10.2): an accepted risk, since only the app and `trip-db`, which holds only trip files, are published (section 12.1).
- Trips, settings, and the backup come with step 2 and later (section 3.3).

#### Keeping private information out of trips

Principle: no trip that others see holds private information. What counts as private, and the rules that look for it, are in section 10.2 ("Privacy", rules P1 to P7), a draft for now: postponed until after navigation, and built in release C, step 11. Layers 2 and 3 below depend on it.

No single measure can guarantee this, because descriptions are free text. The app therefore uses several layers:

| Layer | What it does |
| --- | --- |
| 1. The format | The trip format has no fields for personal data: no private phone, e-mail, or people's names, and no dates of travel. The `phone` and `email` fields hold a public place's number and address, a hotel's included. |
| 2. The user's own details | Before a trip is shared or sent, the user may type their phone and e-mail, so the checker finds them for certain (rules P1 and P2); used once, never kept. |
| 3. The checker | In a group or public trip, the privacy rules of section 10.2 block or ask; `trip-db`'s automatic check runs them again for every public trip. |
| 4. Review before sharing or publishing | Before a trip is shared with the group or sent in a request, the app shows all of its text and the checker's findings, and the person confirms: it catches what no rule can, such as someone's own home or a name. |
| 5. Proposals | Sites proposed by other users pass the same checks before they reach the trip owner, and again before approval. |
| 6. The AI toolkit | The trip guide tells AI tools never to include private information, and to run the checker before handing a trip back. |
| 7. Public trip oversight | The app owner reviews every maintainer's pull request (section 12.1). Anyone can tap "Report this trip". The app owner can hide a trip at once. |
| 8. Reports and feedback | Feedback and error reports never include the user's location, local sites, or trip content (section 13.5). |

Location and other data sent to outside services:

- The user's GPS position stays on the phone, with four exceptions, explained in the app's privacy notice under Settings → About (no screen when location is first used; as in other map apps, the phone's or browser's own permission prompt asks, and the notice explains):
    - **In-app walking routes** send the start point (the user's position) and the destination to the routing server (section 14.1), which keeps the request in its log.
    - **Map images** are requested from the map image server (today OpenStreetMap's tile server, section 14.1) for the area being viewed. Each request carries the area and the phone's IP address, so the server can tell roughly where the user is looking; after "My location", that is the area around the user. Every online map works this way. A trip's offline map (section 7.4) is drawn from a file on the phone and sends no such requests.
    - **Searching OpenStreetMap** sends the search words and the area shown on the map to OpenStreetMap's search service (section 8.4).
    - **"Navigate in another app"** hands the destination, and the app's own location access, to Google Maps, Apple Maps, or the chosen app, under that company's privacy terms.
- Nothing else about the user, their trips, or their group is sent anywhere, except what the user chooses to send themselves through a messaging app: an invite, feedback, or a report (sections 9, 13.5). Group trips go through Firebase, locked (section 9.5).

Limits of removal:

- **Prevention is the main protection.** Once something is published, it may already have been seen or copied.
- **Public trips.** GitHub keeps the history of every file. Removing private information that was published means rewriting the repository's history and asking GitHub to clear its cached copies. Copies that others made cannot be recalled. The app owner has a written procedure for this.

### 14.3 Security

Principle: the app must be safe to use. Nothing a user receives, whether a trip, a link, a shared change, or an app update, may harm the user's phone or expose their data.

What the app can and cannot reach:

- The app runs inside the phone's browser, in the browser's protective sandbox. It cannot read the phone's files, photos, contacts, messages, or other apps, and it cannot install anything.
- It can reach only what the browser allows: location, after the user agrees, and its own storage on the phone.
- So the worst case of a successful attack on the app is limited to the app's own data on that phone, such as trips, local sites, group details, and keys. Harmful app code, whichever way it got in, could read and send away that data, track the location while the app is open, show fake screens, and damage trips, but still could not leave the sandbox. That data is still worth protecting, and the measures below do so.
- WhatsApp protects messages while they travel. It does not protect the app from harmful content inside a message. The app protects itself, whatever way the content arrives.

Threats and protections:

| # | Threat | Protection | Risk (now / public) | Good solution? | When |
| --- | --- | --- | --- | --- | --- |
| 1 | **Running code inside the app**, hidden in the text or in a script link (`javascript:`) of a trip, change, proposal, or search result, from any source (a file, `trip-db`, a group member, an AI chat, OpenStreetMap) | Everything received is checked against the format before use (section 10.2), shown only as plain text, never as code, and limited in size. A strict browser security policy forbids running any code that is not part of the app. **No link can run a script**: only `https://` links are accepted when received, checked again with the browser's own address reader just before a card shows them, and blocked by the security policy if both checks failed. The trip checker treats trips as data only (`json.load`, never `eval` or `exec`). | Medium / Medium | **Yes** | Release A |
| 2 | **A link to a harmful website** (phishing, malware, scams), for example on a site card | The trip checker's link rules and harmful-site lists, in four layers, from GitHub to the phone (section 14.3.2). The card shows the address before it is opened. | Medium / Medium | **Yes**. Only a brand-new harmful site, not yet known to any of the three lists, can pass, as with any such check | Release A; `trip-db` check at step 6 |
| 3 | Someone using an unlocked phone | The app relies on the phone's own screen lock. An optional app lock with the phone's fingerprint or face check, where the browser supports it. A lost phone that was in a group: the manager uses "Renew the group key" (section 9.6). When the phone is locked, its data is safe. When it is unlocked, the finder sees the trips and, until the manager renews the group key, the group's shared locations. Malware on the phone itself, or a phone with its protections removed, is outside what any web app can defend against. | Medium / Medium | **Partly**: depends on the phone's lock; "Renew the group key" limits the damage | Release A; "Renew the group key" in release C |
| 4 | Data lost or damaged on a phone | Saved data is checked when it is loaded. The backup and "Save trip to phone" keep a copy (sections 3.3, 3.4). | High / High | **Partly**: changes not yet backed up are lost after a wipe | Release A, step 5 |
| 5 | A former member, or whoever holds an old backup or a lost phone, keeps the group key, and goes on reading the trip and every shared location without anyone noticing | "Renew the group key" by the manager: a new key for the members still there, the old ID and its data deleted (section 9.6) | Medium / Medium | **Yes**, once built | Release C, step 13 |
| 6 | A backup file holds secrets, the group key and the manager token, and ends up in Downloads, a chat, or on a computer | Every backup is locked with the user's backup password (section 3.3) | Medium / Medium | **Yes** | Release A, step 5 |

Risk is how likely the threat is now (the Barcelona group) and once the app is public.

Process:

- **The browser security policy** (built in plan PR 2; threat 1 above). `index.html` holds a Content Security Policy, as a `<meta>` line before anything else, since GitHub Pages cannot send it as a header. Its rules, and why:

  | Rule | Means | Why |
  | --- | --- | --- |
  | `default-src 'self'` | Anything not named below comes only from the app's own address | A safe starting point |
  | `script-src 'self'` | Only the app's own script files run: no inline code, no code from another website | Code hidden in a trip, a link, or any outside text can never run, even if it got past every other check |
  | `style-src 'self'` | Only the app's own style files | Outside text cannot restyle the page to mislead |
  | `img-src 'self' data: https://tile.openstreetmap.org` | Images from the app, from OpenStreetMap's map server, and inline `data:` images | The map images; Leaflet swaps a map image it stops loading for a tiny blank `data:` image. An image cannot run code: the policy still blocks every script that is not the app's own. It loads nothing from outside: the picture is already inside the page, so no website learns anything. It is a common setting, used by many map apps |
  | `connect-src 'self'` | The app's code may ask only its own address for data | Nothing is sent elsewhere by accident; each new service (routing, search, Firebase) is added here by the pull request that brings it |
  | `font-src 'self'`, `manifest-src 'self'` | Fonts and the manifest from the app only | Nothing else is needed |
  | `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` | No plugins, no changing the page's base address, no form sent anywhere | Closes old ways around the rules above |

  A phone test plants a script in the page and checks that the browser refuses it, another checks that the app itself breaks no rule while showing the map and "My location", and a third records every request the app makes while it is used and fails if any goes anywhere but our own site and OpenStreetMap's map server (`tests/install-and-security.spec.ts`; for section 14.2): a tracker, an analytics script, or code that sends data elsewhere turns it red. Its list of allowed places changes only with this section. **The table above is the policy:** a test fails if `index.html`'s policy differs from it by one rule, or allows inline code, `eval`, or `*` (`tests/security-policy.node.spec.ts`), so a pull request cannot loosen the policy without changing this section too.

  **Framing is not blocked yet** (risk low). Stopping another website from showing the app inside a frame of its own, and tricking the user's taps ("clickjacking"), needs the rule `frame-ancestors`, which works only as a header sent by the server; GitHub Pages sends none, and a `<meta>` policy cannot hold it. Little harm today: the app has no action a hidden frame could misuse. **To fix in release C** (section 15, question 8), when the app holds group keys: the app's own domain (section 15, question 6), whose server can send the header, or a check in `src/main.ts` that refuses to run inside another website's frame.
- **CodeQL**: GitHub's code scanner, in its "default setup", reads our TypeScript and our workflows on every pull request and on `main`, looking for outside text that could become HTML or code, workflows that run text from a pull request as a command, and too-wide permissions; its findings appear in the repository's Security tab and on the pull request. Free for a public repository. It is an owner's setting with no file in the repository: GitHub runs it with its own permission to record results, so it is not one of our workflows, and the rule that only `publish` and `release` may write still holds for those.
- **Security tests** are part of the automated tests: harmful content in every text field, broken and oversized links and messages, and checks that the security policy is in place.
- **A security review before each release,** by a reviewer who did not write the code: a separate Claude session with only this section and the code. Its findings are fixed before publishing.
- **Only two steps can write**: the `publish` job (to GitHub Pages) and the `release` job (tags and releases) of the publish workflow, from main only, after a merge that required passing checks and a CODEOWNERS approval. Every other check on GitHub can only read (section 13.7).
- **Libraries are exactly the official releases:** the build packs them from the official npm packages, at the exact files locked in `package-lock.json`, never from another source, and never edits them (section 13.7).
- **Outside code we take, and hijacked accounts**. We cannot stop a library maintainer's or an action's account from being hijacked; we decide when and what we take, and keep their code from running where it need not:
    - **A 14-day wait** before Dependabot proposes a version: most hijacked releases are found and removed within days.
    - **The lock file:** `package-lock.json` is committed and lists every package npm installs, with its SHA-512 checksum. Workflows install with `npm ci`, which installs exactly those files and stops if one differs. Stage 3 of the build (`tools/check-lockfile.ts`) checks that every package comes from `https://registry.npmjs.org/` with a checksum, so a pull request cannot point one at another copy.
    - **No install scripts:** `.npmrc` sets `ignore-scripts=true`, so no package runs code while it is installed, on a laptop or on GitHub. No package we use needs one; a new one that does needs the owner's approval.
    - **Registry signatures:** the workflows run `npm audit signatures`, which refuses a package not signed by npm's registry.
    - **Dependency review**: on every pull request, GitHub's dependency review (`tests.yml`) fails the pull request if it adds or updates a package or an action to a version GitHub's advisory database lists as vulnerable or harmful. It reads only, and checks only what the pull request changes.
    - **A new library is looked up on deps.dev** before the owner approves it: its known vulnerabilities, its OpenSSF Scorecard (how well its project is run), and how many packages it pulls in (skill `adding-libraries`).
    - **Actions pinned to a commit ID** (`actions/checkout@<commit> # v4.4.0`), not to a movable label such as `@v4`; Dependabot proposes new IDs.
    - **The test image pinned by its digest** (`mcr.microsoft.com/playwright:v<version>-noble@sha256:…`): Microsoft's official Playwright image, taken by its checksum, so a changed image under the same name is refused. It runs only the build and the tests, never publishes, and holds no key.
    - **Changes to these by hand are suspicious:** a change to `package-lock.json` or to an action's commit ID is accepted only from Dependabot, or together with the `package.json` change that explains it; a hand-edited pin may name an imposter commit from a fork.
    - **Accepted risk:** a hijacked release that nobody notices for more than 14 days, and that passes the tests and the review. Every project that uses outside code shares it; few libraries on the phone keep it small.
- **Checks done by hand**: what no machine checks (outside scans of the live site for trackers and requests, open alerts, the repository's settings, account safety) is listed in `docs/manual-checks.md`, with when to do each, before each release and every few months, and the result to expect.
- **A human security expert** reviews the app once before it is opened to the public. This may cost money.
- **Reporting a weakness:** the App repository says how to report a security problem privately to the app owner, and promises a reply.
- **No absolute guarantee.** No app can promise to be completely safe. These measures make an attack hard and limit the damage if one happens.

### 14.3.1 The phone's inputs and outputs

What the app may do with each of the phone's inputs and outputs, so that none of them exposes the user.

| # | Channel | Risk | Rule |
| --- | --- | --- | --- |
| L1 | GPS | Reveals where the user is (section 14.2) | Used only while the app is open and only after the user agrees; never stored in trips, exports, backups, or reports |
| L2 | Camera | Low | Only while the QR scanner is open; frames are read on the phone and never kept or sent (section 9.3) |
| L3 | Voice directions | Bystanders hear the destination | Off by default; earphones suggested when it is turned on |
| L4 | Screen | Shoulder-surfing, photos | "Show this only to the person joining" on the QR screen; QR codes hold no key |
| L5 | Clipboard | Other apps can read what is copied | Keys, tokens, and group IDs are never copied; "Paste trip" and "Paste invite" read only when the user taps Paste |
| L6 | Share menu and files | Sent to the wrong person | The warnings of section 14.2; backups locked (threat row 6) |
| L7 | Screen kept on (navigation) | Battery | Only during turn-by-turn navigation |
| L8 | Microphone, contacts, photos, Bluetooth, notifications | None | The app never asks for them |
| L9 | Addresses inside trips | A trip's author learning who opened it, and from where | The app never loads anything from an address inside a trip: links open only when tapped, after showing the address, and trips hold no pictures |

### 14.3.2 Checking links

Every link in a trip passes the same link check, part of the trip checker (section 10.2). It runs in four layers, so that a harmful link is caught whichever way it arrives.

This section is **the one place** where every rule about links is decided (from the review of plan PR 7): the rules, the lists of harmful websites, dead links, where each check runs, and when it is built. The trip checker's other rules are in section 10.2, which points here (rule I13); the code names its link problems R1 to R6, as below.

#### Part 1: rules the checker applies itself

No outside service is needed for these, so they run everywhere the checker runs: on the phone for every trip, site, and change, own, group, or public alike, and on GitHub. A link that breaks one is **rejected** (the trip or change is not accepted until it is fixed), except lookalike addresses, which are **asked** (section 14.2). Built in plan PR 7.

| # | Rule | Level | Example of what is caught | Message |
| --- | --- | --- | --- | --- |
| R1 | Only `https://` links (in the schema) | Error | `javascript:…`, `http://…`, `intent://…` (threat row 1) | Site "Café X": links must start with https://. |
| R2 | No bare internet addresses | Error | `https://185.23.4.9/menu` | Site "Café X": this link is a bare internet address, which hides where it goes. |
| R3 | No link shorteners | Error | `https://bit.ly/…`, which hides where the link goes | Site "Café X": this link uses a link shortener, which hides where it goes. |
| R4 | No hidden user names in the address | Error | `https://booking.com@evil.com`, which really goes to evil.com | Site "Café X": this link hides a name before "@"; it really goes to evil.com. |
| R5 | No unusual ports | Error | `https://example.com:8080/` | Site "Café X": this link uses an unusual port (:8080). |
| R6 | Lookalike addresses are asked | Ask | `bookіng.com` written with a Cyrillic "і" (an address with international characters, shown in its real form) | Site "Hotel": this link's address uses unusual letters. It really goes to xn--…; is that right? |

A link is checked against R1 to R6 in order, and the first rule it breaks is reported: one message is enough to fix it.

When every question in a report is about a site's link (today R6), the report offers **Remove the link** (recommended), next to **Open anyway** and Close: the trip opens without those links, the rest of each site stays, and the trip is kept without them, so the question does not come back (plan PR 34; as for a harmful link, section 14.3.2, part 4). A question about anything else, such as a door code, is not answered by removing a link, so it offers only Open anyway and Close.

**Dead links** (a page that no longer exists) are not a danger, but a nuisance: they are checked on GitHub only, for public trips, with layers 1 and 2 below, because the app must not contact other websites (section 14.3).

#### Part 2: lists of harmful websites

| Service | What it knows | Used in |
| --- | --- | --- |
| Google Safe Browsing (v5) | Phishing, malware, and unwanted software | All layers |
| VirusTotal | One question checks the link against more than 70 antivirus engines and lists | Layers 1 and 2 only, because its key must stay secret |
| URLhaus (abuse.ch, with Spamhaus) | Links that spread malware | Layers 1 and 2 only, because its key must stay secret |

Why these three: each finds new harmful sites through its own sources, so a site one list does not know yet may already be on another. PhishTank was left out because it accepts no new users; OpenPhish adds little, since VirusTotal already includes many such lists.

Terms: Google Safe Browsing and VirusTotal's free service are for non-commercial use only, which fits a free app; if the app ever earned money, both would move to paid services. VirusTotal's free service allows 500 questions a day, 4 a minute, so the weekly check is spread over the week. Warnings must say "may be harmful" and name Google Safe Browsing, with a link to its advisory.

#### Part 3: the four layers

**Layer 1. GitHub, before publishing.**
- When: every pull request to `trip-db`.
- What: rules R1 to R6, Google Safe Browsing, VirusTotal, and URLhaus.
- Result: a harmful link fails the check, so the request cannot be merged until it is fixed.

**Layer 2. GitHub, every week.**
- When: once a week, every link in every published trip, with the same three services.
- Why: a safe link can turn harmful later, for example when its domain expires and someone else buys it.
- Result: a finding opens an issue for the app owner, and the link is marked "not checked" in the trip until it is fixed.

**Layer 3. The phone, when something arrives.**
- Rule: **every time data arrives or changes and holds a link, that link is checked**: a trip opened or downloaded, a group update, a proposal, a site added or edited, a search result. Only new or changed links are checked; a link checked in the last 7 days is not asked again.
- Group sites are checked on the phones, before sending and again on arrival, never in Firebase, which cannot read them (they are locked with the group key, section 9.5).
- When: a trip is opened or downloaded, a group site arrives, a proposal arrives, a site is added (including from OpenStreetMap search or an AI-written trip).
- Why: trip files added from the phone, group trips, and the user's own sites never pass through GitHub.
- What: rules R1 to R6, and Google Safe Browsing.
- Privacy: the app sends only short hash prefixes of the links, from which Google cannot tell which link was checked, through Google's privacy relay (Oblivious HTTP), which hides the phone's internet address.
- Key: the Safe Browsing key in the app cannot be secret, so it is limited to work only from the app's own address.
- Offline, or no answer: the link is marked "not checked yet" and checked again later. Nothing is blocked only because a check could not run.

**Layer 4. The browser, when the link is opened.**
- Chrome and Safari have their own harmful-site protection. It is not ours, but it is a last layer.

#### Part 3a: building it, step by step, and its tests

| Part | What | Built in | Its tests |
| --- | --- | --- | --- |
| Rules R1 to R6 | the checker, on the phone and on GitHub | **plan PR 7** (done) | `tests/check-trip.node.spec.ts`: one broken link per rule, with its exact message; a lookalike asked, not refused |
| Layer 4 | the browser's own warning | nothing to build | — |
| Layer 3 | the phone asks Google Safe Browsing about every new or changed link, through the privacy relay | **plan PR 30**, before release C; first settle open question 9 (section 15) | Google's official test addresses for Safe Browsing, answered by a fake server in the tests (no real address, section 13.4); offline, a link stays "not checked yet"; a harmful link is blocked and the choices of part 4 are offered |
| Layers 1 and 2 | `trip-db`'s check on GitHub, with the three lists and dead links | release E, with the maintainer app | each list's official test address; a dead link |

Until plan PR 30, a link the user adds is checked against R1 to R6 only, and the browser's warning (layer 4) protects when it is opened.

#### Part 4: when a harmful link is found

When a link is on a harmful-site list, the link is **blocked at once**: it cannot be opened from the app, and the site card shows "⚠ This link may be harmful (Google Safe Browsing)" with its address. The app then asks the user what to do:

| Choice | What happens |
| --- | --- |
| **Remove the link** (recommended) | The link is deleted; the site card and the rest of the trip stay |
| **Delete the site card** | The whole site is removed from the trip (in a group trip, for every member, section 9.4) |
| **Delete the trip** | The whole trip is removed from the phone, after the usual warning and backup offer (section 3.3). When a trip is being opened or downloaded, this choice reads **"Don't open this trip"**. |
| **Keep it blocked** | Nothing is deleted; the link stays blocked and marked, and the app asks again next time the trip is opened |

Then, depending on where the trip came from:

- **A group trip:** removing the link or the site is shared with the group like any change, so the other members are protected too.
- **A public trip:** the app offers **"Report this trip"**, which sends the app owner a report with the link (section 8.5), so a maintainer fixes it in `trip-db` for everyone.
- **A file someone sent:** the app suggests telling the sender.

Other marks: a link not checked yet has a small "not checked" mark, and before any link opens, its full address is shown (threat row 2).

#### Part 5: what is left

- A harmful site so new that no list knows it yet. Rules R1 to R6, the address shown before opening, and the app owner's review of public trips still apply. When a link is found harmful later, by the weekly check or a later check on the phone, the user is asked the same way the next time the trip is opened.
- The tests (section 13.4) include a link for each rule R1 to R6, Google's official test address for Safe Browsing, and each of the four choices above.

### 14.4 Security checklist

For the app owner, when setting up (once):

1. **GitHub account:** a strong, unique password, written down and kept somewhere safe at home, and two-step sign-in with an authenticator app, not text messages.
2. **Recovery codes:** GitHub's recovery codes kept somewhere safe and offline.
3. **Email account** linked to GitHub: two-step sign-in, since it can reset the GitHub password.
4. **Repository settings:** branch rules, security alerts for outside components, and warnings for keys pushed by mistake, turned on with Claude's step-by-step guide.
5. **Claude account:** a strong password. Every few months, check which apps have access to GitHub, and remove those no longer used.

For the app owner's devices:

6. **Phone:** screen lock with a PIN, fingerprint, or face, since it holds the app owner's two-step sign-in (section 12.5). Phone and browser kept updated.
7. **Computer** used for GitHub: updated, with a screen lock.

For every change:

8. Merge only when the automated tests pass.
9. Read Claude's summary of the change. Ask for an explanation of anything that touches security (keys, links, the security policy) before merging.
10. Never turn off the branch rules, not even once.
11. Never put a password or key in the repository.

For every release:

12. Try it first with "Try new versions first" on an Android phone and an iPhone, then mark it ready (section 13.2).
13. Run the security review (section 14.3), and fix what it finds.
14. Publish deliberately, at a time when problems can be watched and fixed.

Ongoing:

15. Act on GitHub's security alerts: ask Claude to update the component and publish a fix.
16. Answer reports of weaknesses.
17. Keep backups of the repositories and saved trips.
18. Never give anyone, including Claude, the GitHub password or the publishing key.

If something goes wrong, follow a one-page plan kept in the App repository:

19. Change the GitHub password and sign out all sessions.
20. Replace the access keys.
21. Publish the last good version again.
22. Tell the users through WhatsApp.

For users (shown in the app's help):

- Open the app only from its official address. A look-alike address may be a fake copy.
- Open invite links only from people you know.
- Turn on two-step verification in WhatsApp.
- Keep the phone locked and updated.

## 15. Open questions

Only questions still open are listed here. Decided questions are recorded in the sections they concern, and in the version history (section 16).

1. **A distinctive name:** "Trip Map" is a common name, so a web search for "Trip Map app" may not find our AI toolkit. Before the app is announced, choose a name that a search finds uniquely, and check it as in section 14.1. Then "Plan a trip for the <name> app" works by itself (section 8.6). Check the icon with the name: its blue and its map-with-pin look are close to Google Maps' (note N3 of plan PR 2's security review); the start screen's globe uses the same blue, green, and red, so check it with the icon. **Decided: the app's name is ZiziTripo** (the owner's decision). A web search found no other app or product with that name; the nearest, Tripitizi, is a different travel planner. Left before the app is announced: the trademark check of section 14.1, and the icon. The phone now shows the name: the page title, the name under the home-screen icon, and the texts the app writes. The address (`/trip-map/`), the repository, the names the app stores its data under, and the copyright holder ("The Trip Map authors") keep the old name, so installed apps, saved trips, and links keep working.
2. **Publishing from a group trip (for a later version):** the app sends no trip to the public trips (section 8.5), and a member should not send a group trip to a maintainer alone. Later, a way may be found for a group to agree to offer its trip, or some of its sites, to a maintainer, for example with every member's approval. Without a member list or a server the app cannot tell when everyone has approved, so this needs its own design.
3. **Keeping a user's data when the phone loses it**. A web app's data is not part of the phone's own backup (iCloud, Google), so a new or reset phone, or the browser's own cleanup where persistent storage was not granted, loses every trip on it. Public trips and group trips can be fetched again (section 3.3, protections 3, 4, and 8), but a trip made on the phone and unsent local changes survive only in a backup file the user remembered to save (protection 5). And if every member of a group loses the group key, the group's copy in Firebase can no longer be read by anyone (section 9.6). Proposed, not decided: an opt-in, automatic backup to Firebase, like a group of one: locked on the phone with a key made from the backup password, so the server holds only unreadable data; found again through the restore link; refreshed while the app is in use, and deleted after long disuse or by "Delete my backup"; and holding the keys of the user's groups too, so any one member can bring a group back. To weigh: users' data stored on a server, even locked (section 14); a forgotten password loses the backup for good; Firebase's cost and access rules; and whether a store app wrapping the same web app would serve better.
4. **AI-aided trip generation: design it from scratch** before release E (section 8.6). The earlier ideas there are only notes. Questions it must answer, from them: how a newcomer first hears of it, how the AI learns the trip format, and whether the app should guide the user step by step.
5. **The owner's bypass of the `main` ruleset** (risk medium). While the owner is the only approver, GitHub does not let an author approve their own pull request, so the owner merges with the ruleset's bypass, which skips the checks and the approval (section 12.2); PR #12 was merged that way with its checks still running. Whoever controls the owner's account, or a harmful tool running on the owner's laptop with its stored git login, could then put code into `main`, and so onto every phone, with no review. **The fix:** add at least one approved member to `CODEOWNERS`; then every pull request gets a real approval and the bypass is removed (section 12.2). **Until then:** the bypass is set to "For pull requests only" (Settings → Rules → Rulesets → Protect-main → Bypass list), so even the owner's account cannot push to `main` directly, only merge a visible pull request; checks are waited for before merging; and the owner's account has two-step sign-in with a passkey. Owner settings, so only the owner can make them.
6. **Group keys stored on the phone, on a shared origin: decide before release C** (risk high from release C). A browser's security boundary is the origin, `https://projects-rs.github.io`; the path `/trip-map/` does not count. So every Pages site of `projects-rs` is the same site to the browser: its pages could read and change the app's stored data (IndexedDB, local storage), and the security policy's `script-src 'self'` trusts its scripts too. **Closed for now:** only `trip-map` and `trip-db` publish Pages (section 12.5), and Pages on `trip-map-test` was turned off; today the app stores only the install flag, the open trip, and the legend chosen for it (section 14.2), which hold no key or token. **Open:** from release C the phone stores each group's key and write token (section 9), so one page published by mistake on `projects-rs.github.io`, or a harmful file slipped into `trip-db`, could read them. **To decide before release C:** give the app its own domain or subdomain, so nothing else shares its origin, the only fix for shared storage; until then, narrowing the policy's scripts to `https://projects-rs.github.io/trip-map/` would stop another site's scripts running in the app, but not its pages reading the data.
7. **Library updates are trusted, not read** (risk medium, accepted for now). A Dependabot pull request shows the new version numbers, not the library's code, and one person approves everything. It is covered by the exact versions and checksums of `package-lock.json`, npm's registry signatures, the 14-day wait, and the full build and tests on GitHub (section 14.3), and by the habit of testing a new library version only on GitHub, never on a laptop, where its code would run with the owner's git login. GitHub's dependency review also fails a pull request that brings a version with a known vulnerability or known harmful code, and a new library is looked up on deps.dev first (section 14.3, plan PR 3). **Could lower it further:** a second approver (question 5); and a service that reads each new version's code for harmful behavior before any database lists it, such as Socket (`socket.dev`, free for public repositories), which needs an outside app with access to the repository: not now, while the app has few libraries.
8. **Framing ("clickjacking") is not blocked: fix in release C** (raised by plan PR 2's security review, finding L3; risk low now). Another website can show the app inside an invisible frame and make the user tap its buttons without knowing. The standard protection, the rule `frame-ancestors 'none'`, works only as a header sent by the server: GitHub Pages sends none, and the browser ignores it in the page's `<meta>` policy (section 14.3). Little harm today, with no button a hidden tap could misuse; from release C the app has "Leave group", invites, and sharing. **To fix in release C:** the app's own domain (question 6), whose server sends `frame-ancestors 'none'`; until then, if needed sooner, a check in `src/main.ts` that shows only "Open Trip Map" when the app finds itself inside another website's frame.
9. **Google's privacy relay for Safe Browsing: settle before plan PR 30** (from the review of plan PR 7). Section 14.3.2, layer 3, has the phone ask Google Safe Browsing through Google's privacy relay (Oblivious HTTP), so neither Google nor the relay learns which link a user checks, or who asks. Before building it: check that Google offers this relay to an app like ours, on what terms and at what cost, what our security policy must allow for it (section 14.3), and what to do if it is not available (for example, layer 4 alone, or checking only links of trips that came from outside).
10. **A test that keeps the checker's rules and the design in agreement** (from the review of plan PR 7). Today nothing compares the rule names in DESIGN.md (sections 10.2 and 14.3.2: I…, S…, P…, R…) with the code and its tests: removing a rule's code and its test would leave the design promising a check that no longer exists, and a new rule in the code would be unknown to the design. Proposed: a test, run on every build, that reads the rule names from the design's tables, from the checker's code (`rule: "I7"`), and from `tests/check-trip.node.spec.ts`, and fails, naming the rule, when they disagree; rules not built yet (P1 to P7, harmful-site lists, dead links) are marked in the design with the plan PR that builds them, and accepted. About 40 lines. To decide: when to build it (its own pull request, or with plan PR 8, which adds the next rules).
11. **Checking trips for bad language** (moved here at the owner's request). An idea, not decided: when maintainers other than the owner add trips (release E), the trip checker could ask about bad language in a trip's texts (level Ask), in English, Hebrew, Spanish, Portuguese, French, and German. It would need word lists made by others, each with its license and credit (section 14.1). To decide before release E: whether to do it, which languages, and which lists.
12. **Menus and buttons: define them in detail before step 3** (from the review of plan PR 28). Answered by `docs/GUI.md` (plan PR 32): every screen, what opens and closes it, the Back button, and the rules that keep the screens coherent and the pins in sight. Decided (GUI.md, section 5): a trip added while another is open replaces it without asking, until "My trips" (plan PR 17), while the phone holds one trip; and the trip's title only shows the name, a tap on it does nothing.
13. **A long trip list: read the registry in parts** (from the review of plan PR 28). The app downloads the whole `registry.json` each time the trip list opens (section 12.1), about 300 bytes per trip: fine for a thousand trips, slow at ten thousand, too large at a hundred thousand. `trip-db` is plain files on GitHub Pages, with no server to ask for "only Israel" or "the next 200", so reading in parts means splitting the registry into files the app downloads only when needed, for example a small top file with the countries and one file per country with its cities and trips. The list also shows at most 200 trips (`MAX_TRIPS` in `src/download-trip.ts`, a guard against a huge or harmful registry) and leaves out the rest without saying so; the limit should apply to one country's or one city's list, not to the whole registry. To decide when the list is split by region and country: `tools/trip-db-tools.ts` writes the registry (plan PR 31), and the trip list shows it by region and country (plan PR 25, step 2). Ideas for many trips (the owner): a small list per country; each country's trips packed into one `.json.gz` when `trip-db` is published (GitHub Pages compresses each file it sends, but publishes at most 1 GB, about 20,000 trips of today's size); and, at a large scale (many thousands of trips, or of downloads a day), moving public trips from git to a database, such as Firebase, with its own screen for approving changes.
14. **Checking that a trip's coordinates match its country and city** (from the review of plan PR 28, the owner's idea). A new checker rule (section 10.2), level Ask: a site far outside its trip's country or city is probably a mistake, such as Haifa's museum placed in Spain. For the country, a small table with one box per country (its lowest and highest latitude and longitude) is enough to catch such mistakes; exact borders would weigh several megabytes, too much for a phone. For the city, the city's center and a radius, for example 30 km. The table is keyed by the `place.country` code, the same list that names `trip-db`'s folders (section 12.1). It needs outside data, so its source, license, and credit are settled first (section 14.1). To decide when, and from which source.
15. **More sources for the positions of restaurants, bars, cafés, and shops** (from the review of plan PR 31). The owner's decision: they are used once their licenses are checked and fit. OpenStreetMap often lacks such places, and AI-made trips (question 4) will need them most. Two sources allow keeping and publishing their positions: Overture Maps (CDLA-Permissive-2.0) and Foursquare Open Places (Apache-2.0), both with credit; Google, Apple, Bing, and HERE do not. Their positions are sometimes guessed from the address, so they would be a second source only, for changing places only (section 10.1), and a position is taken only when it passes three checks: two independent sources agree within about 30 meters; the source's address is the site's, and OpenStreetMap finds that exact building close by; and the source's own confidence is high and the place is not marked closed. A site that fails is left out, as today. Open: a tool that reads their data, which comes as large files by area rather than a search service; whether their licenses fit the trip's license (section 14.1) and how they are credited; and the exact distances.
16. **The language of public trips** (from the review of plan PR 31). For now a public trip is written in English only (the owner's decision, section 12.1). To decide: trips in other languages, such as the place's own language or the user's, how a trip in several languages would be stored (section 10: a name in another language comes as a new, separate field), and how the trip list shows a trip's language.
17. **The maintainer app** (from the review of plan PR 31). The tool maintainers use to add and change public trips (section 12.6): one command, or an app with screens, and everything it does beyond checking a trip, giving it its `uid`, and placing its file. The owner's decision: designed in release E.

## 16. Version history

| Version | Date | Change |
| --- | --- | --- |
| 1 | 2026-11-14 | Built: basic map, two legends, GPS position, walking route, buttons to Google and Apple Maps |
| 2 (design) | 2026-11-14 | Site-owned pins, icon set, site card, in-app navigation |
| 2 (design) | 2026-11-14 | App separated from trips; sharing, Add site, local sites, map sync with owner approval, automatic app updates |
| 2 (design) | 2026-11-14 | Notifications after approval; versioning (format version, map revision, app version) |
| 2 (design) | 2026-11-14 | Decided: maps readable only by the users they were shared with (locked map files) |
| 2 (design) | 2026-11-14 | Decided: nothing preinstalled for users; proposals through a relay service with one-tap approval in the app |
| 2 (design) | 2026-11-14 | Opening hours for all sites, with closed and closing-soon marks; pin color comes from the legend group, with pie-chart pins |
| 2 (design) | 2026-11-14 | Legends belong to the map, not the app; map files can be exported, opened directly in the app, and checked |
| 2 (design) | 2026-11-14 | Icon set extendable and versioned; grown to 31 icons (maximum 50) in a solid style; no private icons per map |
| 2 (design) | 2026-11-14 | First-visit and later-visit flows; switching between maps; saved copies of removed maps; single app owner |
| 2 (design) | 2026-11-14 | Repositories for the app, locked maps, and public maps; public maps controlled by their contributors |
| 2 (design) | 2026-11-14 | Two kinds of user; contributors sign in with GitHub; access control; Claude as a working tool; AI toolkit; "Map sources" removed |
| 2 (design) | 2026-11-14 | Coherence review: terms defined (locked, public, local map; app owner, map owner); goals updated; governance moved to section 13; contradictions resolved |
| 2 (design) | 2026-11-14 | Implementation plan with testable steps and a trip-ready release; testing; feedback and error reports (section 14) |
| 2 (design) | 2026-11-14 | Licensing and rights of others; keeping private information out of locked and public maps (section 15) |
| 2 (design) | 2026-11-14 | Documentation plan, code comments, and the list of everything the app relies on (section 14.6) |
| 2 (design) | 2026-11-15 | Decided: "Create a map with AI" wizard for simple users (section 9.3).  |
| 2 (design) | 2026-11-15 | Decided: group members share local sites through WhatsApp or another messaging app, with no server (section 10.8). Live group trips on the relay postponed. |
| 2 (design) | 2026-11-15 | Group trips: details stored, starting, inviting, joining, declining, sharing, leaving, with flowcharts (section 10.9) |
| 2 (design) | 2026-11-15 | Privacy check of group trips: no phone numbers in invite links, data only after the '#', author names removed when sites leave the group. Location data sent to outside services listed. Security section added (section 15.3). |
| 2 (design) | 2026-11-15 | Group trips: no phone numbers stored; members identified by member numbers, with personal names kept on each phone only; group details in the app's internal database (section 10.9) |
| 2 (design) | 2026-11-15 | Decided: no server of our own (no Cloudflare). Proposals and feedback through WhatsApp; public map contributions as pull requests; phone notifications dropped (sections 10.4, 10.5, 10.7, 13.3, 14) |
| 2 (design) | 2026-11-15 | Group trips moved to the last release (release E). Proposals to strangers' public maps and phone notifications not needed. |
| 2 (design) | 2026-11-15 | Release A keeps proposals out: members pass maps as files (Export map, Open map file). Combining members' sites left as an open gap (open question 11). |
| 2 (design) | 2026-11-15 | Decided: users can add local legends and groups in the app; in group trips each member chooses whether to take them (sections 5.3, 10.8) |
| 2 (design) | 2026-11-15 | Icons: underground station as a train in a tunnel, icon 18 renamed Airport, new icon 32 Ferry. Decided: "Share a group" through WhatsApp (section 7). |
| 2 (design) | 2026-11-15 | Decided: "Share my location"; "Home" and "Accommodation" merged into one icon, exact location allowed in maps only the group sees (sections 5.4, 7, 15.2) |
| 2 (design) | 2026-11-15 | Search added: the user's own map, and OpenStreetMap places, streets, and addresses, mainly for Add site (section 9.4). Navigation panel always asks. |
| 2 (design) | 2026-11-15 | Group trips: approved sites replace the sender's copy; first public map waits for approval; names kept on each phone; invite links valid 7 days; all members equal, removal by vote (sections 10.4, 10.7, 10.9) |
| 2 (design) | 2026-11-15 | Decided: signed changes and votes; MIT license with a notice in every code file; new group key after leaving, match code, CC BY 4.0 for public maps, latest-only locked map history. |
| 2 (design) | 2026-11-15 | Decided: security review by Claude before each release and a human expert before going public. Security checklist added (section 15.4). |
| 2 (design) | 2026-11-15 | All proposals approved by the app owner. Confirmed: group trips are the last feature (release E). Second coherence review: new group key locked per member; proposals can carry notes on existing sites; `verified` and `source` fields; every feature placed in a release step; trip fallback; search limit per phone; home-location exception stated in section 15.2; icon numbering in open question 12; hours past midnight defined (section 11). First test map: `maps/barcelona-2026.json` |
| 2 (design) | 2026-11-21 | GitHub setup as built: new private account, organization `projects-rs` on Team, `trip-map` and `trip-map-test` repositories, "Restrict updates" so only the owner merges, Claude on two repositories only (sections 13.3, 13.4, 13.5). Step 0 done. This document moves to `docs/DESIGN.md` in the App repository. |
| 2 (design) | 2026-11-21 | Review of pull request #1: new goal 2 (several maps); goal 8 (AI creates maps from scratch); goals 10, 11, 15 (user accepts map and app updates; every map update is checked first); goal 16 (cost) clarified; goal 20 (checker runs in CI); advanced user defined; installation explained in detail (sections 3.1.1–3.1.4); "Public maps" and "Start a new map" on the opening screen; one Share button with two choices; "Share my location" limited to group maps (release E); every public map change approved by the app owner (section 10.7); `icons/icons.json`. |
| 2 (design) | 2026-11-21 | Section review: goal 2 (each map keeps its own edits), goal 6 (share a map, a site, a group, my location safely), "Share this map" (section 7); map `uid` and section 10.4.1, how a proposal finds the right map and version, and where public map proposals go. |
| 2 (design) | 2026-11-21 | Decision: the trip model. All trips public in one Trips repository, downloadable by anyone; local changes only; only the app owner approves changes; locked maps dropped; sharing within predefined groups. Goals rewritten as 16 goals in four groups, including publishing a new trip with a personal-data check (goal 9). |
| 2 (design) | 2026-11-21 | Section 3.1.5 (known platform limits) and section 3.3 (your data on the phone: where it is stored, what deletes it, eight protections). |
| 2 (design) | 2026-11-21 | Section 8.4: offline maps per trip area, built automatically when a trip is approved, in release A (step 5a). Section 3.1.1 rewritten: how the app and trips reach the phone (seven ways). |
| 2 (design) | 2026-11-21 | Section 3.1: first use rewritten for install first, then the trip list; ways to get a trip; later visits and error tables for trips. |
| 2 (design) | 2026-11-21 | Section 3.1: receiving a trip shared in a group, with and without the app installed, on Android and iPhone. |
| 2 (design) | 2026-11-21 | Section 4: layout is a first version, improved in iterations; menu as a table for trips. Section 4.1 "My trips": no locked maps; each entry shows where it came from, the published version date, and the date and count of local changes. |
| 2 (design) | 2026-11-21 | Section 11.1: every trip, pin, and legend rule written for agents; the trip-author skill (`skills/trip-author/SKILL.md`), one source for the rules, built in step 2. Section 5: card lists every legend entry; the "+N" hint explained. |
| 2 (design) | 2026-11-21 | Section 9.3: two ways to create a trip with AI without knowing skills or GitHub: copy-and-paste with any AI chat (rules generated from the skill), or adding the skill to Claude once with a picture guide. |
| 2 (design) | 2026-11-21 | Section 4: the user interface map (sections 4 to 8.1) and the iteration decision for all of it. New section 4.2: every control with an ID (UI-01 to UI-42), its action, and its result; ARCHITECTURE.md maps IDs to code, tests name the IDs. |
| 2 (design) | 2026-11-21 | Sharing brought together: sharing happens only inside a group, through WhatsApp. Section 7 now covers copying only; section 10.8 points to the new "Sharing in the group" in section 10.9: what can be shared (whole trip, legend entry, site, changes, my location), how every share travels, merge rules, "Group only" sites, receiving a whole trip, "Share my location", and limits. |
| 2 (design) | 2026-11-21 | Section 7 (copying and sharing) removed: copying is in section 6.1, sharing in section 9.9. Sections 8 to 17 renumbered as 7 to 16; references updated (older rows of this table keep the numbers of their time). |
| 2 (design) | 2026-11-21 | Section 7.3: what happens to in-app navigation when the app is minimized or the phone is locked, and when the user returns. |
| 2 (design) | 2026-11-21 | Section 7.3.1 (saving battery during navigation, five measures); section 7.4: the blue dot always works, also outside the offline area; section 4.2: UI-33 (download an offline map) and UI-34 (Settings → Offline maps). |
| 2 (design) | 2026-11-21 | Section 7.4: offline regions in a catalog approved by the app owner, usable by any trip; choosing the area as with Google Maps (adjustable rectangle, km² and exact MB, at most 150 MB); at most 2 offline areas on the phone, each tied to a trip; UI-33 and UI-34 updated. |
| 2 (design) | 2026-11-21 | Section 7.4: "How the download works", six steps from OpenStreetMap data to the phone. |
| 2 (design) | 2026-11-21 | New section 8.1, Start a new trip (title, place, dates, starting legends; no GPS needed). Sections 8.1 to 8.4 renumbered as 8.2 to 8.5. Section 8.3: users can change and remove a trip's own sites on their phone, marked for update requests, with Undo. |
| 2 (design) | 2026-11-21 | Section 10.1: the AI toolkit's public address, `https://projects-rs.github.io/trip-map/ai/`, its folder layout, plain files, one source, versioned addresses, and where the address is published. |
| 2 (design) | 2026-11-21 | Section 10.3: where the check runs without a server (app, checker scripts for AI agents, checker page for people, schema, GitHub), and the final step that directs AI agents to the check, with a checklist for agents that cannot run code. |
| 2 (design) | 2026-11-21 | Section 8.4 rewritten: for organizers; way 1 opens ChatGPT or Claude with a short request pointing to the toolkit, or copies it for any AI; way 2 adds the skill to Claude; "Ask for a trip" for users without AI. Section 10.1: making the toolkit easy to find for search engines and AI agents. |
| 2 (design) | 2026-11-23 | Section 13.3: releases A and B (in-app navigation) both targeted for the Barcelona trip, with release A as the minimum fallback. Group trips moved before the AI toolkit: group trips are now release D (steps 14–16), the AI toolkit release E (step 17). |
| 2 (design) | 2026-11-23 | Section 13.4: interface tests instead of obvious unit tests; new section 13.4.1, the description block every test starts with (What, How, Interface, Specifics, Flow, Usability, Threat, Hazard). |
| 2 (design) | 2026-11-23 | New section 13.5.1: testing feedback and error reports before first use, and their security tests (planted values, allowlist, size and repetition, plain text only); the owner's receiving-side rules. |
| 2 (design) | 2026-11-23 | New section 14.3.1, risk analysis: attackers, holes H1 to H6 and their fixes, data on the phone, who can learn the user's location, and the phone's inputs and outputs (L1 to L9). Fixes: the test version moves to its own organization `projects-rs-test` (H1); "Renew the group key" (H2); QR codes hold only a one-use code, with approval (H3); backups locked with a password (H4); Firebase write limits before going public (H5); `trip-db` accepts only trip files (H6). |
| 2 (design) | 2026-11-23 | Section 15.1 (ideas raised on 2026-11-15) removed at the app owner's request; its one open idea, community trips, became open question 20. |
| 2 (design) | 2026-11-23 | Open questions 11 (answered by release D), 17 and 18 (now checks before release D, section 13.3), and 20 (community trips, not supported) removed. |
| 2 (design) | 2026-11-23 | Section 15 keeps only the questions still open: the name (now question 1) and publishing from a group trip (now question 2). The decided ones were already recorded in their sections; "archaeological site" added to icon 14. |
| 2 (design) | 2026-11-24 | Section 14.2: the checker blocks or asks, by finding and by operation; the private names list; the same checker in `trip-db`. Section 3.3: what is kept on the phone and for how long, memory-only data, "Delete everything on this phone". Section 13.4: storage test. |
| 2 (design) | 2026-11-24 | Section 14.3: threat rows 1 and 2 merged (one source, two dangers); "no link can run a script", in three layers; the trip checker treats trips as data only. |
| 2 (design) | 2026-11-24 | Section 14.3: the threat row about group messages removed; group data goes only through Firebase, covered by the next row. |
| 2 (design) | 2026-11-24 | Section 14.3: the merged first threat row split again, by danger: running code inside the app (including script links), and a link to a harmful website. |
| 2 (design) | 2026-11-24 | Section 14.3: the ways harmful app code could get in, added as rows of the threat table; signed updates before going public (section 14.3.1, hole H7). |
| 2 (design) | 2026-11-24 | Section 14.3: the threat table numbered, with a column "Good solution?" (yes, partly, or no). |
| 2 (design) | 2026-11-24 | New section 14.3.2, checking links: rules R1 to R6, Google Safe Browsing and URLhaus, four layers (GitHub before publishing, GitHub weekly, the phone, the browser), what the user sees, and what is left. Threat row 2 now "Yes". |
| 2 (design) | 2026-11-24 | Section 14.3.2: three harmful-site services chosen, Google Safe Browsing, VirusTotal, and URLhaus; PhishTank and OpenPhish left out. |
| 2 (design) | 2026-11-24 | Section 14.3.2, layer 3: every link in data that arrives or changes is checked; group sites on the phones, before sending and on arrival, never in Firebase. |
| 2 (design) | 2026-11-24 | Section 14.3: the heading row "Harmful app code" removed from the threat table; what such code could do moved to the text above it; rows renumbered 1 to 14. |
| 2 (design) | 2026-11-24 | Signed updates (threat row 4, hole H7) made open question 3. |
| 2 (design) | 2026-11-24 | New section 14.3.3, reviewing pull requests: automatic tools as required checks, an AI security review in a separate Claude session with our checklist, and the app owner's red flags. Threat row 5 now "Yes". |
| 2 (design) | 2026-11-24 | New section 14.3.4, outside libraries: Socket, OSV-Scanner, and Dependabot; the 4-week waiting rule; the library list and fingerprint check; the allowed address list; few, narrow libraries; the Firebase box, decided in release D. Threat row 6 now "Mostly". |
| 2 (design) | 2026-11-24 | Threat row 7 reworded (man-in-the-middle); signed updates needed as its second layer. Threat row 4 and hole H7: a known gap even with signed updates, because the browser updates the update script itself; open question 3 updated. |
| 2 (design) | 2026-11-24 | Section 14.3: the threat table and the holes table merged into one table of 17 rows, with columns for risk now and once public, whether there is a good solution, and when it is built. Holes H1, H3, H6, and H7 folded into rows 8, 13, and 4; H2, H4, and H5 became rows 15 to 17. References updated. |
| 2 (design) | 2026-11-24 | Section 13.4: rule that tests can never change or harm the app's code or any real data (fake data only, clean browser, read-only App repository, never writing to `trip-db`, Firebase emulator only); the test version explained as a preview, not test code. |
| 2 (design) | 2026-11-24 | Section 13.4: the test rule enforced by a `writing-tests` skill in the App repository and by automatic checks (read-only test workflows, a scan for real addresses, emulator-only Firebase tests). |
| 2 (design) | 2026-11-24 | No published test version: automated phone tests on GitHub (Playwright, simulated Android and iPhone, screenshots), then "Try new versions first" in the real app with an automatic backup, and the app owner marks a version ready for everyone (sections 3.2, 13.2). The test repository becomes private and unpublished; no `projects-rs-test` organization. Threat row 8 removed; `trip-db` holds only trip files, as designed. Rows renumbered 1 to 16. |
| 2 (design) | 2026-11-24 | Section 14.3: the threat row "a fake copy of the app" removed at the app owner's request (a fake app cannot reach the real app's data or Firebase); rows renumbered 1 to 15. |
| 2 (design) | 2026-11-24 | Section 14.3: threats whose risk is low today removed from the threat table at the app owner's request; their protections listed under it in one line each. The table keeps 4 rows: an unlocked phone, data lost on a phone, a former member keeping the key, and a backup holding secrets. |
| 2 (design) | 2026-11-24 | At the app owner's request, everything connected to the removed low-risk threats removed: sections 14.3.2 (checking links), 14.3.3 (reviewing pull requests), and 14.3.4 (outside libraries); open question 3 (signed updates); the Firebase protections table and the list of kept protections in 14.3; and their references and tests in sections 10.2, 12.1, 13.3, and 13.4. The core design of sections 9.3, 9.5, and 10.2 is unchanged. |
| 2 (design) | 2026-11-24 | Restored at the app owner's request, rated Medium: threat rows 1 (running code inside the app, including script links) and 2 (a link to a harmful website), and section 14.3.2 (checking links) with its references in sections 10.2, 12.1, and 13.4. Rows renumbered 1 to 6. |
| 2 (design) | 2026-11-24 | Section 14.3.1 reduced to the phone's inputs and outputs (rules L1 to L9). The analysis-only tables removed: who might attack, data on the phone (covered by section 3.3), and who can learn where the user is (covered by sections 14.2 and 9.5). The lost-phone paragraph moved into threat row 3. |
| 2 (design) | 2026-11-24 | Section 14.3.2, Parts 4 and 5: a harmful link is blocked at once and the user chooses: remove the link, delete the site card, delete the trip (or don't open it), or keep it blocked; group changes are shared, public trips can be reported to the trip owner. "Open anyway" dropped. |
| 2 (design) | 2026-11-24 | Section 13.3: releases C and D swapped at the app owner's request. Group trips are now release C (steps 11 to 13), built after releases A and B; requests, reports, and contributed trips are release D (steps 14 to 16). References updated. |
| 2 (design) | 2026-11-24 | Section 13.3: release A split into parts A1 (map and the trip, about December 1; now with updates and the security policy from step 1), A2 (offline maps, my trips, and local sites, about December 4), and A3 (the trip list, after the trip). Release B targeted for about December 9. Fallback updated. |
| 2 (design) | 2026-11-25 | Coherency review. Trips are shared with other people only inside a group: "Export trip" became "Save trip to phone" (the phone's own storage only, no share menu), the laptop and Barcelona file-passing routes removed (sections 3.4, 4, 13.3). Site card: the stray Share button removed (section 6). Trip files in `trip-db` named by their readable `id`, a same-name file accepted only as an update (section 12.1). Merging needs the app owner's approval through `CODEOWNERS`, with the owner on the bypass list for their own and Claude's pull requests (section 12.3). Out-of-date wording fixed: group messages, three public repositories, `trip-db` "once created" and "planned", the password manager, the test address. Step 0b added: the Haifa and Caesarea test trips. |
| 2 (design) | 2026-11-25 | Section 4: mockups of the main screen, the menu, "My trips" with a trip's actions, and "Add trip". Section 4.2: UI-27, the site card's Share button, removed, as in section 6; a group is started from the menu or a trip's actions. |
| 2 (design) | 2026-11-25 | Section 4: the legend panel, collapsed (one row of chips, scrolling sideways) or dragged up to show every entry, with "Show all" and "Hide all"; new controls UI-12 and UI-13; a fifth mockup; built in step 3. |
| 2 (design) | 2026-11-25 | Section 13.3: a "Pull requests" column splitting each step of releases A and B into 24 small pull requests. |
| 2 (design) | 2026-11-26 | Section 13.7, new: the app is written in TypeScript and compiled by a build step; libraries are copied by the build from their official npm packages; GitHub builds, tests, and publishes after each merge, only once the app owner approves the publish step (option A). Sections 3, 12.2, 12.4, 12.5, 13.2, 14.3 and the repository layout updated to match. |
| 2 (design) | 2026-11-26 | Section 13.7: Leaflet is used only through one gateway module, `src/leaflet.ts`, which checks its presence and version at start-up; moving to Leaflet 2.0 is planned after the Barcelona trip. |
| 2 (design) | 2026-11-27 | Section 13.7: library versions are written only in `package.json`, checked by the build; Dependabot proposes stable updates as pull requests. |
| 2 (design) | 2026-11-27 | Sections 12.2 and 12.3: the owner can add approved members to `CODEOWNERS` in `trip-map`, `trip-map-test` and `trip-db`, who review, approve and merge changes; only the owner publishes, and only the owner controls the GitHub account, the organization and every repository's settings. |
| 2 (design) | 2026-11-27 | Section 13.6: design documents may be split, and every drawing is in a text format (Mermaid, SVG); pull requests hold one predefined feature, stay in sync with the design, are split into concrete commits when larger than 300 to 500 lines, and carry clear messages and full descriptions. Section 12.5: merge commits allowed besides squash merging, so a large pull request's commits can be kept. |
| 2 (design) | 2026-11-27 | Section 13.6: the review flow. Every pull request gets a review guide (skill `preparing-review-guide`), kept in sync during review, harvested into the permanent documents before merging, and archived on the pull request; shared explanations in `docs/reviews/background.md`. |
| 2 (design) | 2026-11-28 | Sections 11.3, 12.2, 12.5, 13.2, 13.7, 14.3: a pull request is merged only when all checks pass and a CODEOWNERS member approves; merging publishes the version automatically to the "Try new versions first" phones, and the owner marks it ready for everyone after real-phone testing; each new app version is a release (tag and GitHub Release with the built app); the version lives in `package.json` and must be raised by a pull request that changes the app. |
| 2 (design) | 2026-11-28 | Section 13.6: branch names. `dev/<first.last>/<descriptive_info>` for a person, `dev/<agent>/<descriptive_info>` for an agent working alone; the branch carries the name of whoever pushes it. |
| 2 (design) | 2026-11-28 | Section 13.6: `CONTRIBUTING.md` holds the setup of a contributor's computer (Git, Node 22, VS Code) and the step-by-step workflow from branch to merge, kept in sync with the build and the rules. |
| 2 (design) | 2026-11-28 | Section 13.6: the review guide is a local file, never committed, built when the pull request is pushed; at merge, nothing is harvested from it into the design documents, and only a short summary is posted on the pull request. |
| 2 (design) | 2026-11-28 | Section 13.6: a change over 500 lines of code waits for the owner's choice: commits, several pull requests, or a longer pull request. Tests fail when the page throws an error the user cannot see. |
| 2 (design) | 2026-11-28 | Section 13.8 (new): performance. Short event handlers, no repeated work on frequent events, battery rules, no heavy logging; every optimization is a design decision written here and in `AGENTS.md`. |
| 2 (design) | 2026-11-28 | Section 13.7: ESLint runs in the build, right after the compiler, and stops it on a type cast or `any`, which the compiler alone allows. |
| 2 (design) | 2026-11-28 | Section 13.7: code style checked by the build: Prettier (120-character lines), ESLint size, naming, type, and safety rules, and a check for the license line and function descriptions; the rules are in `AGENTS.md`, "Code style". |
| 2 (design) | 2026-11-29 | Section 13.9 (new): the site build in nine stages: clean, check our source code, check the libraries, check the app's version, compile, assemble, check the site's references, simulated phone tests, and real-phone tests by testers; each stops on the first failure, and every input is checked before anything is built. The app's version is raised by a command (skill `raising-version`), never typed. Sections 11.3, 13.2 and 13.7 updated: the version is raised by a command, one step per pull request; for now one tester on one phone; the style checks run before the compiler. |
| 2 (design) | 2026-11-30 | Section 13.7: no automatic update changes an API; Dependabot never proposes a major version, and for Leaflet and its types only patches. |
| 2 (design) | 2026-11-30 | Section 13.7: a newer minor or major version of a library is offered to the owner by the agent (skill `adding-libraries`, `npm outdated`), with what it brings and what it breaks; the owner decides; a refused version may be offered again after one week. |
| 2 (design) | 2026-11-30 | Section 14.3: outside code and hijacked accounts: a 14-day wait, the committed lock file installed with `npm ci` and checked by `tools/check-lockfile.ts`, no install scripts, `npm audit signatures`, actions pinned to commit IDs, hand changes to these suspicious; the accepted risk written down. |
| 2 (design) | 2026-11-30 | Sections 13.7 and 13.9: a bundler, esbuild, packs the app and its libraries into `site/js/main.js` and `main.css`; `tsc` only checks types; the version is guaranteed by `package-lock.json` and `npm ci`, checked by `tools/check-lockfile.ts` (stage 3); `tools/libraries.ts`, the copy into `site/vendor/`, the generated versions file, and Leaflet's start-up version check are removed; each library's license is published in `site/licenses/`. Replaces the same day's interim steps: the whole `dist` folder copied, and versions written into `src/generated/versions.ts`. |
| 2 (design) | 2026-11-30 | Sections 13.7 and 13.9.3: library versions for the app are written by stage 3 into `src/generated/versions.ts` from `package.json`; `LEAFLET_VERSION` is no longer typed by hand, and its check is removed. |
| 2 (design) | 2026-11-30 | Section 14.2: map images: the request names the tile server, carries the area and the IP address, and offline maps send none. The four exceptions are explained in the privacy notice under Settings → About (build step 7), not on a screen when location is first used. |
| 2 (design) | 2026-11-30 | Section 13.4: bad-input tests: every function, class, or object that receives outside data is also tested with wrong, unusual, and forbidden inputs, by direct calls in Node (no page), run once; each pull request adds them for its code. |
| 2 (design) | 2026-11-30 | Section 13.7: code style limits raised by the owner: a file at most 500 lines (was 300), a function at most 8 parameters (was 4), blocks nested at most 4 deep (was 3); the limits are listed in `AGENTS.md`, "Code style", and set in `eslint.config.js`. |
| 2 (design) | 2026-11-30 | Section 13.6: sensitive pull requests, by a table of security, privacy, and rights hazards, start their review guide and description with a ⚠️ alert naming each hazard, mark each file's hazard in the change index, and get an independent review by a separate session with the new skill `reviewing-security`; a read-only check on GitHub showing the warning is planned for the next pull request. |
| 2 (design) | 2026-11-30 | Section 13.6: the code and the documents always agree; every change is cross-checked against the code, the design, `ARCHITECTURE.md`, `AGENTS.md`, the skills, `CONTRIBUTING.md`, `README.md`, and any later plan or specification, and the pull request lists the files checked. |
| 2 (design) | 2026-11-30 | Section 14.1: the license notice is in every file we write, not only code: also pages, styles, settings, drawings, documents; not `AUTHORS`, `CODEOWNERS`, `.gitignore`, JSON, `package-lock.json`, or the `LICENSE` files; the icon set keeps its own license. |
| 2 (design) | 2026-11-30 | Section 14.1: "The Trip Map authors" are the people listed in `AUTHORS`; a contributor adds their name in their first pull request; code written with an AI tool is credited to the person who directed and reviewed it. |
| 2 (design) | 2026-11-30 | Section 13.6: a function has a description only when it tells something its name and types do not; the build checks only the license notice (the license line, then the copyright line, any year), and the review asks for a missing description. |
| 2 (design) | 2026-12-01 | Section 13.8: readable code, unless speed or memory need otherwise: one step per line, plain loops instead of `filter`/`map`/`flatMap` chains, conditions split into named values or separate `if`s; the faster form is kept where the plain one would cost time or memory, with a comment saying why. Rules in `AGENTS.md`, "Readable code". Section 13.9: the stage table says what each stage works on (the repository or `site/`). |
| 2 (design) | 2026-12-01 | Section 15: open question 3, keeping a user's data when the phone loses it; an automatic, locked backup to Firebase proposed, not decided. |
| 2 (design) | 2026-12-01 | Section 8.4 reworded for a user who knows neither GitHub nor what an AI toolkit is; "Copy full instructions" for an AI that cannot open web addresses; "Without the app yet". Section 10.1: the toolkit page starts with a part for people. Section 15: open question 4, the AI flow to rethink with real users. |
| 2 (design) | 2026-12-01 | Coherency pass before merging PR #4: 13.6 no longer says the checks warn about a missing function description (the build does not check them); 13.9.7 lists every reference stage 7 follows; 12.2, 12.5, and 13.2 say "Try new versions first" comes in plan PR 3 and the owner's settings were set on 2026-11-28; "compiles" became "builds" where esbuild now packs; libraries are installed with `--save-dev --save-exact`. |
| 2 (design) | 2026-12-01 | Sections 13.9.8 and 14.3: the checks and the publish build run inside Playwright's official image, pinned by digest, with the browsers already installed (installing them took from 46 seconds to over 10 minutes); its version moves with Playwright's. The release zip is packed by the `release` job. |
| 2 (design) | 2026-12-01 | Sections 11.3 and 13.9.4: the version stays when only build and test tools that never reach the phone change (Playwright, ESLint, Prettier, TypeScript, `@types/…`); `tools/check-version.ts` compares only the lines of `package.json` that shape the phone's files (Leaflet's and esbuild's versions, the `bundle` command). Section 13.7: Dependabot proposes no major version of an action either, as the design already said. |
| 2 (design) | 2026-12-01 | Plan PR 2 (step 1): section 3.1, the manifest and the app's own icon, so the phone installs the app full screen with its icon and name; section 14.1, the icon is drawn for Trip Map, under MIT; section 14.3, the browser security policy and the reason for each rule, with `data:` images allowed for Leaflet's blank tiles; sections 13.9.6, 13.9.7, and 13.9.4, the manifest and icons are copied, followed by stage 7, and count as the app. Version 0.2.0. The iPhone picture guide and WhatsApp's "Open in Chrome" note come later. |
| 2 (design) | 2026-12-01 | Section 15: open question 5, the owner's bypass of the `main` ruleset (risk medium): fixed by a second approver in `CODEOWNERS`; until then the bypass is "For pull requests only", checks are waited for, and the owner's account has a passkey. |
| 2 (design) | 2026-12-01 | Section 15: open question 6, the app shares its origin with every Pages site of `projects-rs` (medium now, high once trips and keys are stored); open question 7, library updates are trusted, not read (medium, accepted). Both found in the security walk-through of the build and publish path. |
| 2 (design) | 2026-12-02 | Section 15: open question 6 narrowed to what is left, the group keys stored on the shared origin from release C, to decide before it (the app's own domain); Pages on `trip-map-test` is off, and the rule that only `trip-map` and `trip-db` publish already stands (section 12.5). |
| 2 (design) | 2026-12-02 | plan PR 2, review decisions: section 14.3 gives the owner's three reasons for keeping `data:` images; sections 13.4 and 13.9.7, stage 7 reads the manifest's icons itself (the helper `tools/manifest-icons.ts` merged into `tools/check-references.ts`, owner's decision), and is tested by running it on small fake sites in a temporary folder, the way a build script that runs as soon as it is loaded gets its bad-input tests. |
| 2 (design) | 2026-12-02 | plan PR 2, review decision: section 3.1 lists the four icon PNGs, their sizes and shapes; they are made with any image tool when the icon changes, and `tools/make-icons.ts` with its `npm run icons` script is removed (owner's decision): the icon changes rarely, the tool repeated the file names a third time, and the phone tests already check each PNG's size. |
| 2 (design) | 2026-12-02 | Section 14.3: GitHub's dependency review on every pull request fails a version listed as vulnerable or harmful, and a new library is looked up on deps.dev before the owner approves it; section 15, question 7 updated (Socket considered, not now). |
| 2 (design) | 2026-12-02 | Section 13.3: plan PR 3 added to step 1, "Safer pull requests and reviews": the dependency review and deps.dev above, a security-review agent that runs the `reviewing-security` skill in a fresh context, a check that a pull request changing a sensitive file (section 13.6) starts with the ⚠️ alert, and a pull request template with the sections AGENTS.md requires. The later plan pull requests move up: the updates pull request is now plan PR 4. |
| 2 (design) | 2026-12-02 | Section 13.6: each line of a sensitive pull request's ⚠️ alert also says how and when it is handled (in this pull request before its merge, moved to another one by name, later at a named time, or waiting for the owner), summed up in a "Where each point stands" block, so no point looks dropped (skill `preparing-review-guide`); `docs/reviews/background.md` gains "Reviewing sensitive files", what to check in each kind of sensitive file. |
| 2 (design) | 2026-12-02 | Findings of plan PR 2's independent security review (all low, fixed in plan PR 3): section 14.3, a test holds `index.html`'s policy to this section's table, and framing ("clickjacking") is recorded as not blocked yet, to do before release C; section 13.9.6, the icons are copied one by one; section 13.9.7, stage 7 refuses an SVG that could run code, and an address with a broken %-code, with a clear message. |
| 2 (design) | 2026-12-02 | Section 13.6, built in plan PR 3: the read-only check that a pull request changing a sensitive path starts with the ⚠️ alert (`pr-description.yml`, `tools/check-sensitive.ts`; Dependabot's pull requests are named and left to the dependency review), the pull request template, and the agent `security-reviewer`, which runs the skill `reviewing-security` in a fresh context. |
| 2 (design) | 2026-12-02 | Section 14.1: pictures and fonts only from trusted sources (drawn for Trip Map, Material Design Icons, Google Fonts), named by the author, so the reviewer checks one line instead of judging who owns a picture. |
| 2 (design) | 2026-12-02 | Section 15: open question 8, framing ("clickjacking") not blocked, to fix in release C with the app's own domain and the `frame-ancestors` header (plan PR 2's security review, finding L3). |
| 2 (design) | 2026-12-02 | Findings of plan PR 3's security review, fixed in plan PR 3: the SVG check also catches prefixed tags, character codes, and spaced `javascript:`, and is described as a filter (13.9.7); `css/app.css` copied by name (13.9.6); the alert check runs `main`'s copy of its tool, exempts Dependabot only when it wrote every commit, and the template hides the alert until written (13.6); the safety settings, `CLAUDE.md`, and the security tests are sensitive (13.6); the security reviewer runs no code from the pull request and treats its content as data. |
| 2 (design) | 2026-12-02 | Section 13.8 and `AGENTS.md` "Readable code": collect first, then print and decide once; stop at the first matching rule when that answers the question, collect every match only when a later one adds information (lessons of plan PR 3's review). |
| 2 (design) | 2026-12-02 | Sections 14.2 and 14.3: a phone test fails if the app contacts any place but our site and the map server; CodeQL's default setup, an owner's setting, scans the code and the workflows. |
| 2 (design) | 2026-12-02 | Section 14.3: the checks done by hand, in their own page, `docs/manual-checks.md`, so they are not lost in this document. |
| 2 (design) | 2026-12-03 | Section 9.4: every group scenario with how A + B handles it (twelve rows: different sites, new sites, the same site, removal against change, two removals, offline, offline for days, the same place by search or by hand, phones' clocks, legend entries, leaving), and what still needs proving in release C. |
| 2 (design) | 2026-12-03 | From the security review of plan PR 6: section 10.2, the privacy and security rules read every text in the file, also in fields the format does not know, so nothing hides in an unknown field; section 10, `email` holds plain address characters only, and section 6, the Call and E-mail links carry the number or address only, so a trip cannot add a copy or a text to a mail; section 13.6, Ajv builds code at run time, so the phone may use it only as code built ahead of time, never by loosening the security policy; its standalone code was tried (4.7 KB compressed, none of the forbidden code), so plan PR 7 is expected to use it, compiled by a build stage; section 13.7, a library the phone runs follows the app's limits: no other websites, no downloaded code or data, no data sent without approval (enforced by the security policy), no outside text as HTML, no code built at run time (checked by the agent before offering it). A site's `changed` time stays: public trips are published after the trip, and own and group trips are not readable by others. |
| 2 (design) | 2026-12-03 | Section 13.7: prefer a proven library (well known, official, free, well tested) to writing the same code ourselves; offered to the owner with its size, license, and deps.dev data. AGENTS.md "Libraries" and the skill `adding-libraries` say the same. |
| 2 (design) | 2026-12-03 | Section 13.6, "Everything the app relies on": Ajv, the standard JSON Schema checker (MIT), checks in the tests that the schema and section 10's example trip agree, instead of a hand-written walk; a test tool only. Whether the phone's checker uses it is left to plan PR 7. |
| 2 (design) | 2026-12-03 | No removed notes: with the server's order and the version check, removing a site deletes its entry on the server; Firebase tells every phone, and a late change to a removed site is refused and the member asked. Sections 9.4, 9.5, 10 (the removed-site rule), 10.2 (rule I7), and the link check's choices match; the schema loses `removedSite` and `siteOrRemoved`, the types `RemovedSite`; section 15's question 9 (when notes are cleared) is no longer needed. |
| 2 (design) | 2026-12-03 | Section 9.4, group syncing (options A and B, the owner's decision, after comparing a manager's approval, editing locks, per-detail entries, and automatic merging): the server keeps the one true copy and orders changes by its own clock; each site's entry has a version number, and a save from an older version is refused by the server's rules and the member asked which to keep, so nothing is lost silently. Free (Firebase's rules), about a second, works offline, and the server never reads a site. Section 15, question 9: when removed notes are cleared. |
| 2 (design) | 2026-12-03 | Section 11.1, "When the format changes", replaces "How conversion works" (the owner's decision: automatic conversion cannot be proven in advance): new needs are met with optional fields; a breaking change only when there is no other way, with its conversion tested on the real trips at that time; public trips converted on GitHub in a reviewed pull request; a phone's own trips converted only through a proven step, otherwise the old format becomes obsolete, with a clear message and the ways back. Sections 3 (feature 19), 10.2 (rule I2), and 13.4 match. |
| 2 (design) | 2026-12-03 | Sections 6 and 10: a site's optional `email`, a public place's address, with an E-mail button that opens the mail app; refused on a "Home / accommodation" site (rule P2), like `phone`. |
| 2 (design) | 2026-12-03 | Sections 6 and 10: a site's optional `phone`, a public place's number, with a Call button on the card that opens the phone's dialer (step 4); refused on a "Home / accommodation" site (rule P1; section 14.2's layer 1 says so). The owner's decision: public places' numbers are useful and not private. |
| 2 (design) | 2026-12-04 | Plan PR 7, the trip checker: section 10.2, "How the checker is built" (one plain TypeScript file for the phone and Node; the schema's rules compiled by Ajv and said in plain words; rule I9 reads `icons/icons.json`; S5's allowed characters); section 10, a file nests at most 12 levels; section 10's example uses a fake phone number, `+34 900 000 000` (plan PR 6's security finding 6: the tests read the example, and tests use fake data only); sections 13.6 and 13.9.5, the schema compiled on every build; section 13.3, "Add local trip" split into plan PR 28, and "Download a trip" from `trip-db` added as plan PR 29. |
| 2 (design) | 2026-12-04 | Section 13.7 and `AGENTS.md` "Structure": one source of truth for every shared value (a version, an error code, a limit, a fixed message, an enum), the owner's rule from the review of plan PR 7. |
| 2 (design) | 2026-12-04 | Section 13.7 and `AGENTS.md` "Code style": brackets around each comparison in `&&` and `||` tests, following Google's "Grouping parentheses: recommended" (the owner's rule); the existing code updated, and the review guide skill counts a brackets-only commit like a layout-only one. |
| 2 (design) | 2026-12-04 | Section 10, "Fixed in every format version": nine rules on the trip's shape that the code relies on (top-level `sites` and `legends`, fixed names, any grouping is a legend, entries only in legends, lists stay lists, `name` is plain text, stable unique `id`, fields only added within a major, 12 levels), the owner's rules from the review of plan PR 7. |
| 2 (design) | 2026-12-04 | Section 10.2: the checker's contexts, `own`, `group`, and `public`, so I10 and I11 apply only to public trips and a group trip may keep its apartment; and the check runs on every update that arrives, a new version from the trip list (A3) and every change from another group member (C), before it is applied. The owner's points from the review of plan PR 7. |
| 2 (design) | 2026-12-04 | Section 14.3.2 is the one place for every link rule (the owner's point from the review of plan PR 7, after 10.2's S6 row contradicted layer 3): it gains each rule's level and message, dead links, and the steps to build each part with its tests (part 3a); 10.2's link rows S1–S3, S6 and I13 become one pointer (I13), and its text rules S4, S5 become S1, S2; the code names link problems R1 to R6; plan PR 30 (the phone's harmful-site check, layer 3) is added to step 5; open question 9, Google's privacy relay. |
| 2 (design) | 2026-12-04 | Section 15: open question 10, a test that keeps the checker's rule names in the design, the code, and the tests in agreement. |
| 2 (design) | 2026-12-04 | Section 13.6: marked copies of the documents, the owner's idea from the review of plan PR 7: every changed `.md` file gets a copy next to the review guide, never committed, with new text highlighted and old and removed text struck through; the real documents are never marked, and a test fails if one holds a mark. |
| 2 (design) | 2026-12-04 | Section 13.6: no broken links, the owner's request: a test checks that every link and image in the committed `.md` files points to an existing file, and to an existing heading. |
| 2 (design) | 2026-12-04 | Section 10.2: checking for bad language is no longer a planned rule; it moves to section 15 as open question 11, the owner's request. |
| 2 (design) | 2026-12-04 | Sections 10 and 10.2, from the security review of plan PR 7 (finding M1): no list may be longer than 500 items, checked before the schema, which could freeze the phone on a far longer list; on the phone the checker runs in a background thread, stopped after 10 seconds (built in plan PR 28); the file limit is 0.5 MB. |
| 2 (design) | 2026-12-04 | The dates on which decisions were made, discussed, or changed are removed from the text, at the owner's request; section 13.6 and `AGENTS.md` say to write none, since this version history records them. Dates that are information stay. |
| 2 (design) | 2026-12-03 | Plan PR 6: trip format 3.0 (section 10: legends' `groups` renamed to `entries`, `timezone` moved into `place` with the country code and city, optional `created` and `changed` and no dates of travel (the owner's privacy decision: a trip's dates tell when a home is empty), the limits; section 11.1, history row 3.0; the schema `schema/trip-3.0.json` and the types `src/format/trip.ts`). Section 10.2: the checker's rules, one table by kind (integrity, privacy, security), each with its level and message; dead links and harmful websites on GitHub only; bad language in release D. `published` left out until the trip list needs it. |
| 2 (design) | 2026-12-03 | Section 3.1.2: the install card after install and removal (the owner's test found none): ✕ hides it for 7 days; installing forgets ✕; a browser tab asks Chrome whether the app is installed (the manifest's `related_applications`) and checks again on coming back. Section 14.2: the kept value is a time. Version 0.3.1. |
| 2 (design) | 2026-12-02 | Plan PR 5, install help on Android: sections 3.1.2 and 3.1.3, one install card, the same on every phone, whose button opens Chrome's install window, the ⋮ menu's item otherwise, or, in an app's own browser, "Open in Chrome"; section 14.2, "What the app keeps on the phone": the card's "closed" flag, the first thing kept. Version 0.3.0. |
| 2 (design) | 2026-12-02 | Section 13.3: install help split (owner's decision): on Android, plan PR 5, stays in step 1, before the Barcelona group trip, whose four users are all on Android (an install button where Chrome allows it, the ⋮ menu's item otherwise, and "Open in Chrome" in in-app browsers); on iPhone, the picture guide and "Open in Safari", plan PR 27, in part A3, after the trip. |
| 2 (design) | 2026-12-02 | Section 13.3: plan PR 4 (app updates, "Try new versions first", backup before updating) moved from step 1 to part A3, after the Barcelona group trip: until then nobody else uses the app, and during it only four known users; section 13.9.9 asks for careful merging during the trip. The numbers stay, so nothing else is renumbered. |
| 2 (design) | 2026-12-02 | Section 13.3: plan PR 5 added to step 1, "Install help": the iPhone picture guide and the "Open in Chrome" or "Open in Safari" note for WhatsApp's browser, moved out of plan PR 2 to keep it small (sections 3.1.2, 3.1.3); plan PRs from step 2 on move up by two (step 2 starts at plan PR 6). |
| 2 (design) | 2026-12-04 | Section 13.3: plan PR 29, "Download a trip" from `trip-db`, joins plan PR 28, "Add local trip" (the owner's decision): both put a trip on the phone through the same checker, report, and pins, about 480 lines together. |
| 2 (design) | 2026-12-04 | Section 12.1: `trip-db`'s trips in folders by continent and country code, test trips in `trips/test-trips/`; the registry is `registry.json`, written by hand in plan PR 28 and printed by `tools/trip-db-tools.ts` from plan PR 31, added to section 13.3's step 2 (the owner's decision). |
| 2 (design) | 2026-12-04 | Section 13.3, note 5: plan PR 28's screen follows the mockups (the title, the menu with "Add trip", the "Add trip" card) instead of floating buttons; section 15, question 12: menus and buttons to be defined in detail before step 3 (the owner's decision). |
| 2 (design) | 2026-12-05 | Section 13.3: plan PRs 32 (GUI design: every screen and control, with drawings and screenshots, documents only) and 33 (GUI basics: the shared frame) added before step 3, from the review of plan PR 28 (the owner's decision); section 15, question 12 is answered in plan PR 32; a card slides up and takes at most half the screen, its drag in plan PR 33 (the owner's decision). Sections 8.2 and 10.2: the whole trip is checked whenever a site is added, changed, or removed, and the kept trip whenever the app starts (from the review of plan PR 28, the owner's decision). Section 14.2: the open trip kept in local storage, and its shared exposure (security review of plan PR 28, finding 1). Section 15, question 13: a long trip list, the registry read in parts, decided when the list is split by country and city (the owner's decision). Section 12.1: `trip-db`'s folders by continent, country, and city, each by its full English name from one fixed list, never a code; the trip file keeps the country code (the owner's decision). Section 15, question 14: checking that a trip's coordinates match its country and city. Section 13.3: plan PR 34 added to step 2, the report's "Remove the link" and the kept trip checked through the same report; until then the kept trip opens even with a question, accepted while the app is tested (the owner's decision). Section 14.1: Ajv's helper code and fast-deep-equal, which the phone now runs inside the checker (security review of plan PR 28, finding 3). |
| 2 (design) | 2026-12-07 | Plan PR 32, GUI design: the screens move to a new document, `docs/GUI.md`, built from the list of every flow that needs the screen (48 flows): one tray at the bottom, with a fixed row of five buttons (Trips, Legend, Search, Add, More) and a view above it at three heights; 14 screens, each with its drawing, flows, and controls; the app's own notes as cards over the map. Section 4 keeps a summary and section 4.3; its first-version layout, menu, and mockups (`docs/images/ui-*.svg`) are replaced, and its 4.1 and 4.2 move to GUI.md. New control IDs UI-14 to UI-19, UI-29, UI-35 to UI-39, UI-43, UI-44, UI-46 to UI-62; UI-10 becomes More, UI-12 the tray's handle. Section 15, question 12, answered: a trip added replaces the open one without asking until plan PR 17, and a tap on the trip's title does nothing. |
| 2 (design) | 2026-12-07 | Section 13.3: the target is a trip in March 2027 (the owner's decision; the app was not ready for the Barcelona trip); plan PR 31 (`trip-db`'s folders) moves last in step 2 (the owner's decision). Section 10.1 and plan PR 9: an agent looks up every site's position in OpenStreetMap, never from memory, with 5 decimals, and `tools/check-coordinates.ts` checks a trip's positions, after the Haifa test trip was found 100 to 200 meters off. |
| 2 (design) | 2026-12-07 | Section 13.3: plan PR 27, install help on iPhone, moves from part A3 into step 2, after plan PR 33 (the owner's decision): people on the March 2027 trip may use iPhones. Note 6: the UI parts each step adds are in GUI.md, section 5, instead of a "GUI" column here (the owner's decision). |
| 2 (design) | 2026-12-08 | Plan PR 33, GUI basics: the tray of GUI.md section 2 is built (`src/tray.ts`), replacing plan PR 28's menu button and floating cards; Trips, "Add trip", the trip list, and the report are its first views; Legend, Search, Add, and More are grey, "Coming soon". GUI.md section 5 records how the handle, small height, and the phone's Back button were built; on the map, Back leaves the app without asking, since a web page cannot hold it. |
| 2 (design) | 2026-12-18 | Section 13.3: plan PR 27, install help on iPhone, moves from step 2 to step 7, the field test on both phone types (part A2, note 2; the owner's decision): it waits until an iPhone user can help test it, and is built before the March 2027 trip. Step 2 continues with plan PR 34. |
| 2 (design) | 2026-12-18 | Plan PR 34: a question about a site's link offers "Remove the link" (section 10.2, after rule R6); the trip kept on the phone is checked in full after each update of the app, through the same report, and Close keeps it; at every other start it is only decoded, with no check, since the app keeps only checked trips; the version kept with the trip tells an update (section 10.2, "In the app"; sections 11.3 and 14.2; security review of plan PR 28, finding 2). |
| 2 (design) | 2026-12-18 | Section 13.3 starts with a table of the releases in build order: what each brings, its steps, and when. |
| 2 (design) | 2026-12-18 | Section 15, question 1: the app's name is ZiziTripo (the owner's decision); the trademark check and the rename's own pull request are left. |
| 2 (design) | 2026-12-18 | Section 14.2, "The open trip": checked again after each update of the app, and only read and shown at other starts, as section 10.2 says since plan PR 34; the sentence about a home's place in the kept trip is removed, since the app cannot tell which site is a home. |
| 2 (design) | 2026-12-18 | Sections 10.2 and 14.2: the privacy rules are all in section 10.2, merged with section 14.2's findings table; section 14.2 keeps the policy and the layers. The rules run only for group and public trips. P1 and P2 look for the user's own phone and e-mail, typed in the review before sharing or sending and never kept; P6 and the rounding of a home's position are removed, so P7 and P8 become P6 and P7, and a "Home / accommodation" site may have a phone and e-mail: the icon marks where the user stays, such as a hotel, which is not private (the owner's decisions). |
| 2 (design) | 2026-12-18 | Section 13.3: step 2 is "Trip files and the checker"; the privacy checks (plan PR 8) cover group and public trips only; `tools/check-coordinates.ts` joins plan PR 31; plan PR 9, the trip guide, the trip-author skill, and the example, Barcelona, and test trips, moves to the start of release C (the owner's decisions). |
| 2 (design) | 2026-12-18 | Section 4.1 and step 5: "Far from the trip", a note with "Back to the trip" when "My location" finds every site of the open trip more than 75 km away; the map stays on the user, and the trip stays open (GUI.md flow 49; the owner's decision). |
| 2 (design) | 2026-12-18 | Section 10.1 is now "AI-aided trip generation", not designed yet (the owner's decision): the old "AI toolkit" text and section 8.4, "Create a trip with AI", stay there only as notes until it is designed; sections 8.5 and 8.6 become 8.4 and 8.5. It is built in one step, release E step 17, with the trip guide and the skill (plan PR 9, no longer in release C). "Paste trip" is a trip's text from anywhere, built in step 2 as plan PR 35, between the privacy checks and plan PR 31. Open question 4 is the new design. |
| 2 (design) | 2026-12-18 | "AI-aided trip generation" is section 8.6, the last of section 8, a feature, not part of the trip file format; section 10.1, "Trip files written outside the app", keeps the schema, the icon list, the entry point for AI coding tools, the architecture description, and the rule that positions come from OpenStreetMap. |
| 2 (design) | 2026-12-19 | "Ways to get a trip" (section 3.1): "Paste trip" added; the "AI-aided trip generation" row removed, since an AI's trip arrives as a file or as pasted text (the owner). Open question 4 no longer asks how the trip gets into the app. Section 8.6 points to section 10.1 for the schema. |
| 2 (design) | 2026-12-19 | Section 3, row 15: the user may give a trip to any AI chat or agent, however they choose; its answer comes back as a new local trip, and a public trip never changes this way (the owner). |
| 2 (design) | 2026-12-19 | The privacy checks (section 10.2, plan PR 8) are postponed (the owner's decision): the rules stay in the design as a draft, to be rethought after navigation works (release B), and built in release C, step 11, before any trip is shared. Step 2 no longer holds them. |
| 2 (design) | 2026-12-19 | GUI.md is written in plain sentences (the owner): each action is one sentence, its flow, control ID, and step in brackets at the end; nothing in the design changes. The lone row for flow 11 on screen 5 is back in its place. |
| 2 (design) | 2026-12-19 | Plan PR 31, `trip-db`'s tools (the owner's decisions): folders by region and country only, with the UN's five regions and English names (`tools/countries.ts`); test trips in the trip list until there are real trips; the registry is no longer kept in `trip-db` but written by its publish job, and its check on pull requests judges only the trips they add or change (section 12.1); positions with at least 5 decimals and within 50 m (section 10.1); sending a trip from the app moves to release E, through a pull request opened by a small service (section 8.5); plan PR 36 (`trip-db`) and plan PR 25 (the trip list by place, moved from step 6) join step 2 (section 13.3); ideas for many trips in section 15, question 13; AGENTS.md allows `trip-db`'s publish job. In review (the owner's decisions): positions need at least 5 decimals, enough that a pin shows no drift; publishing `trip-db` only warns about a problem, since each trip was checked and approved at its pull request, and leaves out a trip the app could not open; `check-coordinates.ts` also searches a site's address when its name fails, accepting only the exact building; more sources for the positions of restaurants and shops became section 15, question 16; `trip-db` is private, its trips still published for everyone, and how others contribute is decided in release D (section 12.1). A trip has one country; a journey across several is split into one trip per country, and a territory with its own UN code uses it (section 12.1). A public trip is written in English, for now; its language became section 15, question 17. The automatic check of an update (same `uid`, revision up by one) comes with updates from the app, in release D; until then the owner checks it. A file's name is checked through its trip's `id`, and publishing never stops; the checker's notes are shown, never dropped. Plan PR 37 joins step 2: the skill's place checks as tools that `trip-db`'s check runs (section 13.3). Contributors are advanced users who know GitHub and work with an AI agent and the skill `updating-trips` (glossary, section 12.1). Checking every trip on each pull request was wasted work: the check now reads only the trips a pull request adds or changes, and compares their `id` and `uid` with the registry published on `trip-db`'s website (section 12.1). Taiwan and Kosovo, missing from the UN's list, are added to the country table by hand (section 12.1). Trips broken on purpose leave `trip-db`: they test the checker, so they belong in its unit tests, and are tried on the phone by pasting (section 12.1). Section 10.1: lasting places (museums, landmarks, stations) may take their position from Wikidata too, checked against OpenStreetMap; changing places (restaurants, bars, shops) only from OpenStreetMap, by name or street address (the owner). Section 13.8: split only when it helps the reader: a new function only for reuse or a size limit, a new file only for use by different files or past 500 lines, and a function that only hands over is merged, for new code, and for existing code when the owner asks (the owner); the checker's security rules (links R2 to R6, texts S1 and S2) move from `check-safety.ts` into their own section of `check-trip.ts`, unchanged. The maintainer app, the maintainers' tool for public trips, gets its own section, to be designed in release E (section 12.6; section 15, question 18). Only the `uid` identifies a trip: every public trip has one, a changed trip keeps it, and two trips in different folders may share an `id` (section 12.1). Public trips stay on GitHub; Firebase serves only group trips. Only maintainers change public trips; the app sends nothing to them: goals 8 and 9 rewritten, section 8.5 rewritten, update and new trip requests, `requests.json`, "My requests", and trip updates removed; a public trip is a starting point, and a newer version is downloaded again (sections 3.1, 3.4). "Contributor" of trips becomes "maintainer". Release D keeps only the reports (step 14); plan PR 37 moves to release E with the maintainer app; releases E and F become steps 15 and 16 (section 13.3). Publishing updates the published registry with only the trips the merge added or changed, instead of reading every trip again; a published registry that cannot be read is replaced by one built from every trip; publishing no longer checks the trips again (section 12.1). |
| 2 (design) | 2026-12-19 | Plan PR 25, the trip list by place: "By place" (region, then country, then trips) and "All trips" (UI-65); only places with trips, the test trips as their own group, the place's path as the title; the registry's `region` and `countryName` read by `src/download-trip.ts`. |
| 2 (design) | 2026-12-25 | Section 12.1, after the security review of the `trip-db` workflows: publishing copies only `.json` trip files and stops at a link or any other file; the registry is updated from the last publish that worked, whose commit is published too; the tools' commit must be on `trip-map`'s main; the downloaded registry is trusted as our own. Section 13.3: step 4b, the CI documentation and DESIGN.md split into chapters, after step 4 (the owner). |
| 2 (design) | 2026-12-25 | Plan PR 10 (step 3): pins show their site's icon in white on their groups' colors in the trip's first legend, split into up to three slices with "+N" for more, grey for no group (section 5.1); the build publishes the icons without their dark circle, with their license (sections 5.4, 13.9.6). Its security review: the icons in `site/icons/` are checked for code like every other SVG (13.9.7); the full Apache-2.0 text is published with them, each published icon says it was changed, and an icon's id must have a file name's safe form (13.9.6). |
| 2 (design) | 2026-12-25 | Plan PR 11 (step 3): the Legend view and the chips (GUI.md, screens 1 and 6, flows 17 to 19). A trip opens with its first legend active and every group shown; switching legend shows all its groups again; the active legend and its hidden groups are kept on the phone for the open trip, so it opens again the same way (section 14.2); "Other" is the last chip, there only when some sites are in no group; the chips show only in the closed tray; pulling the tray up reopens the last view used. |
| 2 (design) | 2026-12-27 | Step 3b: the phone shows the name ZiziTripo (page title, manifest, install card, messages; sections 3 and 15, question 1); the address, repository, storage names, and copyright holder keep "Trip Map". |
| 2 (design) | 2026-12-27 | Step 3b: the app's name always shows in the trip's title, and a start screen shows it on a globe (docs/GUI.md, section 2); section 14.1 lists the globe, drawn for the app. |
| 2 (design) | 2026-12-27 | Section 13.3: step 4b becomes step 3b, cleanup and project documents, before step 4 (the owner's decision), with the name on the phone, the fixes from reviews, and the split with the CI documentation in one pull request. Section 14.2: a list of more than 1000 hidden ids is refused. |
| 2 (design) | 2026-12-27 | The start screen stays 3 seconds, unless a tap ends it: on the phone the map was drawn so fast that it was never seen (the owner's decision; docs/GUI.md, section 2). |
| 2 (design) | 2026-12-27 | Section 15, question 6: the app also stores the legend chosen for the open trip (plan PR 11); from its security review, a planted list of hidden groups longer than 1000 ids is refused. |
