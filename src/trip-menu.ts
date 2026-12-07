// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The top bar and "Add trip", a first form of the frame (docs/GUI.md, section 5; DESIGN.md 13.3 note 5): the
// trip's title (UI-01), the menu button (UI-10) with its one item for now, and the "Add trip"
// card (UI-32) that slides up from the bottom. With no trip on the phone, the card opens by itself.

import type { Trip } from "./format/trip.ts";

/** The page's elements of the top bar, the menu, and "Add trip", and what each choice does; given by main.ts. */
export type TripMenuParts = {
  titleButton: HTMLButtonElement;
  name: HTMLElement;
  subtitle: HTMLElement;
  menuButton: HTMLButtonElement;
  menu: HTMLElement;
  menuAddTrip: HTMLButtonElement;
  card: HTMLElement;
  tripListChoice: HTMLButtonElement;
  localTripChoice: HTMLButtonElement;
  closeButton: HTMLButtonElement;
  /** "Trip list": shows trip-db's trips (src/download-trip.ts). */
  onTripList: () => void;
  /** "Add local trip": opens the phone's file picker (src/add-trip.ts). */
  onLocalTrip: () => void;
};

/** The top bar, the menu, and the "Add trip" card. */
export class TripMenu {
  constructor(private readonly parts: TripMenuParts) {
    parts.titleButton.addEventListener("click", this.openCard); // until "My trips" exists (plan PR 17)
    parts.menuButton.addEventListener("click", this.onMenuButton);
    parts.menuAddTrip.addEventListener("click", this.openCard);
    parts.tripListChoice.addEventListener("click", this.onTripList);
    parts.localTripChoice.addEventListener("click", this.onLocalTrip);
    parts.closeButton.addEventListener("click", this.closeCard);
  }

  /** Shows the open trip's title and subtitle in the top bar, as plain text (DESIGN.md section 14.3). */
  showTrip(trip: Trip): void {
    this.parts.name.textContent = trip.title;
    this.parts.subtitle.textContent = trip.subtitle ?? "";
  }

  /** Opens the "Add trip" card, and closes the menu. */
  openCard = (): void => {
    this.closeMenu();
    this.parts.card.hidden = false;
  };

  private closeCard = (): void => {
    this.parts.card.hidden = true;
  };

  /** Opens the menu, or closes it when it is open. */
  private onMenuButton = (): void => {
    const isOpen = !this.parts.menu.hidden;
    if (isOpen) {
      this.closeMenu();
      return;
    }
    this.parts.menu.hidden = false;
    this.parts.menuButton.setAttribute("aria-expanded", "true");
  };

  private closeMenu(): void {
    this.parts.menu.hidden = true;
    this.parts.menuButton.setAttribute("aria-expanded", "false");
  }

  private onTripList = (): void => {
    this.closeCard();
    this.parts.onTripList();
  };

  private onLocalTrip = (): void => {
    this.closeCard();
    this.parts.onLocalTrip();
  };
}
