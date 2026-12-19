// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The trip list's views (docs/GUI.md screen 4, UI-65, plan PR 25): "By place" shows the regions, then a
// region's countries, then a country's trips, each as a step of the tray; "All trips" shows every trip at
// once. The chosen mode stays while the app is open. A class: its mode evolves as the user taps.

import { type ListedTrip, type PlaceGroup, groupLabel, groupTrips, hasNoCountries, tripLabel } from "./trip-places.ts";

/** The page's elements of the trip list's three views, and the tray's steps; given by main.ts. */
export type TripListParts = {
  byPlaceButton: HTMLButtonElement;
  allTripsButton: HTMLButtonElement;
  /** The first view's list: regions, or every trip. */
  list: HTMLUListElement;
  countriesTitle: HTMLElement;
  countriesList: HTMLUListElement;
  tripsTitle: HTMLElement;
  tripsList: HTMLUListElement;
  /** Opens a view of the trip list as the tray's next step (src/tray.ts). */
  showView: (view: string) => void;
  /** Called with the file of the trip tapped, and how many of the list's steps are open. */
  onPick: (file: string, steps: number) => void;
};

/** The two ways to browse the list (UI-65). */
type ListMode = "by-place" | "all";

/** Makes one row of a list: a button with plain text (DESIGN.md section 14.3). */
function row(label: string, onTap: () => void): HTMLLIElement {
  const choice = document.createElement("button");
  choice.type = "button";
  choice.textContent = label;
  choice.addEventListener("click", onTap);
  const item = document.createElement("li");
  item.append(choice);
  return item;
}

/** The trip list, browsed by place or all at once. */
export class TripList {
  private mode: ListMode = "by-place";
  private trips: ListedTrip[] = [];

  constructor(private readonly parts: TripListParts) {
    parts.byPlaceButton.addEventListener("click", () => this.setMode("by-place"));
    parts.allTripsButton.addEventListener("click", () => this.setMode("all"));
  }

  /** Shows the list's first view with these trips, in the mode chosen last. */
  show(trips: ListedTrip[]): void {
    this.trips = trips;
    this.render();
    this.parts.showView("trip-list");
  }

  private setMode(mode: ListMode): void {
    this.mode = mode;
    this.render();
  }

  /** Fills the first view: the regions, or every trip; and marks the pressed mode. */
  private render(): void {
    const isByPlace = this.mode === "by-place";
    this.parts.byPlaceButton.setAttribute("aria-pressed", String(isByPlace));
    this.parts.allTripsButton.setAttribute("aria-pressed", String(!isByPlace));
    const items: HTMLLIElement[] = [];
    if (isByPlace) {
      for (const region of groupTrips(this.trips, (trip) => trip.region)) {
        items.push(row(groupLabel(region), () => this.openRegion(region)));
      }
    } else {
      for (const trip of this.trips) items.push(this.tripRow(trip, 1));
    }
    this.parts.list.replaceChildren(...items);
  }

  /** A region's countries; the test trips and the trips placed nowhere go straight to their trips. */
  private openRegion(region: PlaceGroup): void {
    if (hasNoCountries(region.name)) {
      this.openTrips(region, 2, region.name);
      return;
    }
    const items: HTMLLIElement[] = [];
    for (const country of groupTrips(region.trips, (trip) => trip.country)) {
      const title = `${region.name} › ${country.name}`;
      items.push(row(groupLabel(country), () => this.openTrips(country, 3, title)));
    }
    this.parts.countriesTitle.textContent = region.name;
    this.parts.countriesList.replaceChildren(...items);
    this.parts.showView("trip-list-countries");
  }

  /** A group's trips, as the list's step number `steps`, under a title that says where they are. */
  private openTrips(group: PlaceGroup, steps: number, title: string): void {
    const items: HTMLLIElement[] = [];
    for (const trip of group.trips) items.push(this.tripRow(trip, steps));
    this.parts.tripsTitle.textContent = title;
    this.parts.tripsList.replaceChildren(...items);
    this.parts.showView("trip-list-trips");
  }

  private tripRow(trip: ListedTrip, steps: number): HTMLLIElement {
    return row(tripLabel(trip), () => this.parts.onPick(trip.file, steps));
  }
}
