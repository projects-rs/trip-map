// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The app's starting point: checks the page, creates the map, and connects
// the buttons. index.html loads it as js/main.js, a module, with Leaflet packed inside.

import { createMap } from "./map.ts";
import { MyLocation } from "./location.ts";
import { InstallHelp, browserStorage } from "./install.ts";
import { TripPins } from "./pins.ts";
import { AddTrip } from "./add-trip.ts";
import { DownloadTrip } from "./download-trip.ts";
import { TripMenu } from "./trip-menu.ts";
import { checkInBackground } from "./check-in-background.ts";
import { loadTripText, saveTripText } from "./trip-store.ts";
import type { Trip } from "./format/trip.ts";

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

// Start-up, part 1: check every element the app needs, before anything else.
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
  report: requireElement("trip-report", HTMLElement),
  reportTitle: requireElement("trip-report-title", HTMLHeadingElement),
  reportList: requireElement("trip-report-list", HTMLUListElement),
  openButton: requireElement("trip-report-open", HTMLButtonElement),
  copyButton: requireElement("trip-report-copy", HTMLButtonElement),
  closeButton: requireElement("trip-report-close", HTMLButtonElement),
};
const downloadParts = {
  panel: requireElement("trip-list", HTMLElement),
  list: requireElement("trip-list-items", HTMLUListElement),
  closeButton: requireElement("trip-list-close", HTMLButtonElement),
};
const menuParts = {
  titleButton: requireElement("trip-title", HTMLButtonElement),
  name: requireElement("trip-name", HTMLElement),
  subtitle: requireElement("trip-subtitle", HTMLElement),
  menuButton: requireElement("menu-button", HTMLButtonElement),
  menu: requireElement("menu", HTMLElement),
  menuAddTrip: requireElement("menu-add-trip", HTMLButtonElement),
  card: requireElement("add-trip-card", HTMLElement),
  tripListChoice: requireElement("choice-trip-list", HTMLButtonElement),
  localTripChoice: requireElement("choice-local-trip", HTMLButtonElement),
  closeButton: requireElement("add-trip-close", HTMLButtonElement),
};

// The install card starts now, not with the map: Chrome may offer to install as soon as
// the page is ready, and the card must be listening by then (DESIGN.md section 3.1).
new InstallHelp(installParts);

/**
 * Shows a short message above the buttons, and hides it after a few seconds.
 * The text is set as plain text, never as HTML (DESIGN.md section 14.3, threat 1).
 *
 * @param text  The message.
 */
function showMessage(text: string): void {
  messageBox.textContent = text;
  messageBox.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    messageBox.hidden = true;
  }, MESSAGE_TIME_MS);
}

/** Checks a trip's text as the user's own trip, in the background (DESIGN.md section 10.2). */
const checkOwnTrip = (text: string): ReturnType<typeof checkInBackground> => checkInBackground(text, "own");

/** Hides the message line at once, when what it said is over ("Checking the trip…"). */
function hideMessage(): void {
  clearTimeout(messageTimer);
  messageBox.hidden = true;
}

/**
 * Shows the trip kept on the phone, checked again as if it were new.
 *
 * @returns  false when there is none, or it no longer passes the check.
 */
async function showKeptTrip(storage: Storage | null, show: (trip: Trip) => void): Promise<boolean> {
  const text = loadTripText(storage);
  if (text === null) return false;
  const result = await checkOwnTrip(text);
  const trip = result?.trip ?? null;
  if (trip === null) return false;
  show(trip);
  return true;
}

/** Start-up, part 2: creates the map, shows the kept trip, and connects the buttons. */
function start(): void {
  const map = createMap("map");
  new MyLocation(map, button, showMessage);
  const pins = new TripPins(map);
  const storage = browserStorage();
  const show = (trip: Trip): void => {
    pins.show(trip);
    menu.showTrip(trip);
  };

  // A trip the user accepted: shown at once, and kept on the phone for the next time (plan PR 28).
  // It replaces the open one: one trip until "My trips" (DESIGN.md section 15, question 12).
  const onTrip = (trip: Trip, text: string): void => {
    show(trip);
    const isKept = saveTripText(storage, text);
    if (!isKept) showMessage("The trip is open, but the phone did not let the app keep it for next time.");
  };
  const addTrip = new AddTrip({ ...addTripParts, check: checkOwnTrip, showMessage, hideMessage, onTrip });
  const download = new DownloadTrip({ ...downloadParts, showMessage, onText: (text) => addTrip.checkText(text) });
  const menu = new TripMenu({ ...menuParts, onTripList: download.open, onLocalTrip: addTrip.pickFile });

  // With no trip on the phone, "Add trip" opens by itself (DESIGN.md section 3.1, first use).
  // Not awaited on purpose: the map and buttons work at once; the card opens later, after the check.
  showKeptTrip(storage, show).then((isShown) => {
    if (!isShown) menu.openCard();
  });
}

// Start only once the page's styles are applied. Safari may run a module script
// before them, and Leaflet would then take #map for a plain element, mark it
// position: relative, and size the map 0 pixels high.
if (document.readyState === "complete") start();
else window.addEventListener("load", start, { once: true });
