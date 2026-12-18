<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Trip Map — Screens and flows

How the user reaches every part of the app on a phone: the frame shared by every screen, each screen with its drawing, the flows that start there, and its controls. Part of the design: [DESIGN.md](DESIGN.md) section 4 points here. What a part shows is described with the part itself: pins and legends in DESIGN.md section 5, the site card in section 6, the navigation panel in section 7.1. Big screens are in DESIGN.md section 4.3.

**Built in rounds.** Every screen here is a first version, to be improved in several rounds. Each round is tried on real phones (DESIGN.md section 13.2), Android and iPhone; the app owner's feedback leads to the next one, and this document is updated when a screen is settled. Before a round, Claude can draw the screens as mockups to compare choices without building them.

**How it was made.** First the list of every flow that needs the screen (section 4), then the screens those flows need (section 3), then the frame they share (section 2). The drawings are mockups of this design, drawn with the Haifa test trip, not screenshots; their icons are placeholders until the icon set (DESIGN.md section 5.4).

## 1. Contents

1. Contents
2. The frame: the map and the tray
3. The screens, one by one
4. Every flow, and its screen
5. Built in stages, without makeovers

## 2. The frame: the map and the tray

The map fills the screen. One **tray** at the bottom holds everything else, so the user always looks in one place, within reach of the thumb.

<img alt="The frame: the trip's title, the map, My location, and the tray with its handle, view, and button row" src="images/gui-00-frame.svg" width="540">

**The tray's rules:**

| Rule | What it means |
| --- | --- |
| Two parts | The **button row** (Trips, Legend, Search, Add, More) never changes; only the pressed button turns blue. The **view** above it changes with the pressed button |
| Three heights | **Small:** the chips only (screen 1). **Half:** a short view, with the map in sight above it (My trips, Legend, Add). **Almost full:** a long list (Search, More). The handle drags it between them |
| One view at a time | Pressing another button switches the view; it does not close the tray |
| Steps inside a view | Each step replaces the view (Trips → Add trip → Trip list), with ‹ and its path at the top |
| Closing | Back, ‹ on a view's first step, pressing the same button again, or a tap on the map, closes one step at a time; on the map, with nothing open, Back leaves the app, as in any web page |
| A card hides the button row | When a pin is tapped (screens 8 to 11), the card gets the whole tray, as in other map apps; closing it brings the row back |
| The app's notes are not buttons | What the app starts itself (updates, install, errors) is a short card over the map (screen 14), never in the tray |
| Nothing hides a pin for long | The map moves so a tapped pin stays above the tray; a half-height view leaves the map in sight |
| At most 5 main buttons | What is used less often goes under More |

```mermaid
flowchart LR
  Map["1. The map"] -->|Trips| Trips["2. My trips"]
  Trips -->|"+ Add trip"| AddTrip["3. Add trip"]
  AddTrip -->|Trip list| List["4. Trip list"]
  List --> Report["5. The report"]
  AddTrip -->|"file, paste"| Report
  Map -->|Legend| Legend["6. Legend"]
  Map -->|Search| Search["7. Search"]
  Map -->|"tap a pin"| Card["8. Site card"]
  Search -->|"a trip site"| Card
  Search -->|"another place"| Place["9. Place card"]
  Card -->|Navigate| Nav["10. Navigate"]
  Place -->|Navigate| Nav
  Nav -->|"no connection"| Arrow["11. Arrow and distance"]
  Map -->|Add| Add["12. Add"]
  Add -->|Add trip| AddTrip
  Map -->|More| More["13. More"]
  App(("the app")) -.-> Note["14. A note"]
```

**Controls of the frame:**

