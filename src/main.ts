// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The app's starting point: checks the page, creates the map, and connects
// the buttons. index.html loads it as js/main.js, a module, with Leaflet packed inside.

import { createMap } from "./map.ts";
import { MyLocation } from "./location.ts";
import { InstallHelp, browserStorage } from "./install.ts";
import { TripPins } from "./pins.ts";
import { LegendFilter } from "./legend.ts";
import { AddTrip, type KeptOutcome } from "./add-trip.ts";
import { DownloadTrip } from "./download-trip.ts";
import { TripList } from "./trip-list.ts";
import type { ListedTrip } from "./trip-places.ts";
import { PasteTrip } from "./paste-trip.ts";
import { TripsView } from "./trips-view.ts";
import { Tray } from "./tray.ts";
import { SiteCard } from "./site-card.ts";
import { connectAbout } from "./about.ts";
import { Navigation } from "./navigation.ts";
import { WalkAsker, type Walk } from "./route.ts";
import { checkInBackground } from "./check-in-background.ts";
import { loadKeptTrip, saveTripText } from "./trip-store.ts";
import type { Legend, Site, Trip } from "./format/trip.ts";
import type { Leaflet } from "./leaflet.ts";

/** How long a message stays on the screen, in milliseconds. */
const MESSAGE_TIME_MS = 6000;

/** The timer that hides the current message; undefined when none is running. */
let messageTimer: number | undefined;

/**
 * Finds an element the app needs in index.html, and checks that it is the
 * right kind (a button, a paragraph...), or stops the start-up with a clear
 * error. Every element is found once, here at start-up, so a missing one fails
 * at once instead of later, in the middle of use (AGENTS.md).
 *
 * @param id  The element's id in index.html.
 * @param kind  The kind of element expected, for example HTMLButtonElement.
 * @returns  The element, already of that kind; never null.
 */
function requireElement<T extends HTMLElement>(id: string, kind: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof kind)) {
    throw new Error(`index.html has no ${kind.name} with id="${id}"`);
  }
  return element;
}

/**
 * Finds every element of the given kind inside `parent` that matches `selector`. Unlike requireElement it
 * never stops the start-up: a group that lost its link to the code (a renamed class) is caught by the
 * phone tests, which open every view and tap every button and ‹ (AGENTS.md, "Structure").
 */
function findAll<T extends HTMLElement>(parent: HTMLElement, selector: string, kind: new () => T): T[] {
  const found: T[] = [];
  for (const element of parent.querySelectorAll(selector)) {
    if (element instanceof kind) found.push(element); // the check also tells the compiler the type
  }
  return found;
}

// Start-up, part 1: check every element the app needs, before anything else.
const startScreen = requireElement("start-screen", HTMLDivElement);
const messageBox = requireElement("message", HTMLParagraphElement);
const button = requireElement("my-location", HTMLButtonElement);
const installParts = {
  card: requireElement("install-help", HTMLElement),
  text: requireElement("install-text", HTMLParagraphElement),
  installButton: requireElement("install-button", HTMLButtonElement),
  closeButton: requireElement("install-close", HTMLButtonElement),
  userAgent: navigator.userAgent,
  isInstalled: (): boolean => window.matchMedia("(display-mode: standalone)").matches,
  storage: browserStorage(),
};

