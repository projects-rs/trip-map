// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The Trips view and "Add trip", inside the tray (docs/GUI.md, screens 2 and 3; plan PR 33), and the
// trip's title at the top (UI-01), which only shows the name. Until "My trips" (plan PR 17) the phone
// holds one trip, so the view shows that one, or says there is none, above "+ Add trip" (UI-32).

import type { Trip } from "./format/trip.ts";

/** The view names this file opens in the tray; the same as the data-view attributes in index.html. */
const ADD_TRIP_VIEW = "add-trip";

/** What the Trips view says while the phone holds no trip. */
export const NO_TRIP = "No trip on this phone yet.";

/** The page's elements of the title, the Trips view, and "Add trip", and what each choice does; given by main.ts. */
export type TripsViewParts = {
  name: HTMLElement;
  subtitle: HTMLElement;
  /** The open trip's row in the Trips view. */
  currentTrip: HTMLElement;
  addTripButton: HTMLButtonElement;
  tripListChoice: HTMLButtonElement;
  localTripChoice: HTMLButtonElement;
  pasteTripChoice: HTMLButtonElement;
  /** Opens a view as the next step of the tray (src/tray.ts). */
  showView: (view: string) => void;
  /** "Trip list": shows trip-db's trips (src/download-trip.ts). */
  onTripList: () => void;
  /** "Add local trip": opens the phone's file picker (src/add-trip.ts). */
  onLocalTrip: () => void;
  /** "Paste trip": opens the paste step (src/paste-trip.ts). */
  onPasteTrip: () => void;
};

/** The title, the Trips view, and "Add trip". */
export class TripsView {
  constructor(private readonly parts: TripsViewParts) {
    parts.currentTrip.textContent = NO_TRIP;
    parts.addTripButton.addEventListener("click", this.openAddTrip);
    parts.tripListChoice.addEventListener("click", parts.onTripList);
    parts.localTripChoice.addEventListener("click", parts.onLocalTrip);
    parts.pasteTripChoice.addEventListener("click", parts.onPasteTrip);
  }

  /** Shows the open trip's title and subtitle at the top and in the Trips view, as plain text (DESIGN.md 14.3). */
  showTrip(trip: Trip): void {
    this.parts.name.textContent = trip.title;
    this.parts.subtitle.textContent = trip.subtitle ?? "";
    this.parts.currentTrip.textContent = trip.title;
  }

  /** "+ Add trip": the next step, "Add trip" (docs/GUI.md, screen 3). */
  openAddTrip = (): void => {
    this.parts.showView(ADD_TRIP_VIEW);
  };
}