| ID | Control | Action | What happens |
| --- | --- | --- | --- |
| UI-01 | Trip title (top) | — | Shows the open trip's name; a tap does nothing (section 5) |
| UI-06 | Map | Drag, pinch | Moves and zooms the map. Without a connection, the offline map is used in the trip's area (DESIGN.md section 7.4) |
| UI-07 | Map | Long press | Starts "Add site" at that point (DESIGN.md section 8.2) |
| UI-08 | My location (◎) | Tap | The first time, the phone asks for location permission. Then the map centers on the blue dot. A second tap keeps the map following the user while walking. It sits just above the tray |
| UI-11 | Phone's Back button or gesture | Back | Closes one step: a view's step, the view, the card. On the map, with nothing open, leaves the app |
| UI-12 | The tray's handle | Drag, or tap | Moves the tray between its three heights: a tap goes to the next one (small → half → full → small); a drag moves the tray with the finger, and when it lifts, to the nearest height. Pulled up from small, it reopens the last view used, or Trips when there is none; down to small, it closes the view |
| UI-14 | Trips | Tap | Screen 2 |
| UI-15 | Legend | Tap | Screen 6 |
| UI-09 | Search | Tap | Screen 7 |
| UI-16 | Add | Tap | Screen 12 |
| UI-10 | More | Tap | Screen 13. Grey, "Coming soon", until step 5a (section 5) |
| UI-17 | ‹ (a view's top) | Tap | One step back, as Back |

Every control has an ID. The architecture description ([ARCHITECTURE.md](ARCHITECTURE.md)) names, for each ID, the code that handles it, and each automated test names the IDs it checks. A new control gets a new ID here first; an ID is never reused (UI-27, the site card's old Share button, stays unused).

## 3. The screens, one by one

The flow numbers (#) are those of section 4. "Step" is the build step of DESIGN.md section 13.3.

### Screen 1. The map, tray closed

<img alt="The map with the tray closed" src="images/gui-01-closed.svg" width="300">

The trip on the map, the chips of the active legend, and the button row. The chips are one row that scrolls sideways; the last chip is always cut at the edge, under a light fade, so the user sees there are more. With many entries, Legend (screen 6) lists them all.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 15 | See the trip on the map | — | — | The pins of the open trip | 2 |
| 16 | My location | UI-08 | Tap | As in section 2 | 1 |
| 18 | Show or hide entries | UI-03 | Tap a chip | Shows or hides that entry's sites. A hidden entry's chip is greyed out. A site stays visible while any of its entries in the active legend is shown | 3 |
| 18 | Show only one entry | UI-04 | Long press a chip | "Show only this entry"; a second long press shows all again | 3 |
| 20 | Open a site | UI-05 | Tap a pin | Screen 8, and the map moves so the pin is not hidden by the card | 4 |
| 31 | Add a site here | UI-07 | Long press the map | The site form at that point | 5 |

**With no trip on the phone:** no chips; Trips opens by itself on "Add trip" (screen 3).

### Screen 2. Trips: My trips

<img alt="My trips" src="images/gui-02-trips.svg" width="300">

A phone can hold several trips (DESIGN.md section 1, goal 5); the app shows one at a time. This view lists them, the one on screen marked.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 28 | Switch trips | UI-30 | Tap a trip | Switches to it; if navigation is running, asks first whether to stop it | 5 |
| 29 | A trip's actions | UI-31 | Tap ⋮, or long press a trip | Update, offline map, start a group, make a copy, save to phone, remove from this phone | 5 |
| 30 | Remove a trip | UI-31 | ⋮ → Remove from this phone | Asks first; if the trip has local changes not sent, warns and offers a backup (DESIGN.md section 3.3) | 5 |
| 7–9, 12 | Add a trip | UI-32 | Tap "+ Add trip" | Screen 3 | 2 |

Each trip in the list shows:

| Item | Example | Notes |
| --- | --- | --- |
| Title and subtitle | Barcelona, 6 days | |
| Where it came from | "Trip list", "Local", or "Group: Barcelona" | All trips in the trip list are public. A local trip is not (yet) in the trip list. A group trip also shows its group |
| Published version date | "Published 2026-11-21" | For a trip from the trip list: the date of its last approved change in the Trips repository, or of its first publication if never changed. Not shown for a local trip |
| Last local change | "Your changes: 2026-12-11, 6 not sent" | The date of the user's last change on this phone, and how many local changes are not yet sent. Not shown when there are none |
| Update available | "Update available" | A newer approved version exists in the trip list (DESIGN.md section 3.1) |
| Offline map | "Offline map: 38 MB" | When the trip's offline map is downloaded (DESIGN.md section 7.4) |

How the list behaves:

- The list is ordered by last use, the most recent first, and the app opens with the trip used last.
- Each trip remembers its own view: the active legend, which entries are switched on, and the map position. Returning to a trip shows it as the user left it.
- Local changes belong to the trip they were made on; they do not appear on other trips.
- Adding a trip already on the phone, recognized by its `uid` (DESIGN.md section 10): from the trip list, the app switches to it, and it is not added twice; from a file, the app asks "Replace your copy, keep both, or cancel?" (screen 5).
- **"Make a copy"** adds a new local trip with the same content and a new `uid`, independent of the original, for example to have one's own version, or to use for a group (DESIGN.md section 9.2). The copy gets no updates from the trip list.

**With no trip on the phone:** the list is empty and says so, above "+ Add trip".

### Screen 3. Trips → Add trip

<img alt="Add trip" src="images/gui-03-add-trip.svg" width="300">

Every way to get a trip (DESIGN.md section 3.1, "Ways to get a trip"; section 3.4). Reached from Trips ("+ Add trip") or from Add.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 8, 9 | Download from the trip list | UI-50 | Tap "Trip list" | Screen 4 | 2 (a flat list), 6 |
| 7 | Add local trip | UI-51 | Tap "Add local trip" | The phone's file picker, then screen 5 | 2 |
| 12 | Start a new trip | UI-52 | Tap "Start a new trip" | A form: name and place | 6 |
| 13 | Paste trip | UI-53 | Tap "Paste trip" | A box to paste a trip's text from anywhere, a message, a note, or an AI chat; then screen 5 | 2 (plan PR 35) |

A choice whose step is not built yet is shown grey.

### Screen 4. The trip list: continent, country, city, trip

<img alt="The trip list" src="images/gui-04-trip-list.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 9 | Choose a trip | UI-54 | Tap a row | The next level (continent → country → city → trip); a trip is downloaded and checked: screen 5 | 6 |

Each level shows how many trips it holds; the path at the top shows where the user is, and ‹ goes one level up. Until step 6, the list is flat: every trip, with its city (plan PR 28). A long list is DESIGN.md section 15, question 13.

### Screen 5. The checker's report

<img alt="The checker's report" src="images/gui-05-report.svg" width="300">

Every trip that arrives (a file, the trip list, a paste, a group) is checked first (DESIGN.md section 10.2). A trip with no findings opens at once; otherwise this view shows them in plain words. The trip kept on the phone is checked again after each update of the app, since a new version may have new rules; Close keeps it on the phone, and its notes are not shown again. At every other start there is no check: the app kept only a checked trip, so it only reads it and shows it.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 10 | A problem | UI-62 | Tap Close | The trip is not opened; the view lists what is wrong, with Close only | 2 |
| 10 | A question (level Ask), no problems | UI-55 | Tap "Remove the link" | The trip opens without that link, and is kept without it; shown when every question is about a site's link | 2 (plan PR 34) |
| 10 | A question (level Ask), no problems | UI-56 | Tap "Open anyway" | The trip opens as it is, the link kept | 2 |

**"Open anyway" never appears while a problem remains:** a problem always stops the trip, whatever questions it also has. The drawing shows the case of one question and no problems.
| 11 | The same trip already on the phone | UI-57 | Replace · Keep both · Cancel | DESIGN.md section 3.4 | 5 |

### Screen 6. Legend

<img alt="Legend" src="images/gui-06-legend.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 17 | Switch legend | UI-02 | Tap a legend in the top row | Its entries replace the list and the chips, and every pin is redrawn in its colors (DESIGN.md section 5.1) | 3 |
| 19 | An entry on or off | UI-18 | Tap the switch | As a chip (UI-03) | 3 |
| 19 | All entries | UI-13 | Tap "Show all" or "Hide all" | Every entry of the active legend on, or off | 3 |

Each entry shows its color, name, and number of sites. The map stays in sight above the view, so the pins change as entries are switched.

### Screen 7. Search

<img alt="Search" src="images/gui-07-search.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 23 | Search the trip | UI-19 | Type | The trip's own sites that match, with their distance, filtered as the user types; they are on the phone, so nothing is sent | 5 |
| 23 | Search other places | UI-61 | Tap Search | One question to OpenStreetMap's search service, with the words typed; its places appear under the trip's sites, with "Search by OpenStreetMap" (DESIGN.md section 8.4) | 5 |
| 20 | A site of the trip | UI-58 | Tap it | The map moves to it, and screen 8 opens | 5 |
| 23 | Another place | UI-59 | Tap it | The map moves to it, and screen 9 opens | 5 |

**OpenStreetMap is never asked on every letter,** only on a tap on Search: its free service allows no search-as-you-type, and an app that breaks its rules can be blocked for all its users (DESIGN.md section 8.4). Partial words are fine ("bahai cent"). **No list of past searches is kept:** it would be new data on the phone that can show where the user stays (DESIGN.md section 14.2).

### Screen 8. Site card

<img alt="Site card" src="images/gui-08-site-card.svg" width="300">

What the card shows is DESIGN.md section 6. It takes the whole tray: the button row hides until the card closes.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 20 | Close | UI-20 | Swipe down | Closes the card | 4 |
| 20 | The full card | UI-21 | Swipe up | Weekly hours, all legend entries, the whole description | 4 |
| 21 | Copy | UI-22 | Long press any text | The phone's own text selection, to copy all or part (DESIGN.md section 6.1) | 4 |
| 21 | Copy | UI-36 | Tap Copy | Copies the name and the address | 4 |
| 24 | Navigate | UI-29 | Tap Navigate | Screen 10 | 4 |
| 24 | Navigate | UI-23 | Tap the address | Screen 10 | 4 |
| 22 | Website | UI-24 | Tap | Opens the page in the phone's browser | 4 |
| 22 | Website | UI-25 | Long press | The phone's own link menu: copy, open | 4 |
| 22 | Call, e-mail | UI-35 | Tap Call or E-mail | The phone's dialer or mail app (public places only, DESIGN.md section 6) | 4 |
| 18 | A legend entry | UI-26 | Tap its label | Switches to that legend and shows only that entry (as UI-04) | 4 |
| 31 | Edit | UI-28 | Tap Edit (own sites only) | The site form (DESIGN.md section 8.2) | 5 |

### Screen 9. Place card: a place not in the trip

<img alt="Place card" src="images/gui-09-place-card.svg" width="300">

A place found by Search that is not one of the trip's sites. It marks the place with a grey pin.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 24 | Navigate | UI-29 | Tap Navigate | Screen 10 | 5 |
| 31 | Add it to the trip | UI-37 | Tap "Add to trip" | The site form, filled from OpenStreetMap (DESIGN.md section 8.4) | 5 |
| 21 | Copy | UI-36 | Tap Copy | Copies the name and the address | 5 |

### Screen 10. Navigate

<img alt="Navigate" src="images/gui-10-navigate.svg" width="300">

The navigation panel (DESIGN.md section 7.1), from a site card or a place card.

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 24–27 | Open | UI-40 | — | The walking distance and time, and two choices of equal size | 4 |
| 26, 27 | In this app | UI-41 | Tap | In-app navigation (DESIGN.md section 7.2); without a connection, screen 11 | B; 5a offline |
| 24 | In another app | UI-42 | Tap | Opens Google Maps or Apple Maps with the place as the destination | 4 |

Until release B, "In this app" works only without a connection (screen 11); with one, it is grey.

### Screen 11. Direction and distance, offline

<img alt="Direction and distance" src="images/gui-11-offline-arrow.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 25 | Walk by the arrow | — | — | An arrow toward the place, and the distance, updated as the user walks (DESIGN.md section 7.4) | 5a |
| 25 | Stop | UI-43 | Tap Stop | Back to the card | 5a |

### Screen 12. Add

<img alt="Add" src="images/gui-12-add.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 31 | Add site | UI-44 | Tap | The site form: here, or search a place (DESIGN.md section 8.2) | 5 |
| 7–9, 12 | Add trip | UI-32 | Tap | Screen 3 | 2 |
| 32 | Add legend entry | UI-46 | Tap | A form: a local legend entry (DESIGN.md section 8.3) | 5 |
| 13 | Paste trip | UI-53 | Tap | As on screen 3 | 2 (plan PR 35) |

### Screen 13. More

<img alt="More" src="images/gui-13-more.svg" width="300">

| # | Flow | ID | Action | What happens | Step |
| --- | --- | --- | --- | --- | --- |
| 34 | Offline map | UI-33 | Tap | An adjustable rectangle around the trip's sites, with its size live ("12.4 km² · 38 MB", at most 150 MB) and "Best on Wi-Fi". **Download** fetches it, with a progress bar and **Cancel**; it continues if the user goes back to the map, and the trip shows "Offline map ready". If 2 areas are already stored, asks first which to delete. If no region covers the area, offers to request one (DESIGN.md section 7.4) | 5a |
| 33 | Save trip to phone | UI-47 | Tap | The trip only, or with my local sites; the warning; the phone's save (DESIGN.md sections 3.3, 3.4) | 5 |
| 42–45 | Group | UI-48 | Tap | Start a group, invite, share my location, leave (DESIGN.md section 9) | C |
| 46, 47 | My requests | UI-49 | Tap | The requests sent from this phone and their results; asking to add my changes or my trip (DESIGN.md section 8.5) | D |
| 39 | Send feedback | UI-38 | Tap | DESIGN.md section 13.5 | 5a |
| 40 | Settings and About | UI-39 | Tap | Settings, the notices list, and the privacy notice (DESIGN.md sections 14.1, 14.2) | 5a |
| 35 | Offline maps | UI-34 | Settings → Offline maps | The 2 slots, each with its trip, size in km² and MB, and date. Tapping one shows its area on the map. **Change area** reopens UI-33 for that trip; **Delete** frees the slot after asking. An area with a newer version shows **Update** (asked first, DESIGN.md section 3.1) | 5a |

An item whose step is not built yet is not shown; Request items are not shown for a group trip.

### Screen 14. A note from the app

<img alt="A note from the app" src="images/gui-14-note.svg" width="300">

What the app starts itself: a short card over the map, under the title, with at most two buttons. It never hides the tray.

| # | Flow | When | Buttons | Step |
| --- | --- | --- | --- | --- |
| 1 | Opened inside WhatsApp's browser | At start | "Open in Chrome" or "Open in Safari" (DESIGN.md section 3.1.2) | 1 (Android), 7 (iPhone, plan PR 27) |
| 2 | Install on Android | At start, not installed | The install card, Close hides it for 7 days (DESIGN.md section 3.1.3) | 1 |
| 3 | Install on iPhone | At start, not installed | A picture guide | 7 (plan PR 27) |
| 4 | Welcome | The first trip opened | Tap a pin for details, a chip to filter, the buttons for more | 2–4 |
| 5 | Data wiped | At start, nothing found | The recovery screen, Restore (DESIGN.md section 3.3) | 5 |
| 6 | No connection | A download fails | A short message; the trips on the phone still open | 2, 5a |
| 36 | Trip update | At start, a newer version | What changed; Update / Not now (UI-60) | 6 |
| 37 | App update | At start, a new version | What is new; Update / Not now (UI-60) | plan PR 4 |
| 49 | Far from the trip | "My location" is tapped, and every site of the open trip is more than 75 km away | "Your trip is far from here", with "Back to the trip"; the map stays on the user, and the trip stays open | 5 |
| 38 | Harmful link | A link is tapped | The link is not opened; the choices of DESIGN.md section 14.3.2, Part 4 | 5 |

## 4. Every flow, and its screen

Every flow that needs the screen, in one table, with the screen where it starts. ✅ built, ◐ partly, ⬜ not yet.

| # | Flow | Screen | Step | State |
| --- | --- | --- | --- | --- |
| | **Getting started** | | | |
| 1 | Open the app from a WhatsApp link | 14 | 1, 7 (plan PR 27) | ◐ Android |
| 2 | Install on Android | 14 | 1 | ✅ |
| 3 | Install on iPhone | 14 | 7 (plan PR 27) | ⬜ |
| 4 | First use: the welcome note | 14 | 2–4 | ⬜ |
| 5 | Data wiped: recovery | 14 | 5 | ⬜ |
| 6 | No connection | 14 | 2, 5a | ◐ |
| | **Getting a trip** | | | |
| 7 | Add local trip, from a file | 3 | 2 | ✅ |
| 8 | Download from `trip-db` | 3, 4 | 2 | ✅ flat list |
| 9 | The trip list by continent, country, and city | 4 | 6 | ⬜ |
| 10 | The checker's report, and its questions | 5 | 2 | ✅ |
| 11 | The same trip already on the phone | 5 | 5 | ⬜ |
| 12 | Start a new trip | 3 | 6 | ⬜ |
| 13 | Paste a trip | 3, 12 | 2 (plan PR 35) | ⬜ |
| 14 | AI-aided trip generation: not designed yet (DESIGN.md section 8.6) | — | E | ⬜ |
| | **Viewing a trip** | | | |
| 15 | See the trip on the map | 1 | 2 | ✅ simple pins |
| 16 | My location, follow me | 1 | 1 | ✅ |
| 49 | Far from the trip: My location finds every site of the open trip more than 75 km away | 14 | 5 | ⬜ |
| 17 | Switch legend | 6 | 3 | ⬜ |
| 18 | Show or hide entries | 1, 6 | 3 | ⬜ |
| 19 | Every entry of a legend | 6 | 3 | ⬜ |
| 20 | The site card | 1, 7 → 8 | 4 | ⬜ |
| 21 | Copy from a card | 8, 9 | 4 | ⬜ |
| 22 | Website, call, or e-mail a place | 8 | 4 | ⬜ |
| 23 | Search | 7 → 9 | 5 | ⬜ |
| | **Navigation** | | | |
| 24 | Navigate in another app | 8, 9 → 10 | 4 | ⬜ |
| 25 | Direction and distance offline | 10 → 11 | 5a | ⬜ |
| 26 | A walking route in the app | 10 | B | ⬜ |
| 27 | Turn by turn, with voice | 10 | B | ⬜ (not drawn yet) |
| | **Several trips, and changes** | | | |
| 28 | Switch trips | 2 | 5 | ⬜ |
| 29 | A trip's actions | 2 | 5 | ⬜ |
| 30 | Remove a trip | 2 | 5 | ⬜ |
| 31 | Add or edit a site | 1, 8, 9, 12 | 5 | ⬜ |
| 32 | Local legend entries | 12 | 5 | ⬜ |
| 33 | Save the trip to the phone, backup, restore | 13 | 5 | ⬜ |
| 34 | Download an offline map | 13 | 5a | ⬜ |
| 35 | Manage offline maps | 13 | 5a | ⬜ |
| | **Updates, feedback, settings** | | | |
| 36 | A trip update offered | 14 | 6 | ⬜ |
| 37 | An app update offered | 14 | plan PR 4 | ⬜ |
| 38 | A harmful link blocked | 14 | 5 | ⬜ |
| 39 | Send feedback | 13 | 5a | ⬜ |
| 40 | Settings and About | 13 | 5a | ⬜ |
| 41 | The Back button | every screen (section 2) | 2–4 | ⬜ |
| | **Groups and requests (outline only)** | | | |
| 42 | Start a group | 13, 2 | C | ⬜ |
| 43 | Invite and join | 13 | C | ⬜ (not drawn yet) |
| 44 | Share my location | 13 | C | ⬜ (not drawn yet) |
| 45 | Leave a group | 13 | C | ⬜ |
| 46 | Ask to add my changes, or my trip | 13 | D | ⬜ |
| 47 | My requests | 13 | D | ⬜ |
| 48 | The big-screen layout | DESIGN.md section 4.3 | F | ⬜ (not drawn yet) |

Releases C to F are in outline only: they will change before they are built, and their screens are drawn when they start.

## 5. Built in stages, without makeovers

Plan PR 33 (GUI basics) built the tray of section 2. It replaced plan PR 28's first form of the frame: a menu button (UI-10) with one item, "Add trip", and cards floating over the map.

**The frame is built once, in its final look; each step adds only its own view** (the owner's decision). Plan PR 33 builds the whole frame: the tray, the handle and its three heights, Back, the steps inside a view, and all five buttons in their final places. From then on, a feature's pull request adds its view into the frame and never changes the frame itself, so the screen grows with the features without being redone. Reason: a makeover at every step would make the user relearn the screen, and each pull request redo work already reviewed.

**A button whose step is not built yet is grey, in its place** (the owner's decision). A tap on it shows a short note, "Coming soon". Reason: the buttons never move, so the finger learns where each one is from the first day; hiding them instead would move the others each time one is added.

| Step | The frame gains | The buttons that work |
| --- | --- | --- |
| 2 (plan PR 33) | The whole frame, in its final look; Trips with "Add trip" (Trip list, Add local trip) and the checker's report | Trips |
| 3 | The Legend view; the chips in the closed tray | Trips, Legend |
| 4 | The site card and Navigate, in the tray | Trips, Legend |
| 5 | The Search and Add views; My trips as a full list; the place card | Trips, Legend, Search, Add |
| 5a | The More view: offline map, feedback, settings | All five |

**A trip added while another is open replaces it, without asking** (the owner's decision), until "My trips" (plan PR 17), while the phone holds one trip. From plan PR 17, an added trip joins the others and nothing is replaced.

**The trip's title only shows the open trip's name; a tap on it does nothing** (the owner's decision). Trips is opened by its button only. Reason: one way to each view keeps the screen simple.

**How plan PR 33 built the frame,** where this document left the detail open:

- **The handle:** the sheet follows the finger while it drags the handle, as in Google Maps, and when it lifts, slides to the nearest height (the owner's decision). It moves at most once per screen frame, with `transform` only (DESIGN.md section 13.8).
- **Small height** shows only the handle until step 3 adds the chips. Pulling a closed tray up reopens the last view used, or Trips when there is none (the owner's decision). Until step 3, Trips is the only view built, so plan PR 33 always opens Trips; the pull request that builds Legend adds the memory of the last view.
- **The phone's Back button:** the tray keeps one entry in the browser's history while it is open, so Back closes one step (`docs/reviews/background.md`, section 4). After the tray is closed by a tap, that entry stays, so the next Back press does nothing visible.
- **Back on the map** leaves the app without asking: a web page cannot hold the phone's Back button when nothing of its own is open; the browser leaves the page, or closes the installed app, without asking it.
- **OpenStreetMap's credit,** which its license requires on the map (DESIGN.md section 14.1), stays just above the tray at every height, like My location; at full height, the install card waits until the tray comes down, since the credit is then where the card is.
- **The report** keeps its Close button (UI-62) and has no ‹: its heading is the checker's own sentence.
- **Add trip** shows "Paste trip" grey, as screen 3 draws it, until plan PR 35 builds it: a trip's text from anywhere, a message, a note, or an AI chat. AI-aided trip generation (DESIGN.md section 8.6, flow 14) is not designed yet, so it has no place on the screens.

Open, for the owner:

1. **Phone screenshots:** DESIGN.md section 13.3, note 6, asks for a phone screenshot of every screen. Screens 1 to 5 are built by plan PR 33; the others get theirs when they are built, in the pull request that builds them.