const addTripParts = {
  fileInput: requireElement("trip-file", HTMLInputElement),
  reportTitle: requireElement("trip-report-title", HTMLHeadingElement),
  reportList: requireElement("trip-report-list", HTMLUListElement),
  removeButton: requireElement("trip-report-remove", HTMLButtonElement),
  openButton: requireElement("trip-report-open", HTMLButtonElement),
  copyButton: requireElement("trip-report-copy", HTMLButtonElement),
  closeButton: requireElement("trip-report-close", HTMLButtonElement),
};
const tripListParts = {
  byPlaceButton: requireElement("trip-list-by-place", HTMLButtonElement),
  allTripsButton: requireElement("trip-list-all", HTMLButtonElement),
  list: requireElement("trip-list-items", HTMLUListElement),
  countriesTitle: requireElement("trip-list-countries-title", HTMLElement),
  countriesList: requireElement("trip-list-countries-items", HTMLUListElement),
  tripsTitle: requireElement("trip-list-trips-title", HTMLElement),
  tripsList: requireElement("trip-list-trips-items", HTMLUListElement),
};
const tripsParts = {
  name: requireElement("trip-name", HTMLElement),
  subtitle: requireElement("trip-subtitle", HTMLElement),
  currentTrip: requireElement("current-trip", HTMLParagraphElement),
  addTripButton: requireElement("trips-add", HTMLButtonElement),
  tripListChoice: requireElement("choice-trip-list", HTMLButtonElement),
  localTripChoice: requireElement("choice-local-trip", HTMLButtonElement),
  pasteTripChoice: requireElement("choice-paste-trip", HTMLButtonElement),
};
const pasteParts = {
  box: requireElement("paste-trip-box", HTMLTextAreaElement),
  openButton: requireElement("paste-trip-open", HTMLButtonElement),
};
const legendParts = {
  chips: requireElement("legend-chips", HTMLDivElement),
  names: requireElement("legend-names", HTMLDivElement),
  entries: requireElement("legend-entries", HTMLUListElement),
  showAllButton: requireElement("legend-show-all", HTMLButtonElement),
  hideAllButton: requireElement("legend-hide-all", HTMLButtonElement),
  body: document.body,
};
const cardParts = {
  name: requireElement("card-name", HTMLHeadingElement),
  kind: requireElement("card-kind", HTMLParagraphElement),
  status: requireElement("card-status", HTMLParagraphElement),
  address: requireElement("card-address", HTMLButtonElement),
  walk: requireElement("card-walk", HTMLParagraphElement),
  phone: requireElement("card-phone", HTMLParagraphElement),
  whatsappNumber: requireElement("card-whatsapp-number", HTMLParagraphElement),
  labels: requireElement("card-labels", HTMLDivElement),
  navigateButton: requireElement("card-navigate", HTMLButtonElement),
  copyButton: requireElement("card-copy", HTMLButtonElement),
  websiteLink: requireElement("card-website", HTMLAnchorElement),
  callLink: requireElement("card-call", HTMLAnchorElement),
  whatsappLink: requireElement("card-whatsapp", HTMLAnchorElement),
  emailLink: requireElement("card-email", HTMLAnchorElement),
  desc: requireElement("card-desc", HTMLParagraphElement),
  note: requireElement("card-note", HTMLParagraphElement),
  noteText: requireElement("card-note-text", HTMLSpanElement),
  hours: requireElement("card-hours", HTMLUListElement),
};
const navigationParts = {
  title: requireElement("navigate-title", HTMLSpanElement),
  walk: requireElement("navigate-walk", HTMLParagraphElement),
  startButton: requireElement("navigate-start", HTMLButtonElement),
  cancelButton: requireElement("navigate-cancel", HTMLButtonElement),
  strip: requireElement("route-strip", HTMLElement),
  stripText: requireElement("route-strip-text", HTMLParagraphElement),
  endButton: requireElement("route-end", HTMLButtonElement),
};
const aboutParts = {
  aboutChoice: requireElement("more-about", HTMLButtonElement),
  version: requireElement("about-version", HTMLSpanElement),
  privacyChoice: requireElement("about-privacy", HTMLButtonElement),
  noticesChoice: requireElement("about-notices", HTMLButtonElement),
};
const sheet = requireElement("tray-sheet", HTMLElement);
const trayParts = {
  sheet,
  handle: requireElement("tray-handle", HTMLButtonElement),
  chips: legendParts.chips,
  views: findAll(sheet, ".view", HTMLElement),
  backButtons: findAll(sheet, ".back", HTMLButtonElement),
  mainButtons: findAll(requireElement("tray-buttons", HTMLElement), "button", HTMLButtonElement),
  body: document.body,
};

// The install card starts now, not with the map: Chrome may offer to install as soon as
// the page is ready, and the card must be listening by then (DESIGN.md section 3.1).
new InstallHelp(installParts);

/**
 * Shows a short message above the buttons, and hides it after a few seconds.
 * The text is set as plain text, never as HTML (DESIGN.md section 14.3, threat 1).
 *
 * @param text  The message.
 * @param shownMs  How long it shows, in milliseconds: shorter for "Copied" (DESIGN.md section 6.1).
 */
function showMessage(text: string, shownMs = MESSAGE_TIME_MS): void {
  messageBox.textContent = text;
  messageBox.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    messageBox.hidden = true;
  }, shownMs);
}

/** Checks a trip's text as the user's own trip, in the background (DESIGN.md section 10.2). */
const checkOwnTrip = (text: string): ReturnType<typeof checkInBackground> => checkInBackground(text, "own");

/** Hides the message line at once, when what it said is over ("Checking the trip…"). */
function hideMessage(): void {
  clearTimeout(messageTimer);
  messageBox.hidden = true;
}

/**
 * Opens the trip kept on the phone, at start-up (DESIGN.md section 10.2): a trip this version of the app
 * accepted is shown at once, with no check; any other goes through the full check and its report.
 */
function openKept(storage: Storage | null, addTrip: AddTrip, show: (trip: Trip) => void): Promise<KeptOutcome> {
  const kept = loadKeptTrip(storage);
  if (kept === null) return Promise.resolve("none");
  if (kept.trip === null) return addTrip.checkKept(kept.text);
  show(kept.trip);
  return Promise.resolve("opened");
}

