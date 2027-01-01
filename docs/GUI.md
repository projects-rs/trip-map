<!--
SPDX-License-Identifier: MIT
Copyright (c) 2026 The Trip Map authors
-->
# Trip Map — Screens and flows

How the user reaches every part of the app on a phone: the frame shared by every screen, then each screen with its drawing and what the user can do there. Part of the design: [DESIGN.md](DESIGN.md) section 4 points here. What a part shows is described with the part itself: pins and legends in DESIGN.md section 5, the site card in section 6, the navigation panel in section 7.1. Big screens are in DESIGN.md section 4.3.

**Built in rounds.** Every screen here is a first version, to be improved in several rounds. Each round is tried on real phones (DESIGN.md section 13.2), Android and iPhone; the app owner's feedback leads to the next one, and this document is updated when a screen is settled. Before a round, Claude can draw the screens as mockups to compare choices without building them.

**How it was made.** First the list of every flow that needs the screen (section 4), then the screens those flows need (section 3), then the frame they share (section 2). The drawings are mockups of this design, drawn with the Haifa test trip, not screenshots; their icons are placeholders until the icon set (DESIGN.md section 5.4).

**How to read it.** Each action is one plain sentence. The codes come last, in brackets: the flow's number (its list is section 4), the control's ID (`UI-…`), and when it is built: a step of DESIGN.md section 13.3, or a release (B to F).

## 1. Contents

1. Contents
2. The frame: the map and the tray
3. The screens, one by one
4. Every flow, and its screen
5. Built in stages, without makeovers

## 2. The frame: the map and the tray

The map fills the screen. One **tray** at the bottom holds everything else, so the user always looks in one place, within reach of the thumb.

<img alt="The frame: the trip's title, the map, My location, and the tray with its handle, view, and button row" src="images/gui-00-frame.svg" width="540">

**How the tray works:**

- **Two parts.** The **button row** (Trips, Legend, Search, Add, More) never changes; only the pressed button turns blue. The **view** above it changes with the pressed button.
- **Three heights.** **Small** shows only the chips (screen 1). **Half** shows a short view with the map still in sight above it (My trips, Legend, Add). **Almost full** shows a long list (Search, More). The handle moves the tray between them.
- **One view at a time.** Pressing another button switches the view; it does not close the tray.
- **Steps inside a view.** Each step replaces the view (Trips → Add trip → Trip list), with ‹ and the path at the top.
- **Closing, one step at a time:** with Back, with ‹ on a view's first step, by pressing the same button again, or by tapping the map. On the map with nothing open, Back leaves the app, as on any web page.
- **A card hides the button row.** When a pin is tapped (screens 8 to 11), the card gets the whole tray, as in other map apps; closing it brings the row back.
- **The app's own notes are not in the tray.** What the app starts by itself (updates, install, errors) is a short card over the map (screen 14).
- **Nothing hides a pin for long.** The map moves so a tapped pin stays above the tray, and a half-height view leaves the map in sight.
- **At most 5 main buttons.** What is used less often goes under More.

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

**The frame's controls:**

