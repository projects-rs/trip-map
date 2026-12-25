// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The open trip's sites on the map (DESIGN.md section 5.1): each pin shows its site's icon in
// white on its groups' colors in the trip's first legend, split into slices for a site in several
// groups, and a tap shows its name. Choosing another legend comes in plan PR 11; the site card in
// plan PR 12.

import { L, type Leaflet } from "./leaflet.ts";
import type { Trip } from "./format/trip.ts";
import iconSet from "../icons/icons.json" with { type: "json" };
import { pieBackground, pinSlices, siteColors, type PinSlices } from "./pin-slices.ts";

/** Space kept around the sites when the map fits them on the screen, in pixels. */
const FIT_PADDING = 40;

/** A pin's width and height, in pixels; css/app.css draws it at this size. */
const PIN_SIZE = 30;

/** The icons of the app's set (DESIGN.md section 5.4): only these become a file name. */
const KNOWN_ICONS = new Set<string>();
for (const icon of iconSet.icons) KNOWN_ICONS.add(icon.id);

/** The open trip's pins: replaced as a whole when another trip opens. */
export class TripPins {
  private readonly layer: Leaflet.LayerGroup;

  constructor(private readonly map: Leaflet.Map) {
    this.layer = L.layerGroup().addTo(map);
  }

  /** Shows a trip's sites, and moves the map to the trip's start, or to show all its sites. */
  show(trip: Trip): void {
    this.layer.clearLayers();
    // The first legend colors the pins until plan PR 11 lets the user choose one
    const colorsBySite = siteColors(trip.legends[0]);
    const corners: Leaflet.LatLngTuple[] = [];
    for (const site of trip.sites) {
      const icon = pinIcon(site.icon, pinSlices(colorsBySite.get(site.id)));
      const pin = L.marker([site.lat, site.lng], { icon, keyboard: false });
      // The name as plain text, never as HTML (DESIGN.md section 14.3): Leaflet would read a text
      // as HTML, so it gets a ready element whose text is set with textContent.
      const label = document.createElement("span");
      label.textContent = site.name;
      pin.bindPopup(label);
      pin.addTo(this.layer);
      corners.push([site.lat, site.lng]);
    }
    if (trip.start !== undefined) {
      this.map.setView([trip.start.lat, trip.start.lng], trip.start.zoom);
    } else {
      this.map.fitBounds(corners, { padding: [FIT_PADDING, FIT_PADDING] });
    }
  }
}

/**
 * A pin's picture: a disc of its slices, the site's icon in white on it, and "+N" when groups are
 * left out. Built as elements, never as HTML text, so nothing from the trip is read as HTML.
 */
function pinIcon(iconId: string, slices: PinSlices): Leaflet.DivIcon {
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
  return L.divIcon({ html: disc, className: "site-pin", iconSize: [PIN_SIZE, PIN_SIZE] });
}
