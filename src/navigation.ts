// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The navigation panel and the route on the map (DESIGN.md section 7.1; docs/GUI.md, screen 10; plan PR 22).
// Navigate opens "Navigate to <site>" with the walk's distance and time; Start draws the route from the blue dot
// to the site, with a strip that shows the walk and ends it. Turn by turn comes in plan PR 23.

import { L, type Leaflet } from "./leaflet.ts";
import type { Site } from "./format/trip.ts";
import { walkText, type Point, type Walk } from "./route.ts";

/** What the panel says while it waits, and when there is no route. */
const FINDING_POSITION = "Finding your position…";
const FINDING_ROUTE = "Finding the walking route…";
const NO_ROUTE = "No walking route found.";
const NEEDS_CONNECTION = "A walking route needs a connection.";

/** The route's line: the blue of the blue dot, thick enough to see while walking. */
const LINE_STYLE: Leaflet.PolylineOptions = { color: "#1a73e8", weight: 6, opacity: 0.8, interactive: false };

/** Room around the route when the map shows all of it, in pixels. */
const ROUTE_PADDING: Leaflet.PointExpression = [40, 40];

/** What the panel needs of My location (src/location.ts). */
export type Locator = {
  turnOn: () => void;
  whenPosition: (callback: (at: Leaflet.LatLng) => void) => void;
};

/** The panel's and the strip's elements (index.html), and what they ask of the others; given by main.ts. */
export type NavigationParts = {
  title: HTMLElement;
  walk: HTMLElement;
  startButton: HTMLButtonElement;
  cancelButton: HTMLButtonElement;
  strip: HTMLElement;
  stripText: HTMLElement;
  endButton: HTMLButtonElement;
  map: Leaflet.Map;
  location: Locator;
  askWalk: (from: Point, to: Point) => Promise<Walk | null>;
  /** Opens the panel's view as the tray's next step, over the card. */
  showView: (view: string) => void;
  /** One step back: from the panel to the card. */
  back: () => void;
  /** Closes the tray, so the route is in sight. */
  close: () => void;
};

/**
 * The panel and the route: which site it is for, the walk found, and the line on the map. A class: its state
 * changes with the user's taps and the server's answers (AGENTS.md, "Structure", question 4).
 */
export class Navigation {
  /** The site the panel is open for; a late answer for another site is dropped. */
  private site: Site | undefined;
  private walk: Walk | null = null;
  private line: Leaflet.Polyline | null = null;

  constructor(private readonly parts: NavigationParts) {
    parts.startButton.addEventListener("click", this.onStart);
    parts.cancelButton.addEventListener("click", parts.back);
    parts.endButton.addEventListener("click", this.onEnd);
  }

  /** Navigate on a site's card: opens the panel, turns location on if it is off, and asks for the walk. */
  open = (site: Site): void => {
    this.site = site;
    this.walk = null;
    this.parts.title.textContent = `Navigate to ${site.name}`; // plain text: the name comes from the trip
    this.parts.walk.textContent = FINDING_POSITION;
    this.parts.startButton.disabled = true;
    this.parts.showView("navigate");
    this.parts.location.turnOn(); // the owner's decision: Navigate asks for the location itself
    this.parts.location.whenPosition((at) => this.findWalk(site, at));
  };

  /** Asks for the walk from the position to the site, and shows it, unless the panel moved to another site. */
  private async findWalk(site: Site, at: Point): Promise<void> {
    if (this.site !== site) return;
    this.parts.walk.textContent = FINDING_ROUTE;
    const walk = await this.parts.askWalk(at, site);
    if (this.site !== site) return;
    if (walk === null) {
      this.parts.walk.textContent = navigator.onLine ? NO_ROUTE : NEEDS_CONNECTION;
      return;
    }
    this.walk = walk;
    this.parts.walk.textContent = walkText(walk);
    this.parts.startButton.disabled = false;
  }

  /** Start: draws the route, shows all of it, closes the tray, and shows the strip with End. */
  private onStart = (): void => {
    if (this.walk === null) return;
    this.line?.remove(); // one route at a time
    this.line = L.polyline(this.walk.line, LINE_STYLE).addTo(this.parts.map);
    this.parts.map.fitBounds(this.line.getBounds(), { padding: ROUTE_PADDING });
    this.parts.stripText.textContent = walkText(this.walk);
    this.parts.strip.hidden = false;
    this.parts.close();
  };

  /** End: takes the route off the map and hides the strip. */
  private onEnd = (): void => {
    this.line?.remove();
    this.line = null;
    this.parts.strip.hidden = true;
  };
}
