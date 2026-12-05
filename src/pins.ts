// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// The open trip's sites on the map, as simple pins: one plain dot per site, and a tap shows its
// name (plan PR 28). Pin colors from the legends, icons, and split pins come in plan PR 10;
// the site card in plan PR 12.

import { L, type Leaflet } from "./leaflet.ts";
import type { Trip } from "./format/trip.ts";

/** Space kept around the sites when the map fits them on the screen, in pixels. */
const FIT_PADDING = 40;

/** The open trip's pins: replaced as a whole when another trip opens. */
export class TripPins {
  private readonly layer: Leaflet.LayerGroup;

  constructor(private readonly map: Leaflet.Map) {
    this.layer = L.layerGroup().addTo(map);
  }

  /** Shows a trip's sites, and moves the map to the trip's start, or to show all its sites. */
  show(trip: Trip): void {
    this.layer.clearLayers();
    const corners: Leaflet.LatLngTuple[] = [];
    for (const site of trip.sites) {
      const pin = L.circleMarker([site.lat, site.lng], { radius: 9, className: "site-pin" });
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