/** How long the start screen stays, unless a tap ends it (docs/GUI.md, section 2; the owner's decision), in ms. */
const START_SCREEN_MS = 3000;

/** Fades the start screen out; the CSS hides it when the fade ends. Called twice at most (tap, time): harmless. */
function endStartScreen(): void {
  startScreen.classList.add("is-done");
}

/**
 * The open trip on the map: its pins, the legend's chips, and the site card a pin's tap opens, joined.
 * Split from start() only to keep it under 50 lines (AGENTS.md, "Structure").
 *
 * @returns  What shows a newly opened trip on the map.
 */
function tripOnMap(map: Leaflet.Map, tray: Tray, storage: Storage | null): (trip: Trip) => void {
  const location = new MyLocation(map, button, showMessage);
  const askWalk = new WalkAsker().ask;
  const traySteps = { showView: tray.show, back: tray.back, close: tray.close };
  const navigation = new Navigation({ ...navigationParts, ...traySteps, map, location, askWalk });
  // The walk line only while the blue dot is on: with it off, nothing is sent (DESIGN.md section 6)
  const walkTo = (site: Site): Promise<Walk | null> | null => {
    const at = location.position;
    return at === null ? null : askWalk(at, site);
  };
  // Every change of the legend draws the pins again (docs/GUI.md, screens 1 and 6)
  const onChange = (shown: Legend | undefined, hidden: ReadonlySet<string>): void => pins.draw(shown, hidden);
  const legend = new LegendFilter({ ...legendParts, storage, onChange });
  const openCard = (): void => tray.openAtHalf("card");
  const cardSteps = { openCard, onLabel: legend.showEntry, onNavigate: navigation.open, walkTo };
  const card = new SiteCard({ ...cardParts, ...cardSteps, showMessage });
  const pins = new TripPins(map, card.show);
  return (trip: Trip): void => {
    pins.show(trip);
    card.setTrip(trip);
    legend.load(trip);
  };
}

/** Start-up, part 2: creates the map, shows the kept trip, and connects the buttons. */
function start(): void {
  const map = createMap("map");
  const tray = new Tray({ ...trayParts, showMessage });
  const storage = browserStorage();
  const showOnMap = tripOnMap(map, tray, storage);
  map.on("click", tray.close); // a tap on the map closes the tray (docs/GUI.md, section 2)
  connectAbout({ ...aboutParts, showView: tray.show });
  const show = (trip: Trip): void => {
    showOnMap(trip);
    trips.showTrip(trip);
  };

  // A trip the user accepted: shown at once, and kept on the phone for the next time (plan PR 28).
  // It replaces the open one: one trip until "My trips" (GUI.md, section 5).
  const onTrip = (trip: Trip, text: string): void => {
    tray.close();
    show(trip);
    const isKept = saveTripText(storage, text);
    if (!isKept) showMessage("The trip is open, but the phone did not let the app keep it for next time.");
  };
  const reportSteps = { openReport: () => tray.show("report"), closeReport: tray.back };
  const addTrip = new AddTrip({
    ...addTripParts,
    ...reportSteps,
    check: checkOwnTrip,
    showMessage,
    hideMessage,
    onTrip,
  });
  const listSteps = { showList: (list: ListedTrip[]) => tripList.show(list), closeList: tray.back };
  const download = new DownloadTrip({ ...listSteps, showMessage, onText: (text) => addTrip.checkText(text) });
  const tripList = new TripList({ ...tripListParts, showView: tray.show, onPick: download.download });
  const paste = new PasteTrip({
    ...pasteParts,
    showView: () => tray.show("paste-trip"),
    checkText: (text) => addTrip.checkText(text),
  });
  const trips = new TripsView({
    ...tripsParts,
    showView: tray.show,
    onTripList: download.open,
    onLocalTrip: addTrip.pickFile,
    onPasteTrip: paste.open,
  });

  // With no trip on the phone, Trips opens by itself on "Add trip" (docs/GUI.md, screen 1).
  // Not awaited on purpose: the map and buttons work at once; the tray opens later, after a full check.
  openKept(storage, addTrip, show).then((outcome) => {
    if (outcome !== "none") return;
    tray.open("trips");
    trips.openAddTrip();
  });
}

// Start only once the page's styles are applied. Safari may run a module script
// before them, and Leaflet would then take #map for a plain element, mark it
// position: relative, and size the map 0 pixels high.
// The start screen goes away after START_SCREEN_MS, or at a tap
startScreen.addEventListener("click", endStartScreen, { once: true });
window.setTimeout(endStartScreen, START_SCREEN_MS);
if (document.readyState === "complete") start();
else window.addEventListener("load", start, { once: true });
