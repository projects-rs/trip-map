// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The open trip's sites on the map (DESIGN.md section 5.1): each pin shows its site's icon in
// white on its groups' colors in the active legend, split into slices for a site in several
// groups, with a red or yellow mark when it is closed or closing soon (section 5.2). A tap opens the
// site's card. A site whose groups are all hidden has no pin (docs/GUI.md, screen 1).

import { L, type Leaflet } from "./leaflet.ts";
import type { Legend, Site, Trip } from "./format/trip.ts";
import iconSet from "../icons/icons.json" with { type: "json" };
import { pieBackground, siteColors, sitePin, type PinSlices } from "./pin-slices.ts";
import { hoursStatus, msUntilChange, type HoursStatus, type StatusKind } from "./opening-hours.ts";

/** Space kept around the sites when the map fits them on the screen, in pixels. */
const FIT_PADDING = 40;

/** A pin's width and height, in pixels; css/app.css draws it at this size. */
const PIN_SIZE = 30;

/** Where a tapped pin goes, as a share of the map's height from its top: above the card at half height. */
const TAPPED_PIN_HEIGHT = 0.25;

/** The statuses that put a mark on the pin (DESIGN.md section 5.2): red when closed, yellow when closing soon. */
const MARKED: ReadonlySet<StatusKind> = new Set<StatusKind>(["closed", "closing"]);

/** The icons of the app's set (DESIGN.md section 5.4): only these become a file name. */
const KNOWN_ICONS = new Set<string>();
for (const icon of iconSet.icons) KNOWN_ICONS.add(icon.id);

/**
 * The open trip's pins: drawn again as a whole when the legend or what it shows changes, and when a site
 * opens or closes. One timer waits for the next change, and none runs while the app is hidden.
 */
export class TripPins {
  private readonly layer: Leaflet.LayerGroup;
  private trip: Trip | undefined;
  /** The last legend and hidden groups drawn, so a status change draws the same again. */
  private legend: Legend | undefined;
  private hidden: ReadonlySet<string> = new Set<string>();
  private changeTimer: number | undefined;

  /** @param onTap  Opens a site's card (src/site-card.ts). */
  constructor(
    private readonly map: Leaflet.Map,
    private readonly onTap: (site: Site) => void,
  ) {
    this.layer = L.layerGroup().addTo(map);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /**
   * Keeps a newly opened trip, and moves the map to its start, or to show all its sites. Its pins are
   * drawn by draw(), which the legend calls once it has chosen what to show (src/legend.ts).
   */
  show(trip: Trip): void {
    this.trip = trip;
    if (trip.start !== undefined) {
      this.map.setView([trip.start.lat, trip.start.lng], trip.start.zoom);
      return;
    }
    const corners: Leaflet.LatLngTuple[] = [];
    for (const site of trip.sites) corners.push([site.lat, site.lng]);
    this.map.fitBounds(corners, { padding: [FIT_PADDING, FIT_PADDING] });
  }

  /**
   * Draws the open trip's pins in a legend's colors, leaving out the sites the hidden entries hide. All
   * pins are made again: it runs only on a tap, and a trip has at most a few hundred sites.
   */
  draw(legend: Legend | undefined, hidden: ReadonlySet<string>): void {
    this.legend = legend;
    this.hidden = hidden;
    this.layer.clearLayers();
    const sites = this.trip?.sites ?? [];
    const timeZone = this.trip?.place.timezone ?? "UTC";
    const now = new Date();
    let nextChange: number | null = null;
    const colorsBySite = siteColors(legend, hidden);
    for (const site of sites) {
      const slices = sitePin(colorsBySite.get(site.id), hidden);
      if (slices === null) continue; // all its groups are hidden
      const status = hoursStatus(site.hours, now, timeZone);
      nextChange = sooner(nextChange, status);
      const icon = pinIcon(site.icon, slices, status?.kind);
      const pin = L.marker([site.lat, site.lng], { icon, keyboard: false });
      pin.on("click", () => this.tapPin(site));
      pin.addTo(this.layer);
    }
    this.waitForChange(nextChange, now);
  }

  /** Opens the site's card, and moves the map so the pin stays in sight above it (docs/GUI.md, section 2). */
  private tapPin(site: Site): void {
    this.onTap(site);
    const size = this.map.getSize();
    const point = this.map.latLngToContainerPoint([site.lat, site.lng]);
    this.map.panBy([point.x - size.x / 2, point.y - size.y * TAPPED_PIN_HEIGHT]);
  }

  /**
   * One timer for the soonest status change of all the pins, which draws them again then (DESIGN.md
   * section 13.8: no polling). Nothing to wait for, or the app hidden: no timer.
   */
  private waitForChange(minutes: number | null, now: Date): void {
    clearTimeout(this.changeTimer);
    this.changeTimer = undefined;
    // prettier-ignore
    if ((minutes === null) || document.hidden) return;
    this.changeTimer = setTimeout(this.redraw, msUntilChange(minutes, now));
  }

  /** Draws the pins again with the same legend: the time moved on. */
  private redraw = (): void => {
    this.draw(this.legend, this.hidden);
  };

  /** Hidden: the timer stops; shown again: the marks are brought up to date, and a new timer starts. */
  private onVisibility = (): void => {
    if (document.hidden) clearTimeout(this.changeTimer);
    else this.redraw();
  };
}

/** The sooner of a wait, in minutes, and a status's change; null when neither ever changes. */
function sooner(minutes: number | null, status: HoursStatus | null): number | null {
  const next = status?.minutesToChange ?? null;
  if (next === null) return minutes;
  if (minutes === null) return next;
  return Math.min(minutes, next);
}

/**
 * A pin's picture: a disc of its slices, the site's icon in white on it, "+N" when groups are left out,
 * and a mark when it is closed or closing soon. Built as elements, never as HTML text, so nothing from
 * the trip is read as HTML.
 */
function pinIcon(iconId: string, slices: PinSlices, status: StatusKind | undefined): Leaflet.DivIcon {
  const disc = document.createElement("div");
  disc.className = "pin-disc";
  disc.style.background = pieBackground(slices.colors);
  // The file name comes from the trip, so only an icon of the app's set is used
  if (KNOWN_ICONS.has(iconId)) {
    const symbol = document.createElement("img");
    symbol.className = "pin-symbol";
    symbol.src = `icons/${iconId}.svg`;
    symbol.alt = "";
    disc.append(symbol);
  }
  if (slices.more > 0) {
    const badge = document.createElement("span");
    badge.className = "pin-more";
    badge.textContent = `+${slices.more}`;
    disc.append(badge);
  }
  // prettier-ignore
  if ((status !== undefined) && MARKED.has(status)) {
    const mark = document.createElement("span");
    mark.className = `pin-mark ${status}`;
    mark.setAttribute("aria-label", status === "closed" ? "Closed" : "Closing soon");
    disc.append(mark);
  }
  return L.divIcon({ html: disc, className: "site-pin", iconSize: [PIN_SIZE, PIN_SIZE] });
}