- **The start screen:** while the app opens, the app's name on a globe (`app-icon/start-screen.svg`), in the middle of a white screen. It stays 3 seconds, long enough to be seen even when the map is drawn at once (the owner's decision), then fades out. A tap on it ends it at once, so a tap never presses a button the user cannot see yet (the owner's decision).
- **The trip's title**, at the top: the app's name, ZiziTripo, small and red, and under it the open trip's name, or "No trip open"; tapping it does nothing (section 5). *(UI-01)*
- **Dragging or pinching the map** moves and zooms it. Without a connection, the offline map is used in the trip's area (DESIGN.md section 7.4). *(UI-06)*
- **A long press on the map** starts "Add site" at that point (DESIGN.md section 8.2). *(UI-07)*
- **My location (◎)**, just above the tray: the first tap makes the phone ask for location permission, then centers the map on the blue dot; a second tap keeps the map following the user while walking. *(UI-08)*
- **The phone's Back button or gesture** closes one step: a view's step, the view, or the card. On the map with nothing open, it leaves the app. *(UI-11)*
- **The tray's handle:** a tap moves the tray to the next height (small → half → full → small); a drag moves it with the finger, and when the finger lifts, the tray slides to the nearest height. Pulled up from small, it reopens the last view used, or Trips when there is none; pulled down to small, it closes the view. *(UI-12)*
- **Trips** opens screen 2. *(UI-14)*
- **Legend** opens screen 6. *(UI-15)*
- **Search** opens screen 7. *(UI-09)*
- **Add** opens screen 12. *(UI-16)*
- **More** opens screen 13; until release B it is grey and says "Coming soon" (section 5). *(UI-10)*
- **‹**, at the top of a view, goes one step back, like Back. *(UI-17)*

Every control has an ID. The architecture description ([ARCHITECTURE.md](ARCHITECTURE.md)) names, for each ID, the code that handles it, and each automated test names the IDs it checks. A new control gets a new ID here first; an ID is never reused (UI-27, the site card's old Share button, stays unused).

## 3. The screens, one by one

### Screen 1. The map, tray closed

<img alt="The map with the tray closed" src="images/gui-01-closed.svg" width="300">

The trip on the map, the chips of the active legend, and the button row. The chips are one row that scrolls sideways; the last chip is always cut at the edge, under a light fade, so the user sees there are more. With many entries, Legend (screen 6) lists them all.

What the user can do here:

- **See the trip:** the pins of the open trip are on the map. *(flow 15, step 2)*
- **My location** works as in section 2. *(flow 16, UI-08, step 1)*
- **Tapping a chip** shows or hides that entry's sites; a hidden entry's chip is greyed out. A site stays visible while any of its entries in the active legend is shown. *(flow 18, UI-03, step 3)*
- **A long press on a chip** shows only that entry; a second long press shows all of them again. *(flow 18, UI-04, step 3)*
- **Tapping a pin** opens its card (screen 8), and the map moves so the card does not hide the pin. While the card is open, the pin is a drop, so the chosen site stands out (DESIGN.md section 5.1). *(flow 20, UI-05, step 4)*
- **A long press on the map** opens the site form at that point. *(flow 31, UI-07, step 5)*

**With no trip on the phone:** there are no chips, and Trips opens by itself on "Add trip" (screen 3).

### Screen 2. Trips: My trips

<img alt="My trips" src="images/gui-02-trips.svg" width="300">

A phone can hold several trips (DESIGN.md section 1, goal 5); the app shows one at a time. This view lists them, with the one on screen marked.

What the user can do here:

- **Tapping a trip** switches to it; if navigation is running, the app first asks whether to stop it. *(flow 28, UI-30, step 5)*
- **Tapping ⋮, or a long press on a trip,** shows its actions: update, offline map, start a group, make a copy, save to phone, and remove from this phone. *(flow 29, UI-31, step 5)*
- **"Remove from this phone"** asks first; if the trip has local changes not yet sent, it warns and offers a backup (DESIGN.md section 3.3). *(flow 30, UI-31, step 5)*
- **"+ Add trip"** opens screen 3. *(flows 7–9 and 12, UI-32, step 2)*

Each trip in the list shows:

- **Its title and subtitle,** such as "Barcelona, 6 days".
- **Where it came from:** "Trip list", "Local", or "Group: Barcelona". Every trip in the trip list is public; a local trip is not (or not yet) in the trip list; a group trip also shows its group.
- **When it was published,** such as "Published 2026-11-21", for a trip from the trip list: the date of its last approved change in the Trips repository, or of its first publication if it never changed. Not shown for a local trip.
- **Its offline map,** such as "Offline map: 38 MB", once it is downloaded (DESIGN.md section 7.4).

How the list behaves:

- The list is ordered by last use, the most recent first, and the app opens with the trip used last.
- Each trip remembers its own view: the active legend, which entries are switched on, and the map position. Returning to a trip shows it as the user left it.
- Local changes belong to the trip they were made on; they do not appear on other trips.
- Adding a trip already on the phone, recognized by its `uid` (DESIGN.md section 10), from the trip list or from a file: if the user did not change their copy, the new one replaces it; if they did, the app asks "You changed this trip. Replace your copy (your changes are lost), keep both (yours becomes My copy), or cancel?" (screen 5). With "keep both", the user's copy gets a new `uid` and `id` and " (my copy)" after its title (DESIGN.md section 3.4).
- **"Make a copy"** adds a new local trip with the same content and a new `uid`, independent of the original, for example to have one's own version, or to use for a group (DESIGN.md section 9.2). The copy gets no updates from the trip list.

**With no trip on the phone:** the list is empty and says so, above "+ Add trip".

### Screen 3. Trips → Add trip

<img alt="Add trip" src="images/gui-03-add-trip.svg" width="300">

Every way to get a trip (DESIGN.md section 3.1, "Ways to get a trip"; section 3.4). Reached from Trips ("+ Add trip") or from Add. A choice whose step is not built yet is shown grey.

- **"Trip list"** opens the list of public trips (screen 4). *(flows 8 and 9, UI-50, step 2, plan PR 25)*
- **"Add local trip"** opens the phone's file picker; the chosen trip is checked (screen 5). *(flow 7, UI-51, step 2)*
- **"Start a new trip"** opens a form for its name and place. *(flow 12, UI-52, step 6)*
- **"Paste trip"** opens a box to paste a trip's text from anywhere: a message, a note, or an AI chat; the trip is then checked (screen 5). *(flow 13, UI-53, step 2, plan PR 35)*
  - **The box** takes the text with the phone's own Paste (a long press in the box); the app never reads the clipboard itself (DESIGN.md section 14.3.1, L5). *(flow 13, UI-63, step 2, plan PR 35)*
  - **"Open the trip"** checks the text from its first `{` to its last `}`, so the words an AI chat writes around a trip are left out. It is grey while the box is empty, and sits above the box, so the tray at half height never hides it. A problem's Close comes back to an empty box. *(flow 13, UI-64, step 2, plan PR 35)*

### Screen 4. The trip list: by place, or all trips

<img alt="The trip list" src="images/gui-04-trip-list.svg" width="300">

- **At the top,** two choices: **By place** and **All trips**. By place is chosen when the list first opens; the choice stays while the app is open. *(flows 8 and 9, UI-65, step 2, plan PR 25)*
- **By place** shows a row for each region that has trips, then for each of its countries, then the trips. Tapping a row opens the next level, and ‹ goes one level up. A level with only one row is still shown, so the same taps always lead to the same place. The test trips, and a trip the registry places nowhere ("Other places"), go straight to their trips. *(flow 9, UI-54, step 2, plan PR 25)*
- **All trips** shows every trip in one list, with its city, in the registry's order. *(flow 8, UI-54, step 2)*
- **Tapping a trip** downloads it, and it is checked (screen 5). *(flows 8 and 9, UI-54, step 2)*

Each row of a region or a country shows how many trips it holds, and the title at the top shows where the user is ("Europe › Spain"). Only regions and countries that have trips appear, and the test trips are a group of their own, "Test trips", after the places (the owner's decisions; DESIGN.md section 12.1). The names come from the registry. A long list is DESIGN.md section 15, question 12.

### Screen 5. The checker's report

<img alt="The checker's report" src="images/gui-05-report.svg" width="300">

Every trip that arrives (a file, the trip list, a paste, a group) is checked first (DESIGN.md section 10.2). A trip with no findings opens at once; otherwise this view shows the findings in plain words. The trip kept on the phone is checked again after each update of the app, since a new version may have new rules; Close keeps it on the phone, and its notes are not shown again. At every other start there is no check: the app kept only a checked trip, so it only reads it and shows it.

- **A problem:** the trip is not opened; the view lists what is wrong, with only **Close**. *(flow 10, UI-62, step 2)*
- **A question, with no problem,** offers two choices:
  - **"Remove the link"** opens the trip without that link, and keeps it so. It is offered when every question is about a site's link. *(flow 10, UI-55, step 2, plan PR 34)*
  - **"Open anyway"** opens the trip as it is, with the link. *(flow 10, UI-56, step 2)*
- **The same trip already on the phone, and the user changed their copy:** the app asks "You changed this trip. Replace your copy (your changes are lost), keep both (yours becomes My copy), or cancel?": **Replace**, **Keep both**, or **Cancel** (DESIGN.md section 3.4). An unchanged copy is replaced without asking. *(flow 11, UI-57, step 5)*

**"Open anyway" never appears while a problem remains:** a problem always stops the trip, whatever questions it also has. The drawing shows the case of one question and no problem.

### Screen 6. Legend

<img alt="Legend" src="images/gui-06-legend.svg" width="300">

- **Tapping a legend in the top row** switches to it: its entries replace the list and the chips, and every pin is redrawn in its colors (DESIGN.md section 5.1). *(flow 17, UI-02, step 3)*
- **An entry's switch** turns it on or off, like its chip (UI-03). *(flow 19, UI-18, step 3)*
- **"Show all" or "Hide all"** turns every entry of the active legend on, or off. *(flow 19, UI-13, step 3)*

Each entry shows its color, name, and number of sites. The map stays in sight above the view, so the pins change as entries are switched.

### Screen 7. Search

<img alt="Search" src="images/gui-07-search.svg" width="300">

Search finds a place to walk to. "Add site" uses the same search to add a place to the trip, in step 5 (DESIGN.md section 8.4).

- **Typing a latitude and longitude,** such as "32.08530, 34.78180", shows that position first. The app reads the numbers itself, so nothing is sent. *(flow 23, UI-66, release B)*
- **Typing** shows the trip's own sites that match, with their distance, filtered as the user types. They are on the phone, so nothing is sent. *(flow 23, UI-19, release B)*
- **Tapping Search** sends one question with the typed words to OpenStreetMap's search service; its places appear under the trip's sites, marked "Search by OpenStreetMap" (DESIGN.md section 8.4). *(flow 23, UI-61, release B)*
- **Tapping a site of the trip** moves the map to it and opens its card (screen 8). *(flow 20, UI-58, release B)*
- **Tapping a position or another place** moves the map to it and opens its place card (screen 9). *(flow 23, UI-59, release B)*

**OpenStreetMap is never asked on every letter,** only on a tap on Search: its free service allows no search-as-you-type, and an app that breaks its rules can be blocked for all its users (DESIGN.md section 8.4). Partial words are fine ("bahai cent"). **No list of past searches is kept:** it would be new data on the phone that can show where the user stays (DESIGN.md section 14.2).

### Screen 8. Site card

<img alt="Site card" src="images/gui-08-site-card.svg" width="300">

What the card shows is DESIGN.md section 6. It takes the whole tray: the button row hides until the card closes.

- **Tapping a pin** slides the card up by itself to half height: the name, the status, the address, the legend labels, the buttons, and the first lines of the description, with the pin in sight above it, drawn as a drop (the owner's decision; DESIGN.md section 5.1). The user swipes up for more. Tapping another pin while a card is open does the same: the card shows that site, at half height. The walk line, under the address, comes a moment later, while the blue dot is on (DESIGN.md section 6; plan PR 22).
- **Swiping down** goes one step at a time: from full to half, and from half to closed, as in Google Maps and Apple Maps (the owner's decision). *(flow 20, UI-20, step 4)*
- **Swiping up** shows the full card: the weekly hours, all its legend entries, and the whole description. *(flow 20, UI-21, step 4)*
- **A long press on any text** uses the phone's own text selection, to copy all or part of it (DESIGN.md section 6.1). *(flow 21, UI-22, step 4)*
- **The numbers:** the phone number, and the WhatsApp number when it is another one, are shown as text under the address, so the user sees where Call and WhatsApp lead (DESIGN.md section 6). *(flow 22, step 4)*
- **The buttons:** Navigate and Copy are always shown, first; Website, Call, WhatsApp, and E-mail only when the site has one, hidden otherwise (DESIGN.md section 6).
- **Copy** copies the name, the address, the website, and the phone number, each on its own line; a line the site has none for is left out, and a short "Copied" message shows for about 2 seconds (the owner's decision). *(flow 21, UI-36, step 4)*
- **Navigate,** or a tap on the address, opens screen 10, and turns "My location" on when it is off (DESIGN.md section 7.1). *(flow 24, UI-29 and UI-23, release B)*
- **Tapping the website** opens it in the phone's browser; **a long press** opens the phone's own link menu (copy, open). *(flow 22, UI-24 and UI-25, step 4)*
- **Call or E-mail** opens the phone's dialer or mail app, for public places only (DESIGN.md section 6). *(flow 22, UI-35, step 4)*
- **WhatsApp** opens a chat with the place in WhatsApp, or WhatsApp's web page when it is not installed; public places only (DESIGN.md section 6). *(flow 22, step 4)*
- **See on Google Maps** opens Google Maps' own page for the site, with its current ratings and reviews, on a trip's sites only; nothing from Google is copied into the app (DESIGN.md section 6, item 11). *(step 15)*
- **Tapping a legend entry's label** switches to that legend and shows only that entry, as a long press on a chip does (UI-04). *(flow 18, UI-26, step 4)*
- **Edit,** on the user's own sites only, opens the site form (DESIGN.md section 8.2). *(flow 31, UI-28, step 5)*

### Screen 9. Place card: a place not in the trip

<img alt="Place card" src="images/gui-09-place-card.svg" width="300">

A place or a typed position found by Search that is not one of the trip's sites, marked on the map with a grey pin. For a position, the card's name is its numbers.

- **Navigate** opens screen 10. *(flow 24, UI-29, release B)*
- **Copy** copies the name and the address; for a position, its numbers. *(flow 21, UI-36, release B)*
- **"Add to trip"** opens the site form, filled from OpenStreetMap (DESIGN.md section 8.4). *(flow 31, UI-37, step 5)*

### Screen 10. Navigate

<img alt="Navigate" src="images/gui-10-navigate.svg" width="300">

The navigation panel (DESIGN.md section 7.1), opened from a site card or a place card. It shows the walking distance and time, and one choice: navigation stays inside the app (the owner's decision). *(flows 24–27, UI-40, release B)*

- **Start** starts navigation inside the app (DESIGN.md section 7.2): today it draws the route on the map, closes the tray, and shows a strip with the walk and **End** (plan PR 22); turn by turn comes in plan PR 23. Without a connection, it opens screen 11. *(flows 26 and 27, UI-41: release B; offline, step 5a)*
- **Cancel,** or ‹, goes back to the card. *(flow 24, release B)*

Until step 5a, Start without a connection says that navigation needs one.

### Screen 11. Direction and distance, offline

<img alt="Direction and distance" src="images/gui-11-offline-arrow.svg" width="300">

- **An arrow** points toward the place, with the distance, updated as the user walks (DESIGN.md section 7.4). *(flow 25, step 5a)*
- **Stop** goes back to the card. *(flow 25, UI-43, step 5a)*

### Screen 12. Add

<img alt="Add" src="images/gui-12-add.svg" width="300">

- **"Add site"** opens the site form: here, or by searching a place (DESIGN.md section 8.2). *(flow 31, UI-44, step 5)*
- **"Add trip"** opens screen 3. *(flows 7–9 and 12, UI-32, step 2)*
- **"Add legend entry"** opens a form for a local legend entry (DESIGN.md section 8.3). *(flow 32, UI-46, step 5)*
- **"Paste trip"** works as on screen 3. *(flow 13, UI-53, step 2, plan PR 35)*

### Screen 13. More

<img alt="More" src="images/gui-13-more.svg" width="300">

An item whose step is not built yet is not shown.

- **"Offline map"** shows an adjustable rectangle around the trip's sites, with its size, live ("12.4 km² · 38 MB", at most 150 MB), and "Best on Wi-Fi". **Download** fetches it, with a progress bar and **Cancel**; it goes on if the user returns to the map, and the trip then shows "Offline map ready". If 2 areas are already stored, the app first asks which one to delete. If no region covers the area, it offers to request one (DESIGN.md section 7.4). *(flow 34, UI-33, step 5a)*
- **"Save trip to phone"** asks: the trip only, or with my local sites and notes ("the trip only" leaves out every note); shows the warning; then the phone's own save (DESIGN.md sections 3.3, 3.4). *(flow 33, UI-47, step 5)*
- **"Group"** offers to start a group, invite, share my location, or leave (DESIGN.md section 9). *(flows 41–44, UI-48, release C)*
- **"Send feedback"** works as in DESIGN.md section 13.5. *(flow 38, UI-38, release D)*
- **"Settings and About"** holds the settings, the notices list, and the privacy notice (DESIGN.md sections 14.1, 14.2). *(flow 39, UI-39, release B)*
- **Settings → "Offline maps"** shows the 2 slots, each with its trip, its size in km² and MB, and its date. Tapping one shows its area on the map. **Change area** reopens the offline map's rectangle for that trip (UI-33); **Delete** frees the slot after asking. An area with a newer version shows **Update**, asked first (DESIGN.md section 3.1). *(flow 35, UI-34, step 5a)*

### Screen 14. A note from the app

<img alt="A note from the app" src="images/gui-14-note.svg" width="300">

What the app starts by itself: a short card over the map, under the title, with at most two buttons. It never hides the tray.

- **Opened inside WhatsApp's browser,** at start: "Open in Chrome" or "Open in Safari" (DESIGN.md section 3.1.2). *(flow 1: step 1 on Android; step 7 on iPhone, plan PR 27)*
- **Not installed, on Android,** at start: the install card; Close hides it for 7 days (DESIGN.md section 3.1.3). *(flow 2, step 1)*
- **Not installed, on iPhone,** at start: a picture guide. *(flow 3, step 7, plan PR 27)*
- **The first trip opened:** a welcome note: tap a pin for details, a chip to filter, the buttons for more. *(flow 4, steps 2–4)*
- **Nothing found at start, as after the phone wiped the app's data:** the recovery screen, with Restore (DESIGN.md section 3.3). *(flow 5, step 5)*
- **A download fails for lack of a connection:** a short message; the trips on the phone still open. *(flow 6, steps 2 and 5a)*
- **A new version of the app,** at start: what is new, with Update or Not now. *(flow 36, UI-60, plan PR 4)*
- **Far from the trip:** "My location" is tapped and every site of the open trip is more than 75 km away. The note says "Your trip is far from here", with "Back to the trip"; the map stays on the user, and the trip stays open. *(flow 46, step 5)*
- **A harmful link is tapped:** the link is not opened, and the note offers the choices of DESIGN.md section 14.3.2, part 4. *(flow 37, step 5)*

## 4. Every flow, and its screen

Every flow that needs the screen, in one list, with the screen where it starts, when it is built, and how far it is. The groups follow the user's way through the app, so a number can appear out of order (49 sits with My location).

| # | Flow | Starts on screen | Built in | State |
| --- | --- | --- | --- | --- |
| | **Getting started** | | | |
| 1 | Open the app from a WhatsApp link | 14 | Step 1; iPhone in step 7 (plan PR 27) | Android done |
| 2 | Install on Android | 14 | Step 1 | ✅ Done |
| 3 | Install on iPhone | 14 | Step 7 (plan PR 27) | Not yet |
| 4 | First use: the welcome note | 14 | Steps 2–4 | Not yet |
| 5 | Data wiped: recovery | 14 | Step 5 | Not yet |
| 6 | No connection | 14 | Steps 2 and 5a | Partly |
| | **Getting a trip** | | | |
| 7 | Add local trip, from a file | 3 | Step 2 | ✅ Done |
| 8 | Download from `trip-db` | 3, 4 | Step 2 | ✅ Done |
| 9 | The trip list by region and country | 4 | Step 2 (plan PR 25) | ✅ Done |
| 10 | The checker's report, and its questions | 5 | Step 2 | ✅ Done |
| 11 | The same trip already on the phone | 5 | Step 5 | Not yet |
| 12 | Start a new trip | 3 | Step 6 | Not yet |
| 13 | Paste a trip | 3, 12 | Step 2 (plan PR 35) | ✅ Done |
| 14 | AI-aided trip generation: not designed yet (DESIGN.md section 8.6) | — | Release E | Not yet |
| | **Viewing a trip** | | | |
| 15 | See the trip on the map | 1 | Step 2 | ✅ Done: icons and group colors (step 3) |
| 16 | My location, follow me | 1 | Step 1 | ✅ Done |
| 46 | Far from the trip: My location finds every site of the open trip more than 75 km away | 14 | Step 5 | Not yet |
| 17 | Switch legend | 6 | Step 3 | ✅ Done |
| 18 | Show or hide entries | 1, 6 | Step 3 | ✅ Done: chips and switches; the site card's labels (plan PR 12) |
| 19 | Every entry of a legend | 6 | Step 3 | ✅ Done |
| 20 | The site card | 1, or 7 → 8 | Step 4 | ✅ Done (plan PR 12): opening hours and the pins' marks; the walk line (plan PR 22) |
| 21 | Copy from a card | 8, 9 | Step 4 | ✅ Done (plan PR 13): the site card; the place card in release B |
| 22 | Website, call, WhatsApp, or e-mail a place | 8 | Step 4 | ✅ Done (plans PR 12 and 13) |
| 23 | Search | 7 → 9 | Release B | Not yet |
| | **Navigation** | | | |
| 24 | Open the navigation panel | 8, 9 → 10 | Release B | ✅ Done (plan PR 22): from the site card; from the place card with plan PR 39 |
| 25 | Direction and distance offline | 10 → 11 | Step 5a | Not yet |
| 26 | A walking route in the app | 10 | Release B | ✅ Done (plan PR 22): the route on the map, with the strip and End |
| 27 | Turn by turn, with voice | 10 | Release B | Not yet, not drawn |
| | **Several trips, and changes** | | | |
| 28 | Switch trips | 2 | Step 5 | Not yet |
| 29 | A trip's actions | 2 | Step 5 | Not yet |
| 30 | Remove a trip | 2 | Step 5 | Not yet |
| 31 | Add or edit a site | 1, 8, 9, 12 | Step 5 | Not yet |
| 32 | Local legend entries | 12 | Step 5 | Not yet |
| 33 | Save the trip to the phone, backup, restore | 13 | Step 5 | Not yet |
| 34 | Download an offline map | 13 | Step 5a | Not yet |
| 35 | Manage offline maps | 13 | Step 5a | Not yet |
| | **Updates, feedback, settings** | | | |
| 36 | An app update offered | 14 | Plan PR 4 | Not yet |
| 37 | A harmful link blocked | 14 | Step 5 | Not yet |
| 38 | Send feedback | 13 | Release D (step 14) | Not yet |
| 39 | Settings and About | 13 | Release B (step 7) | ✅ Done (plan PR 38): the version, the privacy notice, and the notices; no settings yet |
| 40 | The Back button | Every screen (section 2) | Steps 2–4 | Not yet |
| | **Groups (outline only)** | | | |
| 41 | Start a group | 13, 2 | Release C | Not yet |
| 42 | Invite and join | 13 | Release C | Not yet, not drawn |
| 43 | Share my location | 13 | Release C | Not yet, not drawn |
| 44 | Leave a group | 13 | Release C | Not yet |
| 45 | The big-screen layout | DESIGN.md section 4.3 | Release F | Not yet, not drawn |

Releases C to F are in outline only: they will change before they are built, and their screens are drawn when they start.

## 5. Built in stages, without makeovers

Plan PR 33 (GUI basics) built the tray of section 2. It replaced plan PR 28's first form of the frame: a menu button (UI-10) with one item, "Add trip", and cards floating over the map.

**The frame is built once, in its final look; each step adds only its own view** (the owner's decision). Plan PR 33 builds the whole frame: the tray, the handle and its three heights, Back, the steps inside a view, and all five buttons in their final places. From then on, a feature's pull request adds its view into the frame and never changes the frame itself, so the screen grows with the features without being redone. Reason: a makeover at every step would make the user relearn the screen, and each pull request redo work already reviewed.

**A button whose step is not built yet is grey, in its place** (the owner's decision). A tap on it shows a short note, "Coming soon". Reason: the buttons never move, so the finger learns where each one is from the first day; hiding them instead would move the others each time one is added.

What each step adds to the frame, and which buttons work after it:

- **Step 2 (plan PR 33):** the whole frame, in its final look; Trips with "Add trip" (Trip list, Add local trip) and the checker's report; plan PR 35 adds "Paste trip". Working: Trips.
- **Step 3:** the Legend view, and the chips in the closed tray. Working: Trips and Legend.
- **Step 4:** the site card and Navigate, in the tray. Working: Trips and Legend.
- **Release B (steps 7 to 10):** the More view with Settings and About (plan PR 38), the navigation panel, and the Search view with the place card (plan PR 39). Working: Trips, Legend, Search, and More.
- **Step 5:** the Add view, "Add to trip" on the place card, and My trips as a full list. Working: all five.
- **Step 5a:** the offline map, in the More view.

**A trip added while another is open replaces it, without asking** (the owner's decision), until "My trips" (plan PR 17), while the phone holds one trip. From plan PR 17, an added trip joins the others and nothing is replaced.

**The trip's title shows the app's name and the open trip's name; a tap on it does nothing** (the owner's decision). Trips is opened by its button only. Reason: one way to each view keeps the screen simple. The app's name is always on the screen, and the start screen shows it on a globe, because a name that never appears on the screen means nothing to the user (the owner's decision).

**How plan PR 33 built the frame,** where this document left the detail open:

- **The handle:** the sheet follows the finger while it drags the handle, as in Google Maps, and when it lifts, slides to the nearest height (the owner's decision). It moves at most once per screen frame, with `transform` only (DESIGN.md section 13.8).
- **Small height** shows the handle, and the chips once a trip is open (plan PR 11). Pulling a closed tray up reopens the last view used, or Trips when there is none (the owner's decision).
- **The phone's Back button:** the tray keeps one entry in the browser's history while it is open, so Back closes one step (`docs/reviews/background.md`, section 4). After the tray is closed by a tap, that entry stays, so the next Back press does nothing visible.
- **Back on the map** leaves the app without asking: a web page cannot hold the phone's Back button when nothing of its own is open; the browser leaves the page, or closes the installed app, without asking it.
- **OpenStreetMap's credit,** which its license requires on the map (DESIGN.md section 14.1), stays just above the tray at every height, like My location; at full height, the install card waits until the tray comes down, since the credit is then where the card is.
- **The report** keeps its Close button (UI-62) and has no ‹: its heading is the checker's own sentence.
- **Add trip** shows "Start a new trip" grey until step 6 builds it. AI-aided trip generation (DESIGN.md section 8.6, flow 14) is not designed yet, so it has no place on the screens.

**How plan PR 11 built the legend,** where this document left the detail open:

- **The chips show only in the closed tray** (DESIGN.md section 4: closed, the tray is one row of chips). When a view is open, the Legend view does the same job.
- **A trip opens with its first legend active,** and every group shown. Switching to another legend shows all its groups again.
- **The choice is kept:** the active legend and its hidden groups are kept on the phone, so the trip opens again the same way. They count only for that trip: another trip opens with its first legend and every group shown (DESIGN.md section 14.2).
- **"Other"** is the last chip, and the last row of the Legend view. It is there only when some sites are in no group of the active legend; a trip with no legend shows all its sites under it.
- **A long press** on a chip shows only its group. A second long press on the same chip, while it is the only one shown, shows all again; a long press on another chip shows only that one.
- **A site whose groups are all hidden** has no pin. A site in no group hides with "Other".

Open, for the owner:

1. **Phone screenshots:** DESIGN.md section 13.3, note 6, asks for a phone screenshot of every screen. Screens 1 to 5 are built by plan PR 33; the others get theirs when they are built, in the pull request that builds them.
